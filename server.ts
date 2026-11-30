import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  advancePresentationOrInvesting,
  advanceToDesigningPosters,
  advanceToNextRoundOrFinal,
  advanceToPresenting,
  advanceToWritingRestrictions,
  allPlayersConfirmedInvestments,
  allPlayersSubmittedPosters,
  allPlayersSubmittedProblems,
  allPlayersSubmittedRestrictions,
  clampConfig,
  createRoom,
  finalizeRoundResults,
  resetRoomToLobby,
  sanitizeDraftText,
  sanitizeImageData,
  sanitizeRoomForPlayer,
  sanitizeText,
  startRound,
} from './server/gameEngine.ts';
import type { Room as RoomState } from './server/types.ts';

interface Attachment {
  code: string;
  sid: string;
  playerId: string | null;
}

type Ack = Record<string, unknown>;
const err = (error: string): Ack => ({ ok: false, error });

// Una sala sin actividad durante este tiempo se borra por completo (ver política de privacidad)
const ROOM_TTL_MS = 1000 * 60 * 60 * 12;

class RoomManager {
  readonly code: string;
  private room: RoomState | null = null;
  private sockets = new Set<WebSocket>();
  private attachments = new WeakMap<WebSocket, Attachment>();
  private phaseTimer: ReturnType<typeof setTimeout> | null = null;
  private ttlTimer: ReturnType<typeof setTimeout> | null = null;
  private onEmpty: (code: string) => void;

  constructor(code: string, onEmpty: (code: string) => void) {
    this.code = code;
    this.onEmpty = onEmpty;
  }

  attach(ws: WebSocket): void {
    const attachment: Attachment = {
      code: this.code,
      sid: crypto.randomUUID(),
      playerId: null,
    };
    this.sockets.add(ws);
    this.attachments.set(ws, attachment);

    ws.on('message', (data, isBinary) => {
      if (isBinary) return;
      const raw = typeof data === 'string' ? data : data.toString('utf8');
      if (raw === 'ping') {
        if (ws.readyState === WebSocket.OPEN) ws.send('pong');
        return;
      }
      this.onMessage(ws, raw);
    });

    ws.on('close', () => {
      this.sockets.delete(ws);
      this.onGone(ws);
      if (!this.room && this.sockets.size === 0) {
        this.clearTimers();
        this.onEmpty(this.code);
      }
    });

    ws.on('error', () => {
      this.sockets.delete(ws);
      this.onGone(ws);
    });
  }

  private att(ws: WebSocket): Attachment {
    return this.attachments.get(ws) ?? { code: this.code, sid: '', playerId: null };
  }

  private setAtt(ws: WebSocket, next: Attachment): void {
    this.attachments.set(ws, next);
  }

  private isLive(sid: string | null): boolean {
    if (!sid) return false;
    for (const w of this.sockets) {
      if (w.readyState === WebSocket.OPEN && this.att(w).sid === sid) {
        return true;
      }
    }
    return false;
  }

  private clearTimers(): void {
    if (this.phaseTimer) {
      clearTimeout(this.phaseTimer);
      this.phaseTimer = null;
    }
    if (this.ttlTimer) {
      clearTimeout(this.ttlTimer);
      this.ttlTimer = null;
    }
  }

  private save(): void {
    const room = this.room;
    if (!room) return;
    room.updatedAt = Date.now();
    if (this.ttlTimer) clearTimeout(this.ttlTimer);
    this.ttlTimer = setTimeout(() => {
      this.purge();
    }, ROOM_TTL_MS);
  }

  private schedule(): void {
    if (this.phaseTimer) {
      clearTimeout(this.phaseTimer);
      this.phaseTimer = null;
    }
    const at = this.room?.phaseEndsAt;
    if (at) {
      const delay = Math.max(250, at - Date.now());
      this.phaseTimer = setTimeout(() => {
        this.alarm();
      }, delay);
    }
  }

  private commit(): void {
    this.save();
    this.schedule();
    this.broadcast();
  }

  private purge(): void {
    this.clearTimers();
    this.room = null;
    for (const ws of this.sockets) {
      try {
        ws.close(1000, 'Sala caducada');
      } catch {
        // Ignorar errores al cerrar
      }
    }
    this.sockets.clear();
    this.onEmpty(this.code);
  }

