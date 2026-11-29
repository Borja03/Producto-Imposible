import { CheckCircle2, Clock, WifiOff } from 'lucide-react';
import type { PublicPlayer } from '../types/game';

interface PlayerProgressStripProps {
  players: PublicPlayer[];
  myId: string;
}

export function PlayerProgressStrip({ players, myId }: PlayerProgressStripProps) {
  return (
    <section className="rounded-xl border-2 border-[#18181B] bg-white p-4 studio-shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E4E7]">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
          Estado de los concursantes
        </h2>
        <span className="font-mono text-xs font-bold tabular-nums text-[#18181B]">
          {players.filter((p) => p.hasSubmitted).length} / {players.length} listos
        </span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {players.map((p) => {
          const done = Boolean(p.hasSubmitted);
          return (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${
                done
                  ? 'border-[#0D9488] bg-[#F0FDFA] text-[#115E59]'
                  : 'border-[#E4E4E7] bg-[#FAF6EC] text-[#3F3F46]'
              }`}
            >
              <span className="font-semibold truncate">
                {p.name}
                {p.id === myId ? ' (Tú)' : ''}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold shrink-0">
                {!p.connected ? (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-[#E11D48]" />
                    <span className="text-[#E11D48]">Offline</span>
                  </>
                ) : done ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488]" />
                    <span>Listo</span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Escribiendo</span>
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
