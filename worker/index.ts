import { DurableObject } from "cloudflare:workers";
import {
  advanceToDesigningPosters,
  advanceToNextRoundOrFinal,
  advanceToPresenting,
  advanceToWritingRestrictions,
  advancePresentationOrInvesting,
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
} from "../server/gameEngine.ts";
import type { Room as RoomState } from "../server/types.ts";

interface Attachment {
  code: string;
  sid: string;
  playerId: string | null;
}
type Ack = Record<string, unknown>;
const err = (error: string): Ack => ({ ok: false, error });

// Una sala sin actividad durante este tiempo se borra por completo (ver política de privacidad)
const ROOM_TTL_MS = 1000 * 60 * 60 * 12;

export class Room extends DurableObject<unknown> {
  private room: RoomState | null = null;
  // Imágenes ya guardadas en disco (clave -> dataURL), para escribir solo las que cambian
  private savedImgs = new Map<string, string>();

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    // Responde "ping" con "pong" sin despertar al objeto (mantiene viva la conexión gratis)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      await this.load();
    });
  }

  // ---------- persistencia ----------
  // La sala se guarda SIN imágenes en la clave "room", y cada cartel (PNG en base64, hasta
  // ~1,5 MB) en su propia clave "img:...", porque un valor de almacenamiento no puede ser enorme.
  private collectImages(room: RoomState): Map<string, string> {
    const imgs = new Map<string, string>();
    if (room.roundState) {
      for (const [pid, p] of Object.entries(room.roundState.posters)) {
        if (p.imageData) imgs.set(`img:cur:${pid}`, p.imageData);
      }
    }
    room.roundHistory.forEach((h, i) =>
      h.results.forEach((r) => {
        if (r.imageData) imgs.set(`img:h${i}:${r.designerId}`, r.imageData);
      })
    );
    return imgs;
  }

  private async load(): Promise<void> {
    const room = await this.ctx.storage.get<RoomState>("room");
    if (!room) {
      this.room = null;
      return;
    }
    const imgs = await this.ctx.storage.list<string>({ prefix: "img:" });
    if (room.roundState) {
      for (const [pid, p] of Object.entries(room.roundState.posters)) {
        p.imageData = imgs.get(`img:cur:${pid}`) ?? "";
      }
    }
    room.roundHistory.forEach((h, i) =>
      h.results.forEach((r) => {
        r.imageData = imgs.get(`img:h${i}:${r.designerId}`) ?? "";
      })
    );
    this.room = room;
    this.savedImgs = new Map(imgs);
  }

  private async save(): Promise<void> {
    const room = this.room;
    if (!room) return;
    room.updatedAt = Date.now();
    const imgs = this.collectImages(room);
    const entries: Record<string, unknown> = {
      room: JSON.parse(JSON.stringify(room, (k, v) => (k === "imageData" ? "" : v))),
    };
    for (const [k, v] of imgs) {
      if (this.savedImgs.get(k) !== v) entries[k] = v;
    }
    await this.ctx.storage.put(entries);
    const stale = [...this.savedImgs.keys()].filter((k) => !imgs.has(k));
    if (stale.length) await this.ctx.storage.delete(stale);
    this.savedImgs = imgs;
    // Sin temporizador de fase, la alarma queda para el borrado por inactividad
    if (!room.phaseEndsAt) await this.ctx.storage.setAlarm(room.updatedAt + ROOM_TTL_MS);
  }

  private async purge(): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.room = null;
    this.savedImgs.clear();
    for (const ws of this.ctx.getWebSockets()) ws.close(1000, "Sala caducada");
  }

  // ---------- temporizador de fase (alarma) ----------
  private async schedule(): Promise<void> {
    const at = this.room?.phaseEndsAt;
    if (at) await this.ctx.storage.setAlarm(Math.max(Date.now() + 250, at));
    else if (this.room) await this.ctx.storage.setAlarm(this.room.updatedAt + ROOM_TTL_MS);
  }

  /** Guarda, reprograma la alarma y envía el estado a todos. */
  private async commit(): Promise<void> {
    await this.save();
    await this.schedule();
    this.broadcast();
  }

  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    if (Date.now() >= room.updatedAt + ROOM_TTL_MS) {
      await this.purge();
      return;
    }
    if (!room.phaseEndsAt) {
      await this.schedule();
      return;
    }
    if (Date.now() + 100 < room.phaseEndsAt) {
      await this.schedule();
      return;
    }
    switch (room.phase) {
      case "WRITING_PROBLEMS":
        advanceToWritingRestrictions(room);
        break;
      case "WRITING_RESTRICTIONS":
        advanceToDesigningPosters(room);
        break;
      case "DESIGNING_POSTERS":
        advanceToPresenting(room);
        break;
      case "PRESENTING":
        advancePresentationOrInvesting(room);
        break;
      case "INVESTING":
        finalizeRoundResults(room);
        break;
      default:
        return;
    }
    await this.commit();
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Se esperaba WebSocket", { status: 426 });
    }
    const code = (new URL(request.url).pathname.split("/")[2] ?? "").toUpperCase();
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code, sid: crypto.randomUUID(), playerId: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---------- utilidades ----------
  private att(ws: WebSocket): Attachment {
    return ws.deserializeAttachment() as Attachment;
  }

  private isLive(sid: string | null): boolean {
    if (!sid) return false;
    return this.ctx.getWebSockets().some((w) => this.att(w).sid === sid);
  }

  private broadcast(exceptSid?: string): void {
    const room = this.room;
    if (!room) return;
    for (const ws of this.ctx.getWebSockets()) {
      const { sid, playerId } = this.att(ws);
      if (sid === exceptSid || !playerId || !room.players[playerId]) continue;
      ws.send(
        JSON.stringify({ event: "room:state", payload: sanitizeRoomForPlayer(room, playerId) })
      );
    }
  }

  // ---------- mensajes ----------
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== "string") return;
    let msg: { id?: number; event?: string; payload?: any };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    let res: Ack;
    try {
      res = await this.handle(ws, String(msg.event), msg.payload);
    } catch (err) {
      console.error("handler error:", err);
      res = { ok: false, error: "Error interno del servidor." };
    }
    if (typeof msg.id === "number") ws.send(JSON.stringify({ ack: msg.id, res }));
  }

  private async handle(ws: WebSocket, event: string, payload: any): Promise<Ack> {
    const a = this.att(ws);
    const room = this.room;
    const me = room && a.playerId ? room.players[a.playerId] : undefined;

    switch (event) {
      case "room:create": {
        const name = sanitizeText(payload?.playerName, 20);
        if (name.length < 2) {
          return { ok: false, error: "Introduce un nombre de entre 2 y 20 caracteres." };
        }
        if (room) return { ok: false, error: "ROOM_EXISTS" };
        const created = createRoom(a.code, name, a.sid);
        this.room = created.room;
        ws.serializeAttachment({ ...a, playerId: created.player.id });
        await this.save();
        return {
          ok: true,
          roomCode: created.room.code,
          playerToken: created.player.token,
          state: sanitizeRoomForPlayer(created.room, created.player.id),
        };
      }

      case "room:join": {
        if (!room) return { ok: false, error: "No existe ninguna sala con ese código." };

        if (payload?.playerToken) {
          const existing = Object.values(room.players).find((p) => p.token === payload.playerToken);
          if (existing) {
            if (existing.connected && existing.socketId && existing.socketId !== a.sid && this.isLive(existing.socketId)) {
              return { ok: false, error: "Ya estás conectado con esta identidad en otra pestaña de esta sala." };
            }
            existing.socketId = a.sid;
            existing.connected = true;
            ws.serializeAttachment({ ...a, playerId: existing.id });
            await this.save();
            this.broadcast(a.sid);
            return {
              ok: true,
              roomCode: room.code,
              playerToken: existing.token,
              state: sanitizeRoomForPlayer(room, existing.id),
            };
          }
        }

        if (room.phase !== "LOBBY") {
          return { ok: false, error: "La partida ya está en curso. Solo pueden reconectarse los jugadores iniciales." };
        }
        if (room.playerOrder.length >= 12) {
          return { ok: false, error: "La sala ha alcanzado el máximo de 12 jugadores." };
        }
        const name = sanitizeText(payload?.playerName, 20);
        if (name.length < 2) {
          return { ok: false, error: "Introduce un nombre de entre 2 y 20 caracteres." };
        }
        const dup = Object.values(room.players).some(
          (p) => p.name.trim().toLowerCase() === name.toLowerCase()
        );
        if (dup) {
          return { ok: false, error: "Ya hay un jugador con ese nombre en esta sala. Elige otro distinto." };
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
        ws.serializeAttachment({ ...a, playerId });
        await this.save();
        this.broadcast(a.sid);
        return {
          ok: true,
          roomCode: room.code,
          playerToken,
          state: sanitizeRoomForPlayer(room, playerId),
        };
      }

      case "room:reconnect": {
        const token = typeof payload?.playerToken === "string" ? payload.playerToken : "";
        if (!room || !token) return { ok: false, error: "Sesión no encontrada." };
        const player = Object.values(room.players).find((p) => p.token === token);
        if (!player) return { ok: false, error: "Jugador no encontrado en la sala." };
        player.socketId = a.sid;
        player.connected = true;
        ws.serializeAttachment({ ...a, playerId: player.id });
        await this.save();
        this.broadcast(a.sid);
        return {
          ok: true,
          roomCode: room.code,
          playerToken: player.token,
          state: sanitizeRoomForPlayer(room, player.id),
        };
      }

      case "room:leave": {
        if (!room || !me) return { ok: true };
        ws.serializeAttachment({ ...a, playerId: null });

        if (room.phase === "LOBBY") {
          delete room.players[me.id];
          room.playerOrder = room.playerOrder.filter((id) => id !== me.id);
          if (room.playerOrder.length === 0) {
            await this.ctx.storage.deleteAll();
            this.room = null;
            this.savedImgs.clear();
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
        await this.save();
        this.broadcast(a.sid);
        return { ok: true };
      }

      case "config:update": {
        if (!room || !me || !me.isAdmin) {
          return { ok: false, error: "Solo el administrador puede cambiar la configuración." };
        }
        if (room.phase !== "LOBBY") {
          return { ok: false, error: "La configuración solo se puede editar antes de empezar." };
        }
        room.config = clampConfig(payload?.config ?? {}, room.config);
        await this.save();
        this.broadcast();
        return { ok: true };
      }

      case "game:start": {
        if (!room || !me || !me.isAdmin) return err("Solo el administrador puede iniciar la partida.");
        if (room.phase !== "LOBBY") return err("La partida ya ha comenzado.");
        const connected = room.playerOrder.filter((id) => room.players[id]?.connected).length;
        if (connected < room.config.minPlayers) {
          return err(
            `Se necesitan al menos ${room.config.minPlayers} jugadores conectados para empezar (hay ${connected}).`
          );
        }
        startRound(room, 1);
        await this.commit();
        return { ok: true };
      }

      case "problem:draft": {
        const entry = room?.roundState?.problems[me?.id ?? ""];
        if (!room || !me || room.phase !== "WRITING_PROBLEMS" || !entry || entry.submitted) return { ok: false };
        entry.draft = sanitizeDraftText(payload?.text, room.config.maxTextLength);
        await this.save();
        return { ok: true };
      }

      case "problem:submit": {
        if (!room || !me || room.phase !== "WRITING_PROBLEMS" || !room.roundState) {
          return err("No estás en la fase de problemas.");
        }
        const entry = room.roundState.problems[me.id];
        if (!entry) return err("Jugador no participante en esta ronda.");
        if (entry.submitted) return err("Ya has enviado tu problema.");
        const clean = sanitizeText(payload?.text, room.config.maxTextLength);
        if (clean.length < 5) return err("Escribe un problema un poco más descriptivo (mínimo 5 caracteres).");
        entry.text = clean;
        entry.draft = clean;
        entry.submitted = true;
        if (allPlayersSubmittedProblems(room)) advanceToWritingRestrictions(room);
        await this.commit();
        return { ok: true };
      }

      case "restriction:draft": {
        const entry = room?.roundState?.restrictions[me?.id ?? ""];
        if (!room || !me || room.phase !== "WRITING_RESTRICTIONS" || !entry || entry.submitted) return { ok: false };
        entry.draft = sanitizeDraftText(payload?.text, room.config.maxTextLength);
        await this.save();
        return { ok: true };
      }

      case "restriction:submit": {
        if (!room || !me || room.phase !== "WRITING_RESTRICTIONS" || !room.roundState) {
          return err("No estás en la fase de restricciones.");
        }
        const entry = room.roundState.restrictions[me.id];
        if (!entry) return err("Jugador no participante en esta ronda.");
        if (entry.submitted) return err("La restricción no se puede modificar una vez enviada.");
        const clean = sanitizeText(payload?.text, room.config.maxTextLength);
        if (clean.length < 3) return err("Escribe una restricción válida (mínimo 3 caracteres).");
        entry.text = clean;
        entry.draft = clean;
        entry.submitted = true;
        if (allPlayersSubmittedRestrictions(room)) advanceToDesigningPosters(room);
        await this.commit();
        return { ok: true };
      }

      case "poster:autosave": {
        const poster = room?.roundState?.posters[me?.id ?? ""];
        if (!room || !me || room.phase !== "DESIGNING_POSTERS" || !poster || poster.submitted) return { ok: false };
        if (typeof payload?.imageData === "string") {
          const safeImg = sanitizeImageData(payload.imageData);
          if (safeImg || payload.imageData === "") poster.imageData = safeImg;
        }
        if (typeof payload?.title === "string") poster.title = sanitizeDraftText(payload.title, 48);
        if (typeof payload?.slogan === "string") poster.slogan = sanitizeDraftText(payload.slogan, 80);
        if (typeof payload?.description === "string") {
          poster.description = sanitizeDraftText(payload.description, 160);
        }
        poster.updatedAt = Date.now();
        await this.save();
        return { ok: true };
      }

      case "poster:submit": {
        if (!room || !me || room.phase !== "DESIGNING_POSTERS" || !room.roundState) {
          return err("No estás en la fase de diseño de carteles.");
        }
        const poster = room.roundState.posters[me.id];
        if (!poster) return err("No se encontró tu cartel.");
        if (poster.submitted) return err("Ya has enviado tu cartel.");
        const title = sanitizeText(payload?.title, 48);
        if (title.length < 2) return err("Ponle un nombre comercial a tu producto.");
        poster.imageData = sanitizeImageData(payload?.imageData) || poster.imageData;
        poster.title = title;
        poster.slogan = sanitizeText(payload?.slogan, 80);
        poster.description = sanitizeText(payload?.description, 160);
        poster.submitted = true;
        poster.updatedAt = Date.now();
        if (allPlayersSubmittedPosters(room)) advanceToPresenting(room);
        await this.commit();
        return { ok: true };
      }

      case "presentation:next": {
        if (!room || !me || room.phase !== "PRESENTING" || !room.roundState) {
          return err("No estás en la fase de presentaciones.");
        }
        const presenterId = room.roundState.presentationOrder[room.roundState.currentPresentationIndex];
        if (!me.isAdmin && me.id !== presenterId) {
          return err("Solo el presentador actual o el administrador pueden pasar al siguiente producto.");
        }
        advancePresentationOrInvesting(room);
        await this.commit();
        return { ok: true };
      }

      case "investment:submit": {
        if (!room || !me || room.phase !== "INVESTING" || !room.roundState) {
          return err("No estás en la fase de inversión.");
        }
        const record = room.roundState.investments[me.id];
        if (!record) return err("Inversor no registrado en esta ronda.");
        if (record.confirmed) return err("Ya confirmaste tus inversiones y no se pueden modificar.");
        const rawAlloc = payload?.allocations;
        if (!rawAlloc || typeof rawAlloc !== "object" || Array.isArray(rawAlloc)) {
          return err("Formato de inversión inválido.");
        }
        const cleanAlloc: Record<string, number> = {};
        let sum = 0;
        for (const [targetId, rawAmount] of Object.entries(rawAlloc)) {
          if (!room.players[targetId]) return err("Producto de destino no válido.");
          if (targetId === me.id) {
            if (Number(rawAmount) > 0) return err("No puedes invertir en tu propio producto.");
            continue;
          }
          const amount = typeof rawAmount === "number" ? rawAmount : Number(rawAmount);
          if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 0) {
            return err("Las cantidades deben ser números enteros positivos o cero.");
          }
          if (amount > 0) {
            cleanAlloc[targetId] = amount;
            sum += amount;
          }
        }
        if (sum !== room.config.initialBudget) {
          return err(`Debes invertir exactamente todo tu presupuesto (${room.config.initialBudget}). Suma actual: ${sum}.`);
        }
        record.allocations = cleanAlloc;
        record.confirmed = true;
        record.confirmedAt = Date.now();
        if (allPlayersConfirmedInvestments(room)) finalizeRoundResults(room);
        await this.commit();
        return { ok: true };
      }

      case "round:next": {
        if (!room || !me || !me.isAdmin) return err("Solo el administrador puede avanzar de ronda.");
        if (room.phase !== "ROUND_RESULTS") return err("Solo se puede avanzar tras ver los resultados de la ronda.");
        advanceToNextRoundOrFinal(room);
        await this.commit();
        return { ok: true };
      }

      case "game:play_again": {
        if (!room || !me || !me.isAdmin) return err("Solo el administrador puede reiniciar la partida.");
        if (room.phase !== "FINAL_RESULTS") return err("La partida aún no ha finalizado.");
        resetRoomToLobby(room);
        await this.commit();
        return { ok: true };
      }

      default:
        return err(`Evento desconocido: "${event}".`);
    }
  }

  // ---------- desconexiones ----------
  private async onGone(ws: WebSocket): Promise<void> {
    const { sid, playerId } = this.att(ws);
    const player = this.room && playerId ? this.room.players[playerId] : undefined;
    if (!this.room || !player || player.socketId !== sid) return;
    player.connected = false;
    player.socketId = null;
    await this.save();
    this.broadcast(sid);
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    await this.onGone(ws);
    try {
      ws.close(code >= 1000 && code < 5000 && code !== 1005 && code !== 1006 ? code : 1000, "bye");
    } catch {
      /* ya cerrado */
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.onGone(ws);
  }
}

export default {
  async fetch(request: Request, env: { ROOM: DurableObjectNamespace }): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/ws/")) {
      const code = (url.pathname.split("/")[2] ?? "").toUpperCase();
      if (!/^[A-Z0-9]{3,10}$/.test(code)) {
        return new Response("Código de sala no válido", { status: 400 });
      }
      return env.ROOM.get(env.ROOM.idFromName(code)).fetch(request);
    }
    return new Response("Producto Imposible");
  },
};