  private alarm(): void {
    const room = this.room;
    if (!room) return;
    if (Date.now() >= room.updatedAt + ROOM_TTL_MS) {
      this.purge();
      return;
    }
    if (!room.phaseEndsAt) {
      this.schedule();
      return;
    }
    if (Date.now() + 100 < room.phaseEndsAt) {
      this.schedule();
      return;
    }
    switch (room.phase) {
      case 'WRITING_PROBLEMS':
        advanceToWritingRestrictions(room);
        break;
      case 'WRITING_RESTRICTIONS':
        advanceToDesigningPosters(room);
        break;
      case 'DESIGNING_POSTERS':
        advanceToPresenting(room);
        break;
      case 'PRESENTING':
        advancePresentationOrInvesting(room);
        break;
      case 'INVESTING':
        finalizeRoundResults(room);
        break;
      default:
        return;
    }
    this.commit();
  }

  private broadcast(exceptSid?: string): void {
    const room = this.room;
    if (!room) return;
    for (const ws of this.sockets) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const { sid, playerId } = this.att(ws);
      if (sid === exceptSid || !playerId || !room.players[playerId]) continue;
      ws.send(
        JSON.stringify({ event: 'room:state', payload: sanitizeRoomForPlayer(room, playerId) })
      );
    }
  }

  private onMessage(ws: WebSocket, raw: string): void {
    let msg: { id?: number; event?: string; payload?: any };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    let res: Ack;
    try {
      res = this.handle(ws, String(msg.event), msg.payload);
    } catch (error) {
      console.error('handler error:', error);
      res = { ok: false, error: 'Error interno del servidor.' };
    }
    if (typeof msg.id === 'number' && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ ack: msg.id, res }));
    }
  }

  private handle(ws: WebSocket, event: string, payload: any): Ack {
    const a = this.att(ws);
    const room = this.room;
    const me = room && a.playerId ? room.players[a.playerId] : undefined;

    switch (event) {
      case 'room:create': {
        const name = sanitizeText(payload?.playerName, 20);
        if (name.length < 2) {
          return { ok: false, error: 'Introduce un nombre de entre 2 y 20 caracteres.' };
        }
        if (room) return { ok: false, error: 'ROOM_EXISTS' };
        const created = createRoom(a.code, name, a.sid);
        this.room = created.room;
        this.setAtt(ws, { ...a, playerId: created.player.id });
        this.save();
        return {
          ok: true,
          roomCode: created.room.code,
          playerToken: created.player.token,
          state: sanitizeRoomForPlayer(created.room, created.player.id),
        };
      }

      case 'room:join': {
        if (!room) return { ok: false, error: 'No existe ninguna sala con ese código.' };

        if (payload?.playerToken) {
          const existing = Object.values(room.players).find((p) => p.token === payload.playerToken);
          if (existing) {
            if (
              existing.connected &&
              existing.socketId &&
              existing.socketId !== a.sid &&
              this.isLive(existing.socketId)
            ) {
              return {
                ok: false,
                error: 'Ya estás conectado con esta identidad en otra pestaña de esta sala.',
              };
            }
            existing.socketId = a.sid;
            existing.connected = true;
            this.setAtt(ws, { ...a, playerId: existing.id });
            this.save();
            this.broadcast(a.sid);
            return {
              ok: true,
              roomCode: room.code,
              playerToken: existing.token,
              state: sanitizeRoomForPlayer(room, existing.id),
            };
          }
        }

        if (room.phase !== 'LOBBY') {
          return {
            ok: false,
            error: 'La partida ya está en curso. Solo pueden reconectarse los jugadores iniciales.',
          };
        }
        if (room.playerOrder.length >= 12) {
          return { ok: false, error: 'La sala ha alcanzado el máximo de 12 jugadores.' };
        }
        const name = sanitizeText(payload?.playerName, 20);
        if (name.length < 2) {
          return { ok: false, error: 'Introduce un nombre de entre 2 y 20 caracteres.' };
        }
        const dup = Object.values(room.players).some(
          (p) => p.name.trim().toLowerCase() === name.toLowerCase()
        );
        if (dup) {
          return {
            ok: false,
            error: 'Ya hay un jugador con ese nombre en esta sala. Elige otro distinto.',
          };
        }

        const playerId = crypto.randomUUID();
        const playerToken = crypto.randomUUID();
        room.players[playerId] = {
          id: playerId,
          token: playerToken,
          name,
          socketId: a.sid,
          connected: true,
          isAdmin: false,
          totalEarnings: 0,
          joinedAt: Date.now(),
        };
        room.playerOrder.push(playerId);
        this.setAtt(ws, { ...a, playerId });
        this.save();
        this.broadcast(a.sid);
        return {
          ok: true,
          roomCode: room.code,
          playerToken,
          state: sanitizeRoomForPlayer(room, playerId),
        };
      }

      case 'room:reconnect': {
        const token = typeof payload?.playerToken === 'string' ? payload.playerToken : '';
        if (!room || !token) return { ok: false, error: 'Sesión no encontrada.' };
        const player = Object.values(room.players).find((p) => p.token === token);
        if (!player) return { ok: false, error: 'Jugador no encontrado en la sala.' };
        player.socketId = a.sid;
        player.connected = true;
        this.setAtt(ws, { ...a, playerId: player.id });
        this.save();
        this.broadcast(a.sid);
        return {
          ok: true,
          roomCode: room.code,
          playerToken: player.token,
          state: sanitizeRoomForPlayer(room, player.id),
        };
      }

      case 'room:leave': {
        if (!room || !me) return { ok: true };
        this.setAtt(ws, { ...a, playerId: null });

        if (room.phase === 'LOBBY') {
          delete room.players[me.id];
          room.playerOrder = room.playerOrder.filter((id) => id !== me.id);
          if (room.playerOrder.length === 0) {
            this.clearTimers();
            this.room = null;
            return { ok: true };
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
        this.save();
        this.broadcast(a.sid);
        return { ok: true };
      }

      case 'config:update': {
        if (!room || !me || !me.isAdmin) {
          return { ok: false, error: 'Solo el administrador puede cambiar la configuración.' };
        }
        if (room.phase !== 'LOBBY') {
          return { ok: false, error: 'La configuración solo se puede editar antes de empezar.' };
        }
        room.config = clampConfig(payload?.config ?? {}, room.config);
        this.save();
        this.broadcast();
        return { ok: true };
      }

      case 'game:start': {
        if (!room || !me || !me.isAdmin) return err('Solo el administrador puede iniciar la partida.');
        if (room.phase !== 'LOBBY') return err('La partida ya ha comenzado.');
        const connected = room.playerOrder.filter((id) => room.players[id]?.connected).length;
        if (connected < room.config.minPlayers) {
          return err(
            `Se necesitan al menos ${room.config.minPlayers} jugadores conectados para empezar (hay ${connected}).`
          );
        }
        startRound(room, 1);
        this.commit();
        return { ok: true };
      }

      case 'problem:draft': {
        const entry = room?.roundState?.problems[me?.id ?? ''];
        if (!room || !me || room.phase !== 'WRITING_PROBLEMS' || !entry || entry.submitted) {
          return { ok: false };
        }
        entry.draft = sanitizeDraftText(payload?.text, room.config.maxTextLength);
        this.save();
        return { ok: true };
      }

      case 'problem:submit': {
        if (!room || !me || room.phase !== 'WRITING_PROBLEMS' || !room.roundState) {
          return err('No estás en la fase de problemas.');
        }
        const entry = room.roundState.problems[me.id];
        if (!entry) return err('Jugador no participante en esta ronda.');
        if (entry.submitted) return err('Ya has enviado tu problema.');
        const clean = sanitizeText(payload?.text, room.config.maxTextLength);
        if (clean.length < 5) {
          return err('Escribe un problema un poco más descriptivo (mínimo 5 caracteres).');
        }
        entry.text = clean;
        entry.draft = clean;
        entry.submitted = true;
        if (allPlayersSubmittedProblems(room)) advanceToWritingRestrictions(room);
        this.commit();
        return { ok: true };
      }

      case 'restriction:draft': {
        const entry = room?.roundState?.restrictions[me?.id ?? ''];
        if (!room || !me || room.phase !== 'WRITING_RESTRICTIONS' || !entry || entry.submitted) {
          return { ok: false };
        }
        entry.draft = sanitizeDraftText(payload?.text, room.config.maxTextLength);
        this.save();
        return { ok: true };
      }

      case 'restriction:submit': {
        if (!room || !me || room.phase !== 'WRITING_RESTRICTIONS' || !room.roundState) {
          return err('No estás en la fase de restricciones.');
        }
        const entry = room.roundState.restrictions[me.id];
        if (!entry) return err('Jugador no participante en esta ronda.');
        if (entry.submitted) return err('La restricción no se puede modificar una vez enviada.');
        const clean = sanitizeText(payload?.text, room.config.maxTextLength);
        if (clean.length < 3) return err('Escribe una restricción válida (mínimo 3 caracteres).');
        entry.text = clean;
        entry.draft = clean;
        entry.submitted = true;
        if (allPlayersSubmittedRestrictions(room)) advanceToDesigningPosters(room);
        this.commit();
        return { ok: true };
      }

      case 'poster:autosave': {
        const poster = room?.roundState?.posters[me?.id ?? ''];
        if (!room || !me || room.phase !== 'DESIGNING_POSTERS' || !poster || poster.submitted) {
          return { ok: false };
        }
        if (typeof payload?.imageData === 'string') {
          const safeImg = sanitizeImageData(payload.imageData);
          if (safeImg || payload.imageData === '') poster.imageData = safeImg;
        }
        if (typeof payload?.title === 'string') poster.title = sanitizeDraftText(payload.title, 48);
        if (typeof payload?.slogan === 'string') poster.slogan = sanitizeDraftText(payload.slogan, 80);
        if (typeof payload?.description === 'string') {
          poster.description = sanitizeDraftText(payload.description, 160);
        }
        poster.updatedAt = Date.now();
        this.save();
        return { ok: true };
      }

      case 'poster:submit': {
        if (!room || !me || room.phase !== 'DESIGNING_POSTERS' || !room.roundState) {
          return err('No estás en la fase de diseño de carteles.');
        }
        const poster = room.roundState.posters[me.id];
        if (!poster) return err('No se encontró tu cartel.');
        if (poster.submitted) return err('Ya has enviado tu cartel.');
        const title = sanitizeText(payload?.title, 48);
        if (title.length < 2) return err('Ponle un nombre comercial a tu producto.');
        poster.imageData = sanitizeImageData(payload?.imageData) || poster.imageData;
        poster.title = title;
        poster.slogan = sanitizeText(payload?.slogan, 80);
        poster.description = sanitizeText(payload?.description, 160);
        poster.submitted = true;
        poster.updatedAt = Date.now();
        if (allPlayersSubmittedPosters(room)) advanceToPresenting(room);
        this.commit();
        return { ok: true };
      }

      case 'presentation:next': {
        if (!room || !me || room.phase !== 'PRESENTING' || !room.roundState) {
          return err('No estás en la fase de presentaciones.');
        }
        const presenterId = room.roundState.presentationOrder[room.roundState.currentPresentationIndex];
        if (!me.isAdmin && me.id !== presenterId) {
          return err('Solo el presentador actual o el administrador pueden pasar al siguiente producto.');
        }
        advancePresentationOrInvesting(room);
        this.commit();
        return { ok: true };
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
        if (allPlayersConfirmedInvestments(room)) finalizeRoundResults(room);
        this.commit();
        return { ok: true };
      }

      case 'round:next': {
        if (!room || !me || !me.isAdmin) return err('Solo el administrador puede avanzar de ronda.');
        if (room.phase !== 'ROUND_RESULTS') {
          return err('Solo se puede avanzar tras ver los resultados de la ronda.');
        }
        advanceToNextRoundOrFinal(room);
        this.commit();
        return { ok: true };
      }

      case 'game:play_again': {
        if (!room || !me || !me.isAdmin) return err('Solo el administrador puede reiniciar la partida.');
        if (room.phase !== 'FINAL_RESULTS') return err('La partida aún no ha finalizado.');
        resetRoomToLobby(room);
        this.commit();
        return { ok: true };
      }

      default:
        return err(`Evento desconocido: "${event}".`);
    }
  }

  private onGone(ws: WebSocket): void {
    const { sid, playerId } = this.att(ws);
    const player = this.room && playerId ? this.room.players[playerId] : undefined;
    if (!this.room || !player || player.socketId !== sid) return;
    player.connected = false;
    player.socketId = null;
    this.save();
    this.broadcast(sid);
  }
}

const rooms = new Map<string, RoomManager>();

function getRoomManager(code: string): RoomManager {
  let manager = rooms.get(code);
  if (!manager) {
    manager = new RoomManager(code, (emptyCode) => {
      rooms.delete(emptyCode);
    });
    rooms.set(code, manager);
  }
  return manager;
}

async function startServer(): Promise<void> {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 4 * 1024 * 1024,
  });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith('/ws/')) {
      return;
    }
    const code = (url.pathname.split('/')[2] ?? '').toUpperCase();
    if (!/^[A-Z0-9]{3,10}$/.test(code)) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      getRoomManager(code).attach(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Producto Imposible escuchando en http://0.0.0.0:${port}`);
  });
}

void startServer();
