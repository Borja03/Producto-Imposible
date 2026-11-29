import type { Server, Socket } from 'socket.io';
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
  generateRoomCode,
  resetRoomToLobby,
  sanitizeDraftText,
  sanitizeImageData,
  sanitizeRoomForPlayer,
  sanitizeText,
  startRound,
} from './gameEngine.ts';
import { roomStore } from './store.ts';
import type { GameConfig, Room } from './types.ts';

const phaseTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearPhaseTimer(roomCode: string): void {
  const existing = phaseTimers.get(roomCode);
  if (existing) {
    clearTimeout(existing);
    phaseTimers.delete(roomCode);
  }
}

function schedulePhaseTimer(io: Server, room: Room): void {
  clearPhaseTimer(room.code);
  if (!room.phaseEndsAt) {
    return;
  }

  const delay = Math.max(250, room.phaseEndsAt - Date.now());
  const timer = setTimeout(() => {
    phaseTimers.delete(room.code);
    const latestRoom = roomStore.get(room.code);
    if (!latestRoom || !latestRoom.phaseEndsAt) return;
    if (Date.now() + 100 < latestRoom.phaseEndsAt) {
      schedulePhaseTimer(io, latestRoom);
      return;
    }
    handlePhaseTimeout(io, latestRoom);
  }, delay);

  phaseTimers.set(room.code, timer);
}

function handlePhaseTimeout(io: Server, room: Room): void {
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
  roomStore.set(room);
  schedulePhaseTimer(io, room);
  broadcastRoomState(io, room);
}

export function broadcastRoomState(io: Server, room: Room): void {
  for (const pid of room.playerOrder) {
    const player = room.players[pid];
    if (!player || !player.connected || !player.socketId) continue;
    const sanitized = sanitizeRoomForPlayer(room, pid);
    io.to(player.socketId).emit('room:state', sanitized);
  }
}

export function restorePersistedTimers(io: Server): void {
  for (const room of roomStore.all()) {
    if (room.phaseEndsAt) {
      // Give a small grace window on server restart so reconnecting clients don't miss the turn
      const minGraceEnd = Date.now() + 5000;
      if (room.phaseEndsAt < minGraceEnd) {
        room.phaseEndsAt = minGraceEnd;
        roomStore.set(room);
      }
      schedulePhaseTimer(io, room);
    }
  }
}

type AckResponse = (res: Record<string, unknown>) => void;

