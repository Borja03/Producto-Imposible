import { CheckCircle2, Clock, WifiOff } from 'lucide-react';
import type { PublicPlayer } from '../types/game';

interface PlayerProgressStripProps {
  players: PublicPlayer[];
  myId: string;
}

export function PlayerProgressStrip({ players, myId }: PlayerProgressStripProps) {
  return (
    <section className="rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-4 sm:p-5 tele-tv-shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#0a2f8f]/20">
        <h2 className="font-display text-base sm:text-lg uppercase tracking-wide text-[#04134a]">
          Concursantes en el plató
        </h2>
        <span className="rounded-full bg-[#04134a] px-3 py-1 font-mono text-xs font-extrabold tabular-nums text-[#ffe600]">
          {players.filter((p) => p.hasSubmitted).length} / {players.length} listos
        </span>
      </div>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {players.map((p) => {
          const done = Boolean(p.hasSubmitted);
          return (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 text-sm shadow-sm ${
                !p.connected
                  ? 'border-[#c80018] bg-[#fff1f2] text-[#7a000f]'
                  : done
                    ? 'border-[#0d9488] bg-[#e6fffa] text-[#064e3b]'
                    : 'border-[#0a2f8f]/35 bg-white text-[#04134a]'
              }`}
            >
              <span className="font-bold truncate">
                {p.name}
                {p.id === myId ? ' (Tú)' : ''}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase shrink-0">
                {!p.connected ? (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-[#c80018]" />
                    <span className="text-[#c80018]">Offline</span>
                  </>
                ) : done ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0d9488]" />
                    <span>Listo</span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5 text-[#c80018]" />
                    <span className="text-[#0a2f8f]">Creando</span>
                  </>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
