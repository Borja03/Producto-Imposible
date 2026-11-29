import fs from 'fs';
import path from 'path';
import type { Room } from './types.ts';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const ROOM_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours idle TTL

class RoomStore {
  private rooms = new Map<string, Room>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.loadFromDisk();
  }

  private ensureDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(ROOMS_FILE)) {
        return;
      }
      const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, Room>;
      const now = Date.now();
      for (const [code, room] of Object.entries(parsed)) {
        if (now - room.updatedAt < ROOM_TTL_MS) {
          // On server boot, all sockets start disconnected until clients reconnect
          for (const player of Object.values(room.players)) {
            player.connected = false;
            player.socketId = null;
          }
          this.rooms.set(code, room);
        }
      }
    } catch (err) {
      console.error('Error loading rooms from disk:', err);
    }
  }

  public scheduleSave(): void {
    if (this.saveTimer) {
      return;
    }
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushNow();
    }, 500);
  }

  public flushNow(): void {
    try {
      this.ensureDir();
      const now = Date.now();
      const serializable: Record<string, Room> = {};
      for (const [code, room] of this.rooms.entries()) {
        if (now - room.updatedAt < ROOM_TTL_MS) {
          serializable[code] = room;
        } else {
          this.rooms.delete(code);
        }
      }
      const tmpFile = `${ROOMS_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(serializable), 'utf-8');
      fs.renameSync(tmpFile, ROOMS_FILE);
    } catch (err) {
      console.error('Error persisting rooms to disk:', err);
    }
  }

  public get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  public set(room: Room): void {
    room.updatedAt = Date.now();
    this.rooms.set(room.code, room);
    this.scheduleSave();
  }

  public delete(code: string): void {
    this.rooms.delete(code.toUpperCase());
    this.scheduleSave();
  }

  public all(): Room[] {
    return Array.from(this.rooms.values());
  }
}

export const roomStore = new RoomStore();
