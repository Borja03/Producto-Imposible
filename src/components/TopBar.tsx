import { Copy, Check, Volume2, VolumeX, LogOut, HelpCircle } from 'lucide-react';
import { useState } from 'react';
import type { ClientRoomState } from '../types/game';
import { sfx } from '../lib/sound';

interface TopBarProps {
  roomState: ClientRoomState | null;
  muted: boolean;
  onToggleMute: () => void;
  onLeaveRoom: () => void;
  onOpenRules: () => void;
}

export function TopBar({
  roomState,
  muted,
  onToggleMute,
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
    <header className="sticky top-0 z-30 border-b-2 border-[#18181B] bg-[#FAF6EC]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-xl font-extrabold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 sm:text-2xl">
            PRODUCTO IMPOSIBLE
          </span>
        </div>

        {roomState ? (
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <div className="hidden md:flex items-center gap-2 text-sm font-medium text-[#52525B] whitespace-nowrap">
              <span>Sala</span>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copiar código de sala"
                className="inline-flex items-center gap-1.5 font-mono font-bold text-[#18181B] underline decoration-[#E11D48] decoration-2 underline-offset-4 hover:text-[#E11D48] cursor-pointer"
              >
                {roomState.code}
                {copied ? <Check className="h-3.5 w-3.5 text-[#0D9488]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[140px]">{roomState.me.name}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onOpenRules();
                }}
                aria-label="Cómo se juega"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#18181B] bg-white px-3 text-sm font-semibold text-[#18181B] hover:bg-[#F2ECE1] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HelpCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Reglas</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#18181B] bg-white text-[#18181B] hover:bg-[#F2ECE1] shrink-0 cursor-pointer"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onLeaveRoom();
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#18181B] bg-[#E11D48] px-3.5 text-sm font-bold text-white hover:bg-[#BE123C] whitespace-nowrap shrink-0 cursor-pointer"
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
              onClick={onToggleMute}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border-2 border-[#18181B] bg-white text-[#18181B] hover:bg-[#F2ECE1] shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenRules();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-[#18181B] bg-white px-4 text-sm font-bold text-[#18181B] hover:bg-[#F2ECE1] whitespace-nowrap shrink-0 cursor-pointer"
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