export function registerSocketHandlers(io: Server): void {
  io.on('connection', (socket: Socket) => {
    socket.on('room:create', (payload: { playerName?: string }, cb?: AckResponse) => {
      try {
        const cleanName = sanitizeText(payload?.playerName, 20);
        if (cleanName.length < 2) {
          cb?.({ ok: false, error: 'Introduce un nombre de entre 2 y 20 caracteres.' });
          return;
        }

        const code = generateRoomCode((candidate) => Boolean(roomStore.get(candidate)));
        const { room, player } = createRoom(code, cleanName, socket.id);
        roomStore.set(room);

        socket.join(room.code);
        socket.data.roomCode = room.code;
        socket.data.playerId = player.id;

        const state = sanitizeRoomForPlayer(room, player.id);
        cb?.({ ok: true, roomCode: room.code, playerToken: player.token, state });
      } catch (err) {
        console.error('room:create error:', err);
        cb?.({ ok: false, error: 'No se pudo crear la sala.' });
      }
    });

    socket.on(
      'room:join',
      (payload: { roomCode?: string; playerName?: string; playerToken?: string }, cb?: AckResponse) => {
        try {
          const code = sanitizeText(payload?.roomCode, 10).toUpperCase();
          const room = roomStore.get(code);
          if (!room) {
            cb?.({ ok: false, error: 'No existe ninguna sala con ese código.' });
            return;
          }

          // Reconnection with existing token
          if (payload?.playerToken) {
            const existing = Object.values(room.players).find((p) => p.token === payload.playerToken);
            if (existing) {
              if (existing.connected && existing.socketId && existing.socketId !== socket.id) {
                cb?.({
                  ok: false,
                  error: 'Ya estás conectado con esta identidad en otra pestaña de esta sala.',
                });
                return;
              }
              existing.socketId = socket.id;
              existing.connected = true;
              roomStore.set(room);

              socket.join(room.code);
              socket.data.roomCode = room.code;
              socket.data.playerId = existing.id;

              const state = sanitizeRoomForPlayer(room, existing.id);
              cb?.({ ok: true, roomCode: room.code, playerToken: existing.token, state });
              broadcastRoomState(io, room);
              return;
            }
          }

          if (room.phase !== 'LOBBY') {
            cb?.({
              ok: false,
              error: 'La partida ya está en curso. Solo pueden reconectarse los jugadores iniciales.',
            });
            return;
          }

          if (room.playerOrder.length >= 12) {
            cb?.({ ok: false, error: 'La sala ha alcanzado el máximo de 12 jugadores.' });
            return;
          }

          const cleanName = sanitizeText(payload?.playerName, 20);
          if (cleanName.length < 2) {
            cb?.({ ok: false, error: 'Introduce un nombre de entre 2 y 20 caracteres.' });
            return;
          }

          const normalized = cleanName.toLowerCase();
          const duplicateName = Object.values(room.players).some(
            (p) => p.name.trim().toLowerCase() === normalized
          );
          if (duplicateName) {
            cb?.({
              ok: false,
              error: 'Ya hay un jugador con ese nombre en esta sala. Elige otro distinto.',
            });
            return;
          }

          const playerId = crypto.randomUUID();
          const playerToken = crypto.randomUUID();
          room.players[playerId] = {
            id: playerId,
            token: playerToken,
            name: cleanName,
            socketId: socket.id,
            connected: true,
            isAdmin: false,
            totalEarnings: 0,
            joinedAt: Date.now(),
          };
          room.playerOrder.push(playerId);
          roomStore.set(room);

          socket.join(room.code);
          socket.data.roomCode = room.code;
          socket.data.playerId = playerId;

          const state = sanitizeRoomForPlayer(room, playerId);
          cb?.({ ok: true, roomCode: room.code, playerToken, state });
          broadcastRoomState(io, room);
        } catch (err) {
          console.error('room:join error:', err);
          cb?.({ ok: false, error: 'No se pudo unir a la sala.' });
        }
      }
    );

    socket.on(
      'room:reconnect',
      (payload: { roomCode?: string; playerToken?: string }, cb?: AckResponse) => {
        const code = sanitizeText(payload?.roomCode, 10).toUpperCase();
        const token = typeof payload?.playerToken === 'string' ? payload.playerToken : '';
        const room = roomStore.get(code);
        if (!room || !token) {
          cb?.({ ok: false, error: 'Sesión no encontrada.' });
          return;
        }
        const player = Object.values(room.players).find((p) => p.token === token);
        if (!player) {
          cb?.({ ok: false, error: 'Jugador no encontrado en la sala.' });
          return;
        }

        player.socketId = socket.id;
        player.connected = true;
        roomStore.set(room);

        socket.join(room.code);
        socket.data.roomCode = room.code;
        socket.data.playerId = player.id;

        const state = sanitizeRoomForPlayer(room, player.id);
        cb?.({ ok: true, roomCode: room.code, playerToken: player.token, state });
        broadcastRoomState(io, room);
      }
    );

    socket.on('room:leave', (cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      if (!roomCode || !playerId) {
        cb?.({ ok: true });
        return;
      }
      const room = roomStore.get(roomCode);
      if (!room) {
        cb?.({ ok: true });
        return;
      }

      socket.leave(roomCode);
      socket.data.roomCode = undefined;
      socket.data.playerId = undefined;

      const player = room.players[playerId];
      if (!player) {
        cb?.({ ok: true });
        return;
      }

      if (room.phase === 'LOBBY') {
        delete room.players[playerId];
        room.playerOrder = room.playerOrder.filter((id) => id !== playerId);
        if (room.playerOrder.length === 0) {
          clearPhaseTimer(room.code);
          roomStore.delete(room.code);
          cb?.({ ok: true });
          return;
        }
        if (player.isAdmin) {
          const nextAdmin = room.players[room.playerOrder[0]];
          if (nextAdmin) nextAdmin.isAdmin = true;
        }
      } else {
        player.connected = false;
        player.socketId = null;
        if (player.isAdmin) {
          const nextConnected = room.playerOrder
            .map((id) => room.players[id])
            .find((p) => p && p.connected && p.id !== playerId);
          if (nextConnected) {
            player.isAdmin = false;
            nextConnected.isAdmin = true;
          }
        }
      }

      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('config:update', (payload: { config?: Partial<GameConfig> }, cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      const player = room && playerId ? room.players[playerId] : undefined;
      if (!room || !player || !player.isAdmin) {
        cb?.({ ok: false, error: 'Solo el administrador puede cambiar la configuración.' });
        return;
      }
      if (room.phase !== 'LOBBY') {
        cb?.({ ok: false, error: 'La configuración solo se puede editar antes de empezar.' });
        return;
      }

      room.config = clampConfig(payload?.config ?? {}, room.config);
      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('game:start', (cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      const player = room && playerId ? room.players[playerId] : undefined;
      if (!room || !player || !player.isAdmin) {
        cb?.({ ok: false, error: 'Solo el administrador puede iniciar la partida.' });
        return;
      }
      if (room.phase !== 'LOBBY') {
        cb?.({ ok: false, error: 'La partida ya ha comenzado.' });
        return;
      }

      const connectedCount = room.playerOrder.filter((id) => room.players[id]?.connected).length;
      if (connectedCount < room.config.minPlayers) {
        cb?.({
          ok: false,
          error: `Se necesitan al menos ${room.config.minPlayers} jugadores conectados para empezar (hay ${connectedCount}).`,
        });
        return;
      }

      startRound(room, 1);
      roomStore.set(room);
      schedulePhaseTimer(io, room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('problem:draft', (payload: { text?: string }) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      if (!room || !playerId || room.phase !== 'WRITING_PROBLEMS' || !room.roundState) return;
      const entry = room.roundState.problems[playerId];
      if (!entry || entry.submitted) return;
      entry.draft = sanitizeDraftText(payload?.text, room.config.maxTextLength);
      roomStore.set(room);
    });

    socket.on('problem:submit', (payload: { text?: string }, cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      if (!room || !playerId || room.phase !== 'WRITING_PROBLEMS' || !room.roundState) {
        cb?.({ ok: false, error: 'No estás en la fase de problemas.' });
        return;
      }

      const entry = room.roundState.problems[playerId];
      if (!entry) {
        cb?.({ ok: false, error: 'Jugador no participante en esta ronda.' });
        return;
      }
      if (entry.submitted) {
        cb?.({ ok: false, error: 'Ya has enviado tu problema.' });
        return;
      }

      const clean = sanitizeText(payload?.text, room.config.maxTextLength);
      if (clean.length < 5) {
        cb?.({ ok: false, error: 'Escribe un problema un poco más descriptivo (mínimo 5 caracteres).' });
        return;
      }

      entry.text = clean;
      entry.draft = clean;
      entry.submitted = true;

      if (allPlayersSubmittedProblems(room)) {
        clearPhaseTimer(room.code);
        advanceToWritingRestrictions(room);
        schedulePhaseTimer(io, room);
      }

      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('restriction:draft', (payload: { text?: string }) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      if (!room || !playerId || room.phase !== 'WRITING_RESTRICTIONS' || !room.roundState) return;
      const entry = room.roundState.restrictions[playerId];
      if (!entry || entry.submitted) return;
      entry.draft = sanitizeDraftText(payload?.text, room.config.maxTextLength);
      roomStore.set(room);
    });

    socket.on('restriction:submit', (payload: { text?: string }, cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      if (!room || !playerId || room.phase !== 'WRITING_RESTRICTIONS' || !room.roundState) {
        cb?.({ ok: false, error: 'No estás en la fase de restricciones.' });
        return;
      }

      const entry = room.roundState.restrictions[playerId];
      if (!entry) {
        cb?.({ ok: false, error: 'Jugador no participante en esta ronda.' });
        return;
      }
      if (entry.submitted) {
        cb?.({ ok: false, error: 'La restricción no se puede modificar una vez enviada.' });
        return;
      }

      const clean = sanitizeText(payload?.text, room.config.maxTextLength);
      if (clean.length < 3) {
        cb?.({ ok: false, error: 'Escribe una restricción válida (mínimo 3 caracteres).' });
        return;
      }

      entry.text = clean;
      entry.draft = clean;
      entry.submitted = true;

      if (allPlayersSubmittedRestrictions(room)) {
        clearPhaseTimer(room.code);
        advanceToDesigningPosters(room);
        schedulePhaseTimer(io, room);
      }

      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on(
      'poster:autosave',
      (payload: { imageData?: string; title?: string; slogan?: string; description?: string }) => {
        const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
        const room = roomCode ? roomStore.get(roomCode) : undefined;
        if (!room || !playerId || room.phase !== 'DESIGNING_POSTERS' || !room.roundState) return;
        const poster = room.roundState.posters[playerId];
        if (!poster || poster.submitted) return;

        if (typeof payload?.imageData === 'string') {
          const safeImg = sanitizeImageData(payload.imageData);
          if (safeImg || payload.imageData === '') {
            poster.imageData = safeImg;
          }
        }
        if (typeof payload?.title === 'string') {
          poster.title = sanitizeDraftText(payload.title, 48);
        }
        if (typeof payload?.slogan === 'string') {
          poster.slogan = sanitizeDraftText(payload.slogan, 80);
        }
        if (typeof payload?.description === 'string') {
          poster.description = sanitizeDraftText(payload.description, 160);
        }
        poster.updatedAt = Date.now();
        roomStore.set(room);
      }
    );

    socket.on(
      'poster:submit',
      (
        payload: { imageData?: string; title?: string; slogan?: string; description?: string },
        cb?: AckResponse
      ) => {
        const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
        const room = roomCode ? roomStore.get(roomCode) : undefined;
        if (!room || !playerId || room.phase !== 'DESIGNING_POSTERS' || !room.roundState) {
          cb?.({ ok: false, error: 'No estás en la fase de diseño de carteles.' });
          return;
        }
        const poster = room.roundState.posters[playerId];
        if (!poster) {
          cb?.({ ok: false, error: 'No se encontró tu cartel.' });
          return;
        }
        if (poster.submitted) {
          cb?.({ ok: false, error: 'Ya has enviado tu cartel.' });
          return;
        }

        const title = sanitizeText(payload?.title, 48);
        if (title.length < 2) {
          cb?.({ ok: false, error: 'Ponle un nombre comercial a tu producto.' });
          return;
        }

        const safeImg = sanitizeImageData(payload?.imageData);
        poster.imageData = safeImg || poster.imageData;
        poster.title = title;
        poster.slogan = sanitizeText(payload?.slogan, 80);
        poster.description = sanitizeText(payload?.description, 160);
        poster.submitted = true;
        poster.updatedAt = Date.now();

        if (allPlayersSubmittedPosters(room)) {
          clearPhaseTimer(room.code);
          advanceToPresenting(room);
          schedulePhaseTimer(io, room);
        }

        roomStore.set(room);
        broadcastRoomState(io, room);
        cb?.({ ok: true });
      }
    );

    socket.on('presentation:next', (cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      const player = room && playerId ? room.players[playerId] : undefined;
      if (!room || !player || room.phase !== 'PRESENTING' || !room.roundState) {
        cb?.({ ok: false, error: 'No estás en la fase de presentaciones.' });
        return;
      }

      const currentPresenterId =
        room.roundState.presentationOrder[room.roundState.currentPresentationIndex];
      if (!player.isAdmin && player.id !== currentPresenterId) {
        cb?.({
          ok: false,
          error: 'Solo el presentador actual o el administrador pueden pasar al siguiente producto.',
        });
        return;
      }

      clearPhaseTimer(room.code);
      advancePresentationOrInvesting(room);
      schedulePhaseTimer(io, room);
      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('investment:submit', (payload: { allocations?: Record<string, number> }, cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      if (!room || !playerId || room.phase !== 'INVESTING' || !room.roundState) {
        cb?.({ ok: false, error: 'No estás en la fase de inversión.' });
        return;
      }

      const record = room.roundState.investments[playerId];
      if (!record) {
        cb?.({ ok: false, error: 'Inversor no registrado en esta ronda.' });
        return;
      }
      if (record.confirmed) {
        cb?.({ ok: false, error: 'Ya confirmaste tus inversiones y no se pueden modificar.' });
        return;
      }

      const rawAlloc = payload?.allocations;
      if (!rawAlloc || typeof rawAlloc !== 'object' || Array.isArray(rawAlloc)) {
        cb?.({ ok: false, error: 'Formato de inversión inválido.' });
        return;
      }

      const cleanAlloc: Record<string, number> = {};
      let sum = 0;

      for (const [targetId, rawAmount] of Object.entries(rawAlloc)) {
        if (!room.players[targetId]) {
          cb?.({ ok: false, error: 'Producto de destino no válido.' });
          return;
        }
        if (targetId === playerId) {
          if (Number(rawAmount) > 0) {
            cb?.({ ok: false, error: 'No puedes invertir en tu propio producto.' });
            return;
          }
          continue;
        }

        const amount = typeof rawAmount === 'number' ? rawAmount : Number(rawAmount);
        if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 0) {
          cb?.({ ok: false, error: 'Las cantidades deben ser números enteros positivos o cero.' });
          return;
        }
        if (amount > 0) {
          cleanAlloc[targetId] = amount;
          sum += amount;
        }
      }

      if (sum !== room.config.initialBudget) {
        cb?.({
          ok: false,
          error: `Debes invertir exactamente todo tu presupuesto (${room.config.initialBudget}). Suma actual: ${sum}.`,
        });
        return;
      }

      record.allocations = cleanAlloc;
      record.confirmed = true;
      record.confirmedAt = Date.now();

      if (allPlayersConfirmedInvestments(room)) {
        clearPhaseTimer(room.code);
        finalizeRoundResults(room);
      }

      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('round:next', (cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      const player = room && playerId ? room.players[playerId] : undefined;
      if (!room || !player || !player.isAdmin) {
        cb?.({ ok: false, error: 'Solo el administrador puede avanzar de ronda.' });
        return;
      }
      if (room.phase !== 'ROUND_RESULTS') {
        cb?.({ ok: false, error: 'Solo se puede avanzar tras ver los resultados de la ronda.' });
        return;
      }

      clearPhaseTimer(room.code);
      advanceToNextRoundOrFinal(room);
      schedulePhaseTimer(io, room);
      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('game:play_again', (cb?: AckResponse) => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      const room = roomCode ? roomStore.get(roomCode) : undefined;
      const player = room && playerId ? room.players[playerId] : undefined;
      if (!room || !player || !player.isAdmin) {
        cb?.({ ok: false, error: 'Solo el administrador puede reiniciar la partida.' });
        return;
      }
      if (room.phase !== 'FINAL_RESULTS') {
        cb?.({ ok: false, error: 'La partida aún no ha finalizado.' });
        return;
      }

      clearPhaseTimer(room.code);
      resetRoomToLobby(room);
      roomStore.set(room);
      broadcastRoomState(io, room);
      cb?.({ ok: true });
    });

    socket.on('disconnect', () => {
      const { roomCode, playerId } = socket.data as { roomCode?: string; playerId?: string };
      if (!roomCode || !playerId) return;
      const room = roomStore.get(roomCode);
      if (!room) return;
      const player = room.players[playerId];
      if (!player || player.socketId !== socket.id) return;

      player.connected = false;
      player.socketId = null;
      roomStore.set(room);
      broadcastRoomState(io, room);
    });
  });
}
