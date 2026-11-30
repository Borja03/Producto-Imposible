// Cliente WebSocket nativo para el servidor de Cloudflare (Durable Objects).
// Imita la parte de la API de Socket.IO que usa la app (on / off / emit con ack / connected),
// así App.tsx y los componentes casi no cambian.

const SOCKET_URL: string = import.meta.env.VITE_SOCKET_URL || '';
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_KEY = 'producto_imposible_session_v1';

export interface StoredSession {
  roomCode: string;
  playerToken: string;
  playerName: string;
}

export function saveSession(session: StoredSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage restriction errors
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed?.roomCode && parsed?.playerToken) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export interface SocketAck<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  roomCode?: string;
  playerToken?: string;
  state?: T;
}

type Handler = (...args: any[]) => void;
type AckFn = (res: any) => void;

function randomRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length]).join('');
}

function cleanCode(raw: unknown): string {
  return String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

export class GameSocket {
  connected = false;

  private ws: WebSocket | null = null;
  private roomCode: string | null = null;
  private wantOpen = false;
  private handlers = new Map<string, Set<Handler>>();
  private pending = new Map<number, AckFn>();
  private nextId = 1;
  private retryDelay = 600;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  on(event: string, handler: Handler): this {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler);
    return this;
  }

  off(event: string, handler: Handler): this {
    this.handlers.get(event)?.delete(handler);
    return this;
  }

  private fire(event: string, ...args: unknown[]): void {
    this.handlers.get(event)?.forEach((h) => h(...args));
  }

  emit(event: string, ...args: unknown[]): void {
    const last = args[args.length - 1];
    const ack = typeof last === 'function' ? (args.pop() as AckFn) : undefined;
    void this.send(event, args[0], ack);
  }

  /** Conecta con la sala guardada en sessionStorage (si hay) para reconectar tras recargar. */
  connectFromSession(): void {
    const stored = loadSession();
    if (stored) void this.connectTo(stored.roomCode, true);
  }

  private url(code: string): string {
    const base = SOCKET_URL
      ? SOCKET_URL.replace(/^http/, 'ws').replace(/\/$/, '')
      : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
    return `${base}/ws/${code}`;
  }

  /** announce=true avisa a la app con el evento "connect" (para que intente reconectar sesión). */
  private connectTo(code: string, announce: boolean): Promise<boolean> {
    if (this.roomCode === code && this.ws?.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }
    this.close();
    this.roomCode = code;
    this.wantOpen = true;
    return this.open(announce);
  }

  private open(announce: boolean): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.roomCode) return resolve(false);
      let ws: WebSocket;
      try {
        ws = new WebSocket(this.url(this.roomCode));
      } catch {
        return resolve(false);
      }
      this.ws = ws;
      let settled = false;

      const connectTimeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        if (this.ws === ws) {
          this.ws = null;
          this.connected = false;
        }
        try {
          ws.close();
        } catch {
          // Ignore close errors
        }
        resolve(false);
      }, 8000);

      ws.onopen = () => {
        clearTimeout(connectTimeout);
        if (settled) {
          try {
            ws.close();
          } catch {
            // Ignore
          }
          return;
        }
        this.connected = true;
        this.retryDelay = 600;
        this.pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('ping');
        }, 25000);
        settled = true;
        resolve(true);
        if (announce) this.fire('connect');
      };

      ws.onmessage = (e) => {
        if (typeof e.data !== 'string' || e.data === 'pong') return;
        try {
          const msg = JSON.parse(e.data);
          if (typeof msg.ack === 'number') {
            const cb = this.pending.get(msg.ack);
            this.pending.delete(msg.ack);
            cb?.(msg.res);
          } else if (typeof msg.event === 'string') {
            this.fire(msg.event, msg.payload);
          }
        } catch {
          // mensaje no válido: se ignora
        }
      };

      ws.onclose = () => {
        clearTimeout(connectTimeout);
        if (this.ws !== ws) return; // conexión antigua (ya sustituida o cerrada a propósito)
        const wasConnected = this.connected;
        this.connected = false;
        this.stopPing();
        this.pending.forEach((cb) => cb({ ok: false, error: 'Conexión perdida con el servidor.' }));
        this.pending.clear();
        if (!settled) {
          settled = true;
          resolve(false);
        }
        if (wasConnected) this.fire('disconnect');
        if (this.wantOpen) this.scheduleRetry();
      };
    });
  }

  private scheduleRetry(): void {
    const stored = loadSession();
    // Si ya no hay sesión de esta sala, no tiene sentido seguir reintentando
    if (!stored || stored.roomCode !== this.roomCode) {
      this.wantOpen = false;
      return;
    }
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.wantOpen) void this.open(true);
    }, this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 2, 4000);
  }

  private stopPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  /** Cierra a propósito, sin avisar a la app ni reintentar. */
  private close(): void {
    this.wantOpen = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.stopPing();
    const ws = this.ws;
    this.ws = null;
    this.connected = false;
    this.roomCode = null;
    ws?.close();
  }

  private request(event: string, payload: unknown): Promise<any> {
    return new Promise((resolve) => {
      const id = this.nextId++;
      this.pending.set(id, resolve);
      this.ws!.send(JSON.stringify({ id, event, payload }));
    });
  }

  private async send(event: string, payload: unknown, ack?: AckFn): Promise<void> {
    const done = (res: any) => ack?.(res);
    const offline = { ok: false, error: 'No se pudo conectar con el servidor.' };

    if (event === 'room:create') {
      // El código lo genera el cliente; si ya existe, el servidor responde ROOM_EXISTS y probamos otro
      for (let i = 0; i < 5; i++) {
        if (!(await this.connectTo(randomRoomCode(), false))) return done(offline);
        const res = await this.request(event, payload);
        if (res?.ok || res?.error !== 'ROOM_EXISTS') return done(res);
      }
      return done({ ok: false, error: 'No se pudo crear la sala.' });
    }

    if (event === 'room:join' || event === 'room:reconnect') {
      const code = cleanCode((payload as { roomCode?: string } | undefined)?.roomCode);
      if (!code) return done({ ok: false, error: 'Código de sala no válido.' });
      if (!(await this.connectTo(code, false))) return done(offline);
    }

    if (!this.connected || !this.ws) return done({ ok: false, error: 'Sin conexión con el servidor.' });

    if (!ack) {
      this.ws.send(JSON.stringify({ event, payload }));
      return;
    }
    const res = await this.request(event, payload);
    if (event === 'room:leave') this.close();
    done(res);
  }
}

let socketInstance: GameSocket | null = null;

export function getSocket(): GameSocket {
  if (!socketInstance) {
    socketInstance = new GameSocket();
    socketInstance.connectFromSession();
  }
  return socketInstance;
}

export function emitWithAck<T = Record<string, unknown>>(
  socket: GameSocket,
  event: string,
  payload?: unknown
): Promise<SocketAck<T>> {
  return new Promise((resolve) => {
    const cb = (res: SocketAck<T>) => resolve(res ?? { ok: false, error: 'Sin respuesta del servidor.' });
    if (payload === undefined) socket.emit(event, cb);
    else socket.emit(event, payload, cb);
  });
}