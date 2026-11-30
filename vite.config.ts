import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import type {IncomingMessage} from 'http';
import type {Duplex} from 'stream';
import path from 'path';
import {defineConfig, type Plugin, type ViteDevServer} from 'vite';
import type {Room as RoomState} from './server/types';

function encodeWsFrame(opcode: number, payload: Buffer): Buffer {
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function createDevWebSocket(
  req: IncomingMessage,
  rawSocket: Duplex,
  head: Buffer,
  onMessage: (text: string) => void,
  onClose: () => void
) {
  const wsKey = req.headers['sec-websocket-key'];
  if (typeof wsKey !== 'string' || !wsKey) {
    rawSocket.destroy();
    return null;
  }

  const accept = crypto
    .createHash('sha1')
    .update(`${wsKey}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64');

  rawSocket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '',
      '',
    ].join('\r\n')
  );

  let closed = false;
  let rxBuf: Buffer = head.length > 0 ? Buffer.from(head) : Buffer.alloc(0);
  let fragChunks: Buffer[] = [];

  const send = (text: string) => {
    if (closed || rawSocket.destroyed || !rawSocket.writable) return;
    rawSocket.write(encodeWsFrame(0x1, Buffer.from(text, 'utf8')));
  };

  const close = () => {
    if (closed) return;
    closed = true;
    try {
      if (!rawSocket.destroyed && rawSocket.writable) {
        rawSocket.write(encodeWsFrame(0x8, Buffer.alloc(0)));
      }
      rawSocket.end();
    } catch {
      rawSocket.destroy();
    }
    onClose();
  };

  const processBuffer = () => {
    while (rxBuf.length >= 2) {
      const b0 = rxBuf[0];
      const b1 = rxBuf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (rxBuf.length < offset + 2) return;
        payloadLen = rxBuf.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (rxBuf.length < offset + 8) return;
        const bigLen = rxBuf.readBigUInt64BE(offset);
        if (bigLen > BigInt(4 * 1024 * 1024)) {
          close();
          return;
        }
        payloadLen = Number(bigLen);
        offset += 8;
      }

      const maskLen = masked ? 4 : 0;
      const totalLen = offset + maskLen + payloadLen;
      if (rxBuf.length < totalLen) return;

      const payload = Buffer.from(rxBuf.subarray(offset + maskLen, totalLen));
      if (masked) {
        const maskKey = rxBuf.subarray(offset, offset + 4);
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= maskKey[i % 4];
        }
      }
      rxBuf = rxBuf.subarray(totalLen);

      if (opcode === 0x8) {
        close();
        return;
      }
      if (opcode === 0x9) {
        if (!closed && rawSocket.writable) {
          rawSocket.write(encodeWsFrame(0xa, payload));
        }
        continue;
      }
      if (opcode === 0xa) {
        continue;
      }
      if (opcode === 0x1 || opcode === 0x2 || opcode === 0x0) {
        fragChunks.push(payload);
        if (fin) {
          const fullText = Buffer.concat(fragChunks).toString('utf8');
          fragChunks = [];
          onMessage(fullText);
        }
      }
    }
  };

  rawSocket.on('data', (chunk: Buffer) => {
    rxBuf = Buffer.concat([rxBuf, chunk]);
    processBuffer();
  });

  rawSocket.on('close', () => {
    if (!closed) {
      closed = true;
      onClose();
    }
  });

  rawSocket.on('error', () => {
    if (!closed) {
      closed = true;
      onClose();
    }
  });

  if (rxBuf.length > 0) processBuffer();

  return {send, close};
}

function devRoomWebSocketPlugin(): Plugin {
  return {
    name: 'dev-room-websocket',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      if (!server.httpServer) return;

      type EngineModule = typeof import('./server/gameEngine');
      let enginePromise: Promise<EngineModule> | null = null;
      const getEngine = () => {
        if (!enginePromise) {
          enginePromise = server.ssrLoadModule('/server/gameEngine.ts') as Promise<EngineModule>;
        }
        return enginePromise;
      };

      interface ClientConn {
        sid: string;
        code: string;
        playerId: string | null;
        send: (text: string) => void;
        close: () => void;
      }

      interface DevRoomSlot {
        room: RoomState | null;
        timer: ReturnType<typeof setTimeout> | null;
        clients: Map<string, ClientConn>;
      }

      const slots = new Map<string, DevRoomSlot>();
      const getSlot = (code: string): DevRoomSlot => {
        let slot = slots.get(code);
        if (!slot) {
          slot = {room: null, timer: null, clients: new Map()};
          slots.set(code, slot);
        }
        return slot;
      };

      const broadcast = (engine: EngineModule, slot: DevRoomSlot, exceptSid?: string) => {
        const room = slot.room;
        if (!room) return;
        for (const client of slot.clients.values()) {
          if (client.sid === exceptSid || !client.playerId || !room.players[client.playerId]) continue;
          client.send(
            JSON.stringify({
              event: 'room:state',
              payload: engine.sanitizeRoomForPlayer(room, client.playerId),
            })
          );
        }
      };

      const scheduleTimer = (engine: EngineModule, code: string, slot: DevRoomSlot) => {
        if (slot.timer) {
          clearTimeout(slot.timer);
          slot.timer = null;
        }
        const at = slot.room?.phaseEndsAt;
        if (!at) return;
        const delay = Math.max(250, at - Date.now());
        slot.timer = setTimeout(() => {
          const room = slot.room;
          if (!room || !room.phaseEndsAt) return;
          if (Date.now() + 100 < room.phaseEndsAt) {
            scheduleTimer(engine, code, slot);
            return;
          }
          switch (room.phase) {
            case 'WRITING_PROBLEMS':
              engine.advanceToWritingRestrictions(room);
              break;
            case 'WRITING_RESTRICTIONS':
              engine.advanceToDesigningPosters(room);
              break;
            case 'DESIGNING_POSTERS':
              engine.advanceToPresenting(room);
              break;
            case 'PRESENTING':
              engine.advancePresentationOrInvesting(room);
              break;
            case 'INVESTING':
              engine.finalizeRoundResults(room);
              break;
            default:
              return;
          }
          scheduleTimer(engine, code, slot);
          broadcast(engine, slot);
        }, delay);
      };

      const commit = (engine: EngineModule, code: string, slot: DevRoomSlot) => {
        if (slot.room) slot.room.updatedAt = Date.now();
        scheduleTimer(engine, code, slot);
        broadcast(engine, slot);
      };

      const handleEvent = (
        engine: EngineModule,
        slot: DevRoomSlot,
        client: ClientConn,
        event: string,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        payload: any
      ): Record<string, unknown> => {
        const room = slot.room;
        const me = room && client.playerId ? room.players[client.playerId] : undefined;
        const err = (error: string) => ({ok: false, error});

        switch (event) {
          case 'room:create': {
            const name = engine.sanitizeText(payload?.playerName, 20);
            if (name.length < 2) {
              return err('Introduce un nombre de entre 2 y 20 caracteres.');
            }
            if (room) return err('ROOM_EXISTS');
            const created = engine.createRoom(client.code, name, client.sid);
            slot.room = created.room;
            client.playerId = created.player.id;
            return {
              ok: true,
              roomCode: created.room.code,
              playerToken: created.player.token,
              state: engine.sanitizeRoomForPlayer(created.room, created.player.id),
            };
          }

          case 'room:join': {
            if (!room) return err('No existe ninguna sala con ese código.');
            if (payload?.playerToken) {
              const existing = Object.values(room.players).find(
                (p) => p.token === payload.playerToken
              );
              if (existing) {
                if (
                  existing.connected &&
                  existing.socketId &&
                  existing.socketId !== client.sid &&
                  slot.clients.has(existing.socketId)
                ) {
                  return err('Ya estás conectado con esta identidad en otra pestaña de esta sala.');
                }
                existing.socketId = client.sid;
                existing.connected = true;
                client.playerId = existing.id;
                broadcast(engine, slot, client.sid);
                return {
                  ok: true,
                  roomCode: room.code,
                  playerToken: existing.token,
                  state: engine.sanitizeRoomForPlayer(room, existing.id),
                };
              }
            }
            if (room.phase !== 'LOBBY') {
              return err(
                'La partida ya está en curso. Solo pueden reconectarse los jugadores iniciales.'
              );
            }
            if (room.playerOrder.length >= 12) {
              return err('La sala ha alcanzado el máximo de 12 jugadores.');
            }
            const name = engine.sanitizeText(payload?.playerName, 20);
            if (name.length < 2) {
              return err('Introduce un nombre de entre 2 y 20 caracteres.');
            }
            const dup = Object.values(room.players).some(
              (p) => p.name.trim().toLowerCase() === name.toLowerCase()
            );
            if (dup) {
              return err('Ya hay un jugador con ese nombre en esta sala. Elige otro distinto.');
            }
            const playerId = crypto.randomUUID();
            const playerToken = crypto.randomUUID();
            room.players[playerId] = {
              id: playerId,
              token: playerToken,
              name,
              socketId: client.sid,
              connected: true,
              isAdmin: false,
              totalEarnings: 0,
              joinedAt: Date.now(),
            };
            room.playerOrder.push(playerId);
            client.playerId = playerId;
            broadcast(engine, slot, client.sid);
            return {
              ok: true,
              roomCode: room.code,
              playerToken,
              state: engine.sanitizeRoomForPlayer(room, playerId),
            };
          }

          case 'room:reconnect': {
            const token = typeof payload?.playerToken === 'string' ? payload.playerToken : '';
            if (!room || !token) return err('Sesión no encontrada.');
            const player = Object.values(room.players).find((p) => p.token === token);
            if (!player) return err('Jugador no encontrado en la sala.');
            player.socketId = client.sid;
            player.connected = true;
            client.playerId = player.id;
            broadcast(engine, slot, client.sid);
            return {
              ok: true,
              roomCode: room.code,
              playerToken: player.token,
              state: engine.sanitizeRoomForPlayer(room, player.id),
            };
          }

          case 'room:leave': {
            if (!room || !me) return {ok: true};
            client.playerId = null;
            if (room.phase === 'LOBBY') {
              delete room.players[me.id];
              room.playerOrder = room.playerOrder.filter((id) => id !== me.id);
              if (room.playerOrder.length === 0) {
                if (slot.timer) clearTimeout(slot.timer);
                slot.timer = null;
                slot.room = null;
                return {ok: true};
              }
              if (me.isAdmin) {
                const next = room.players[room.playerOrder[0]];
                if (next) next.isAdmin = true;
              }
            } else {
              me.connected = false;
              me.socketId = null;
              if (me.isAdmin) {
                const next = room.playerOrder
                  .map((id) => room.players[id])
                  .find((p) => p && p.connected && p.id !== me.id);
                if (next) {
                  me.isAdmin = false;
                  next.isAdmin = true;
                }
              }
            }
            broadcast(engine, slot, client.sid);
            return {ok: true};
          }

          case 'config:update': {
            if (!room || !me || !me.isAdmin) {
              return err('Solo el administrador puede cambiar la configuración.');
            }
            if (room.phase !== 'LOBBY') {
              return err('La configuración solo se puede editar antes de empezar.');
            }
            room.config = engine.clampConfig(payload?.config ?? {}, room.config);
            broadcast(engine, slot);
            return {ok: true};
          }

          case 'game:start': {
            if (!room || !me || !me.isAdmin) {
              return err('Solo el administrador puede iniciar la partida.');
            }
            if (room.phase !== 'LOBBY') return err('La partida ya ha comenzado.');
            const connected = room.playerOrder.filter((id) => room.players[id]?.connected).length;
            if (connected < room.config.minPlayers) {
              return err(
                `Se necesitan al menos ${room.config.minPlayers} jugadores conectados para empezar (hay ${connected}).`
              );
            }
            engine.startRound(room, 1);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          case 'problem:draft': {
            const entry = room?.roundState?.problems[me?.id ?? ''];
            if (!room || !me || room.phase !== 'WRITING_PROBLEMS' || !entry || entry.submitted) {
              return {ok: false};
            }
            entry.draft = engine.sanitizeDraftText(payload?.text, room.config.maxTextLength);
            return {ok: true};
          }

          case 'problem:submit': {
            if (!room || !me || room.phase !== 'WRITING_PROBLEMS' || !room.roundState) {
              return err('No estás en la fase de problemas.');
            }
            const entry = room.roundState.problems[me.id];
            if (!entry) return err('Jugador no participante en esta ronda.');
            if (entry.submitted) return err('Ya has enviado tu problema.');
            const clean = engine.sanitizeText(payload?.text, room.config.maxTextLength);
            if (clean.length < 5) {
              return err('Escribe un problema un poco más descriptivo (mínimo 5 caracteres).');
            }
            entry.text = clean;
            entry.draft = clean;
            entry.submitted = true;
            if (engine.allPlayersSubmittedProblems(room)) engine.advanceToWritingRestrictions(room);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          case 'restriction:draft': {
            const entry = room?.roundState?.restrictions[me?.id ?? ''];
            if (!room || !me || room.phase !== 'WRITING_RESTRICTIONS' || !entry || entry.submitted) {
              return {ok: false};
            }
            entry.draft = engine.sanitizeDraftText(payload?.text, room.config.maxTextLength);
            return {ok: true};
          }

          case 'restriction:submit': {
            if (!room || !me || room.phase !== 'WRITING_RESTRICTIONS' || !room.roundState) {
              return err('No estás en la fase de restricciones.');
            }
            const entry = room.roundState.restrictions[me.id];
            if (!entry) return err('Jugador no participante en esta ronda.');
            if (entry.submitted) return err('La restricción no se puede modificar una vez enviada.');
            const clean = engine.sanitizeText(payload?.text, room.config.maxTextLength);
            if (clean.length < 3) return err('Escribe una restricción válida (mínimo 3 caracteres).');
            entry.text = clean;
            entry.draft = clean;
            entry.submitted = true;
            if (engine.allPlayersSubmittedRestrictions(room)) engine.advanceToDesigningPosters(room);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          case 'poster:autosave': {
            const poster = room?.roundState?.posters[me?.id ?? ''];
            if (!room || !me || room.phase !== 'DESIGNING_POSTERS' || !poster || poster.submitted) {
              return {ok: false};
            }
            if (typeof payload?.imageData === 'string') {
              const safeImg = engine.sanitizeImageData(payload.imageData);
              if (safeImg || payload.imageData === '') poster.imageData = safeImg;
            }
            if (typeof payload?.title === 'string') {
              poster.title = engine.sanitizeDraftText(payload.title, 48);
            }
            if (typeof payload?.slogan === 'string') {
              poster.slogan = engine.sanitizeDraftText(payload.slogan, 80);
            }
            if (typeof payload?.description === 'string') {
              poster.description = engine.sanitizeDraftText(payload.description, 160);
            }
            poster.updatedAt = Date.now();
            return {ok: true};
          }

          case 'poster:submit': {
            if (!room || !me || room.phase !== 'DESIGNING_POSTERS' || !room.roundState) {
              return err('No estás en la fase de diseño de carteles.');
            }
            const poster = room.roundState.posters[me.id];
            if (!poster) return err('No se encontró tu cartel.');
            if (poster.submitted) return err('Ya has enviado tu cartel.');
            const title = engine.sanitizeText(payload?.title, 48);
            if (title.length < 2) return err('Ponle un nombre comercial a tu producto.');
            poster.imageData = engine.sanitizeImageData(payload?.imageData) || poster.imageData;
            poster.title = title;
            poster.slogan = engine.sanitizeText(payload?.slogan, 80);
            poster.description = engine.sanitizeText(payload?.description, 160);
            poster.submitted = true;
            poster.updatedAt = Date.now();
            if (engine.allPlayersSubmittedPosters(room)) engine.advanceToPresenting(room);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          case 'presentation:next': {
            if (!room || !me || room.phase !== 'PRESENTING' || !room.roundState) {
              return err('No estás en la fase de presentaciones.');
            }
            const presenterId =
              room.roundState.presentationOrder[room.roundState.currentPresentationIndex];
            if (!me.isAdmin && me.id !== presenterId) {
              return err(
                'Solo el presentador actual o el administrador pueden pasar al siguiente producto.'
              );
            }
            engine.advancePresentationOrInvesting(room);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          case 'investment:submit': {
            if (!room || !me || room.phase !== 'INVESTING' || !room.roundState) {
              return err('No estás en la fase de inversión.');
            }
            const record = room.roundState.investments[me.id];
            if (!record) return err('Inversor no registrado en esta ronda.');
            if (record.confirmed) return err('Ya confirmaste tus inversiones y no se pueden modificar.');
            const rawAlloc = payload?.allocations;
            if (!rawAlloc || typeof rawAlloc !== 'object' || Array.isArray(rawAlloc)) {
              return err('Formato de inversión inválido.');
            }
            const cleanAlloc: Record<string, number> = {};
            let sum = 0;
            for (const [targetId, rawAmount] of Object.entries(rawAlloc)) {
              if (!room.players[targetId]) return err('Producto de destino no válido.');
              if (targetId === me.id) {
                if (Number(rawAmount) > 0) return err('No puedes invertir en tu propio producto.');
                continue;
              }
              const amount = typeof rawAmount === 'number' ? rawAmount : Number(rawAmount);
              if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 0) {
                return err('Las cantidades deben ser números enteros positivos o cero.');
              }
              if (amount > 0) {
                cleanAlloc[targetId] = amount;
                sum += amount;
              }
            }
            if (sum !== room.config.initialBudget) {
              return err(
                `Debes invertir exactamente todo tu presupuesto (${room.config.initialBudget}). Suma actual: ${sum}.`
              );
            }
            record.allocations = cleanAlloc;
            record.confirmed = true;
            record.confirmedAt = Date.now();
            if (engine.allPlayersConfirmedInvestments(room)) engine.finalizeRoundResults(room);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          case 'round:next': {
            if (!room || !me || !me.isAdmin) {
              return err('Solo el administrador puede avanzar de ronda.');
            }
            if (room.phase !== 'ROUND_RESULTS') {
              return err('Solo se puede avanzar tras ver los resultados de la ronda.');
            }
            engine.advanceToNextRoundOrFinal(room);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          case 'game:play_again': {
            if (!room || !me || !me.isAdmin) {
              return err('Solo el administrador puede reiniciar la partida.');
            }
            if (room.phase !== 'FINAL_RESULTS') return err('La partida aún no ha finalizado.');
            engine.resetRoomToLobby(room);
            commit(engine, client.code, slot);
            return {ok: true};
          }

          default:
            return err(`Evento desconocido: "${event}".`);
        }
      };

      server.httpServer.on('upgrade', (req, rawSocket, head) => {
        const pathname = new URL(req.url || '/', 'http://localhost').pathname;
        const match = /^\/ws\/([A-Z0-9]{3,10})$/i.exec(pathname);
        if (!match) return;

        const code = match[1].toUpperCase();
        const sid = crypto.randomUUID();
        const slot = getSlot(code);

        const client: ClientConn = {
          sid,
          code,
          playerId: null,
          send: () => {},
          close: () => {},
        };

        const ws = createDevWebSocket(
          req,
          rawSocket,
          head,
          (rawText) => {
            if (rawText === 'ping') {
              client.send('pong');
              return;
            }
            void (async () => {
              let msg: {id?: number; event?: string; payload?: unknown};
              try {
                msg = JSON.parse(rawText);
              } catch {
                return;
              }
              let res: Record<string, unknown>;
              try {
                const engine = await getEngine();
                res = handleEvent(engine, slot, client, String(msg.event), msg.payload);
              } catch (e) {
                console.error('dev ws handler error:', e);
                res = {ok: false, error: 'Error interno del servidor.'};
              }
              if (typeof msg.id === 'number') {
                client.send(JSON.stringify({ack: msg.id, res}));
              }
            })();
          },
          () => {
            slot.clients.delete(sid);
            if (!slot.room || !client.playerId) return;
            const player = slot.room.players[client.playerId];
            if (!player || player.socketId !== sid) return;
            player.connected = false;
            player.socketId = null;
            void getEngine().then((engine) => broadcast(engine, slot, sid));
          }
        );

        if (!ws) return;
        client.send = ws.send;
        client.close = ws.close;
        slot.clients.set(sid, client);
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      devRoomWebSocketPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
