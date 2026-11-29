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

    const colors = ['#E11D48', '#F59E0B', '#0D9488', '#2563EB', '#18181B'];
    const particles = Array.from({ length: 90 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      w: 8 + Math.random() * 8,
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
        <section className="rounded-2xl border-2 border-[#18181B] bg-[#18181B] p-6 sm:p-10 text-white studio-shadow">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#F59E0B]">
                <Trophy className="h-4 w-4" />
                <span>Gran Final de Producto Imposible</span>
              </div>
              <h1 className="font-display text-4xl font-extrabold text-white sm:text-5xl text-balance">
                {isTie
                  ? `¡Campeones empatados: ${winners.map((w) => w.name).join(' y ')}!`
                  : `¡${winners[0]?.name ?? 'Ganador'} es el Magnate Supremo!`}
              </h1>
              <p className="text-lg font-semibold text-[#E4E4E7]">
                Fortuna total recaudada:{' '}
                <span className="font-mono font-bold text-[#2DD4BF]">
                  {formatMoney(phase.topTotalEarnings)}
                </span>
              </p>
            </div>

            {roomState.me.isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  sfx.playPhaseChange();
                  onPlayAgain();
                }}
                className="studio-btn inline-flex h-13 items-center justify-center gap-2 rounded-xl border-2 border-[#18181B] bg-[#F59E0B] px-6 text-base font-extrabold text-[#18181B] cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Jugar otra partida</span>
              </button>
            ) : (
              <div className="rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white shrink-0">
                El administrador puede iniciar una nueva partida.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border-2 border-[#18181B] bg-white p-6 studio-shadow">
          <h2 className="font-display text-2xl font-extrabold text-[#18181B] border-b border-[#E4E4E7] pb-3 mb-4">
            Clasificación definitiva
          </h2>
          <div className="divide-y divide-[#E4E4E7]">
            {phase.standings.map((p, idx) => {
              const isChamp = phase.overallWinnerIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between py-3.5 px-3 rounded-lg ${
                    isChamp ? 'bg-[#FEF3C7]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-bold text-[#52525B] w-7">
                      #{idx + 1}
                    </span>
                    {isChamp && <Crown className="h-5 w-5 text-[#D97706] shrink-0" />}
                    <span className="font-display text-lg font-extrabold text-[#18181B]">
                      {p.name}
                      {p.id === roomState.me.id ? ' (Tú)' : ''}
                    </span>
                  </div>
                  <span className="font-mono text-xl font-bold tabular-nums text-[#0D9488]">
                    {formatMoney(p.totalEarnings)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {phase.roundHistory.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-extrabold text-[#18181B]">
              Museo de inventos ganadores por ronda
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {phase.roundHistory.map((round) => {
                const topPoster = round.results[0];
                if (!topPoster) return null;
                return (
                  <div key={round.roundNumber} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#52525B]">
                      <span className="uppercase tracking-wider">Ronda {round.roundNumber}</span>
                      <span className="font-mono text-[#0D9488] tabular-nums">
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
