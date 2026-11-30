import { Crown, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ClientRoomState } from '../types/game';
import { formatMoney } from '../types/game';
import { sfx } from '../lib/sound';
import { PosterCard } from './PosterCard';

interface FinalResultsPhaseProps {
  roomState: ClientRoomState;
  onPlayAgain: () => void;
}

export function FinalResultsPhase({ roomState, onPlayAgain }: FinalResultsPhaseProps) {
  const phase = roomState.finalResultsPhase;
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    sfx.playFanfare();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#ffe600', '#c80018', '#1f6fe0', '#8a2bd0', '#ffffff'];
    const particles = Array.from({ length: 95 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      w: 9 + Math.random() * 8,
      h: 6 + Math.random() * 6,
      vy: 2 + Math.random() * 3.5,
      vx: (Math.random() - 0.5) * 2,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.12,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let animId = 0;
    let frames = 0;
    const tick = () => {
      frames += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (frames < 260) {
        animId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  if (!phase) return null;

  const winners = phase.standings.filter((p) => phase.overallWinnerIds.includes(p.id));
  const isTie = winners.length > 1;

  return (
    <>
      <canvas
        ref={confettiCanvasRef}
        className="pointer-events-none fixed inset-0 z-40 h-full w-full"
      />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        <section className="rounded-2xl border-4 border-[#ffe600] bg-[#16033a]/95 p-6 sm:p-10 text-white tele-tv-shadow">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-6">
              <div className="hidden sm:flex h-28 w-28 shrink-0 items-center justify-center text-center bg-[#ffe600] text-[#04134a] font-display text-2xl leading-none tele-starburst animate-tele-starburst shadow-lg">
                <span>¡MAGNATE!</span>
              </div>
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-[#c80018] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white animate-tele-ribbon">
                  <Trophy className="h-4 w-4" />
                  <span>Gran Final de Producto Imposible</span>
                </div>
                <h1 className="font-display text-4xl sm:text-6xl uppercase leading-none text-[#ffe600] tele-title-shadow animate-tele-slam text-balance">
                  {isTie
                    ? `¡CAMPEONES EMPATADOS: ${winners.map((w) => w.name).join(' Y ')}!`
                    : `¡${winners[0]?.name ?? 'GANADOR'} ES EL MAGNATE SUPREMO!`}
                </h1>
                <p className="text-lg font-bold text-[#dfe6f5]">
                  Fortuna total recaudada:{' '}
                  <span className="font-display text-3xl text-[#2dd4bf] ml-1">
                    {formatMoney(phase.topTotalEarnings)}
                  </span>
                </p>
              </div>
            </div>

            {roomState.me.isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  sfx.playPhaseChange();
                  onPlayAgain();
                }}
                className="tele-btn tele-btn-gold tele-shine-overlay inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 font-display text-xl tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-5 w-5" />
                <span>JUGAR OTRA PARTIDA</span>
              </button>
            ) : (
              <div className="rounded-xl border-2 border-[#ffe600] bg-white/10 px-4 py-3 text-sm font-bold text-[#ffe600] shrink-0">
                El administrador puede iniciar una nueva emisión.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-6 tele-tv-shadow">
          <h2 className="font-display text-2xl sm:text-3xl uppercase text-[#04134a] border-b-2 border-[#0a2f8f]/20 pb-3 mb-4">
            Clasificación definitiva
          </h2>
          <div className="divide-y divide-[#0a2f8f]/15">
            {phase.standings.map((p, idx) => {
              const isChamp = phase.overallWinnerIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between py-3.5 px-4 rounded-xl ${
                    isChamp ? 'bg-[#ffe600] border-2 border-[#04134a] my-1 shadow-sm' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-extrabold text-[#0a2f8f] w-7">
                      #{idx + 1}
                    </span>
                    {isChamp && <Crown className="h-5 w-5 text-[#c80018] shrink-0" />}
                    <span className="font-display text-xl sm:text-2xl uppercase text-[#04134a]">
                      {p.name}
                      {p.id === roomState.me.id ? ' (Tú)' : ''}
                    </span>
                  </div>
                  <span className="font-display text-2xl sm:text-3xl tabular-nums text-[#0d9488]">
                    {formatMoney(p.totalEarnings)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {phase.roundHistory.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-3xl uppercase tracking-wide text-[#ffe600] tele-title-shadow-sm">
              Museo de inventos ganadores por ronda
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {phase.roundHistory.map((round) => {
                const topPoster = round.results[0];
                if (!topPoster) return null;
                return (
                  <div key={round.roundNumber} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="rounded bg-[#c80018] px-2.5 py-0.5 uppercase tracking-wider text-white">
                        Ronda {round.roundNumber}
                      </span>
                      <span className="rounded bg-[#04134a] border border-[#ffe600] px-2.5 py-0.5 font-mono text-[#ffe600] tabular-nums">
                        {formatMoney(round.topAmount)}
                      </span>
                    </div>
                    <PosterCard
                      title={topPoster.title}
                      slogan={topPoster.slogan}
                      description={topPoster.description}
                      imageData={topPoster.imageData}
                      designerName={topPoster.designerName}
                      compact
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
