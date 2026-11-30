import { Copy, Check, Volume2, VolumeX, LogOut, HelpCircle, Music } from 'lucide-react';
import { useState } from 'react';
import type { ClientRoomState } from '../types/game';
import { sfx } from '../lib/sound';

interface TopBarProps {
  roomState: ClientRoomState | null;
  muted: boolean;
  musicMuted: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onLeaveRoom: () => void;
  onOpenRules: () => void;
}

export function TopBar({
  roomState,
  muted,
  musicMuted,
  onToggleMute,
  onToggleMusic,
  onLeaveRoom,
  onOpenRules,
}: TopBarProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    if (!roomState) return;
    sfx.playClick();
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b-4 border-[#ffe600] tele-chrome-bar text-[#04134a] shadow-lg">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-display text-xl sm:text-2xl tracking-wide text-[#04134a] whitespace-nowrap shrink-0">
              CANAL IMPOSIBLE
            </span>
            <span className="hidden sm:inline-block rounded bg-[#04134a] px-2 py-0.5 font-display text-xs tracking-wider text-[#ffe600] uppercase">
              TELETIENDA
            </span>
          </div>

          <span className="hidden lg:inline-flex items-center gap-2 rounded-md bg-[#c80018] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm">
            <span className="h-2.5 w-2.5 rounded-full bg-white animate-tele-live-dot" />
            <span>EN DIRECTO</span>
          </span>
        </div>

        {roomState ? (
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <div className="hidden md:flex items-center gap-2 rounded-lg border-2 border-[#04134a] bg-white/90 px-3 py-1.5 text-xs font-bold text-[#04134a] whitespace-nowrap shadow-sm">
              <span className="uppercase text-[#0a2f8f]">Sala</span>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copiar código de sala"
                className="inline-flex items-center gap-1 font-mono text-sm font-extrabold text-[#c80018] underline decoration-[#0a2f8f] decoration-2 underline-offset-2 hover:text-[#0a2f8f] cursor-pointer"
              >
                {roomState.code}
                {copied ? <Check className="h-3.5 w-3.5 text-[#0d9488]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <span aria-hidden="true" className="text-[#8e9ab5]">|</span>
              <span className="truncate max-w-[130px] font-bold">{roomState.me.name}</span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onOpenRules();
                }}
                aria-label="Cómo se juega"
                className="tele-btn tele-btn-chrome inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HelpCircle className="h-4 w-4 text-[#0a2f8f]" />
                <span className="hidden sm:inline">Reglas</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onToggleMusic();
                }}
                title={musicMuted ? 'Activar música de teletienda' : 'Silenciar música de teletienda'}
                aria-label={musicMuted ? 'Activar música de fondo' : 'Silenciar música de fondo'}
                className={`tele-btn inline-flex h-10 w-10 items-center justify-center rounded-full shrink-0 cursor-pointer ${
                  musicMuted || muted
                    ? 'tele-btn-chrome opacity-65'
                    : 'tele-btn-gold'
                }`}
              >
                <Music className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? 'Activar todo el audio' : 'Silenciar todo el audio'}
                aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                className="tele-btn tele-btn-chrome inline-flex h-10 w-10 items-center justify-center rounded-full shrink-0 cursor-pointer"
              >
                {muted ? <VolumeX className="h-4 w-4 text-[#c80018]" /> : <Volume2 className="h-4 w-4 text-[#04134a]" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onLeaveRoom();
                }}
                className="tele-btn tele-btn-red inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs sm:text-sm font-display tracking-wide uppercase whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Salir</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onToggleMusic();
              }}
              title={musicMuted ? 'Activar música de teletienda' : 'Silenciar música de teletienda'}
              aria-label={musicMuted ? 'Activar música de fondo' : 'Silenciar música de fondo'}
              className={`tele-btn inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold shrink-0 cursor-pointer ${
                musicMuted || muted
                  ? 'tele-btn-chrome opacity-65'
                  : 'tele-btn-gold'
              }`}
            >
              <Music className="h-4 w-4" />
              <span className="hidden sm:inline">{musicMuted || muted ? 'Música OFF' : 'Música ON'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Activar todo el audio' : 'Silenciar todo el audio'}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="tele-btn tele-btn-chrome inline-flex h-10 w-10 items-center justify-center rounded-full shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#c80018]" /> : <Volume2 className="h-4 w-4 text-[#04134a]" />}
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenRules();
              }}
              className="tele-btn tele-btn-blue inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs sm:text-sm font-display tracking-wide uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
              <span>Cómo jugar</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
