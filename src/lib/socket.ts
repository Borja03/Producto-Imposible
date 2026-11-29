import { io, type Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
      reconnectionDelayMax: 4000,
    });
  }
  return socketInstance;
}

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

export function emitWithAck<T = Record<string, unknown>>(
  socket: Socket,
  event: string,
  payload?: unknown
): Promise<SocketAck<T>> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: SocketAck<T>) => {
        resolve(res ?? { ok: false, error: 'Sin respuesta del servidor.' });
      });
    } else {
      socket.emit(event, payload, (res: SocketAck<T>) => {
        resolve(res ?? { ok: false, error: 'Sin respuesta del servidor.' });
      });
    }
  });
}
