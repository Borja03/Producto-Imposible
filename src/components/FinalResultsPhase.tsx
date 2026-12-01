import { Crown, Download, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { downloadProductPoster } from '../lib/posterDownload';
import { sfx } from '../lib/sound';
import { formatMoney, type ClientRoomState, type RoundProductResult } from '../types/game';
import { PosterCard } from './PosterCard';

interface FinalResultsPhaseProps {
  roomState: ClientRoomState;
  onPlayAgain: () => void;
}

export function FinalResultsPhase({ roomState, onPlayAgain }: FinalResultsPhaseProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const phase = roomState.finalResultsPhase;
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);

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

  const allProducts: Array<{ roundNumber: number; product: RoundProductResult }> =
    phase.roundHistory.flatMap((round) =>
      round.results.map((product) => ({ roundNumber: round.roundNumber, product }))
    );

  const handleDownloadOne = async (roundNumber: number, product: RoundProductResult) => {
    const key = `${roundNumber}-${product.designerId}`;
    setDownloadingKey(key);
    sfx.playClick();
    try {
      await downloadProductPoster(product, roundNumber, lang);
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadAll = async () => {
    if (downloadingAll || allProducts.length === 0) return;
    setDownloadingAll(true);
    sfx.playClick();
    try {
      for (const item of allProducts) {
        await downloadProductPoster(item.product, item.roundNumber, lang);
        await new Promise((r) => setTimeout(r, 180));
      }
    } finally {
      setDownloadingAll(false);
    }
  };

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
                <span>{isEn ? 'TYCOON!' : '¡MAGNATE!'}</span>
              </div>
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-[#c80018] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-white animate-tele-ribbon">
                  <Trophy className="h-4 w-4" />
                  <span>
                    {isEn ? 'Impossible Product Grand Finale' : 'Gran Final de Producto Imposible'}
                  </span>
                </div>
                <h1 className="font-display text-4xl sm:text-6xl uppercase leading-none text-[#ffe600] tele-title-shadow animate-tele-slam text-balance">
                  {isTie
                    ? isEn
                      ? `TIED CHAMPIONS: ${winners.map((w) => w.name).join(' & ')}!`
                      : `¡CAMPEONES EMPATADOS: ${winners.map((w) => w.name).join(' Y ')}!`
                    : isEn
                      ? `${winners[0]?.name ?? 'WINNER'} IS THE SUPREME TYCOON!`
                      : `¡${winners[0]?.name ?? 'GANADOR'} ES EL MAGNATE SUPREMO!`}
                </h1>
                <p className="text-lg font-bold text-[#dfe6f5]">
                  {isEn ? 'Total fortune raised:' : 'Fortuna total recaudada:'}{' '}
                  <span className="font-display text-3xl text-[#2dd4bf] ml-1">
                    {formatMoney(phase.topTotalEarnings, lang)}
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
                <span>{isEn ? 'PLAY AGAIN' : 'JUGAR OTRA PARTIDA'}</span>
              </button>
            ) : (
              <div className="rounded-xl border-2 border-[#ffe600] bg-white/10 px-4 py-3 text-sm font-bold text-[#ffe600] shrink-0">
                {isEn
                  ? 'The host can start a new broadcast.'
                  : 'El administrador puede iniciar una nueva emisión.'}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-6 tele-tv-shadow">
          <h2 className="font-display text-2xl sm:text-3xl uppercase text-[#04134a] border-b-2 border-[#0a2f8f]/20 pb-3 mb-4">
            {isEn ? 'Final Standings' : 'Clasificación definitiva'}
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
                      {p.id === roomState.me.id ? (isEn ? ' (You)' : ' (Tú)') : ''}
                    </span>
                  </div>
                  <span className="font-display text-2xl sm:text-3xl tabular-nums text-[#0d9488]">
                    {formatMoney(p.totalEarnings, lang)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Full Product Museum + Downloader for EVERY product of the match */}
        {phase.roundHistory.length > 0 && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-3xl uppercase tracking-wide text-[#ffe600] tele-title-shadow-sm">
                  {isEn
                    ? 'Product Gallery & Downloads'
                    : 'Galería y descarga de todos los productos'}
                </h2>
                <p className="text-sm font-bold text-[#dfe6f5]">
                  {isEn
                    ? 'Save a full collector card PNG for any invention created in this match.'
                    : 'Descarga el cartel completo en PNG de cada invento creado en la partida.'}
                </p>
              </div>

              {allProducts.length > 1 && (
                <button
                  type="button"
                  disabled={downloadingAll}
                  onClick={handleDownloadAll}
                  className="tele-btn tele-btn-teal inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-extrabold uppercase tracking-wide cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {downloadingAll
                      ? isEn
                        ? 'Downloading...'
                        : 'Descargando...'
                      : isEn
                        ? `Download all (${allProducts.length})`
                        : `Descargar todos (${allProducts.length})`}
                  </span>
                </button>
              )}
            </div>

            {phase.roundHistory.map((round) => (
              <div key={round.roundNumber} className="space-y-3">
                <div className="flex items-center gap-3 border-b-2 border-[#ffe600]/35 pb-2">
                  <span className="rounded bg-[#c80018] px-3 py-1 font-display text-lg uppercase tracking-wider text-white">
                    {isEn ? `Round ${round.roundNumber}` : `Ronda ${round.roundNumber}`}
                  </span>
                  <span className="text-sm font-bold text-[#dfe6f5]">
                    {isEn
                      ? `${round.results.length} inventions`
                      : `${round.results.length} inventos`}
                  </span>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {round.results.map((product) => {
                    const key = `${round.roundNumber}-${product.designerId}`;
                    const isDownloading = downloadingKey === key;
                    return (
                      <div
                        key={key}
                        className="flex flex-col justify-between gap-3 rounded-2xl border-4 border-[#c9d2e3] bg-[#04134a]/75 p-3.5 tele-tv-shadow-sm"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between text-xs font-extrabold">
                            {product.isWinner ? (
                              <span className="rounded bg-[#ffe600] px-2.5 py-0.5 uppercase tracking-wider text-[#04134a]">
                                ★ {isEn ? 'Round winner' : 'Ganador'}
                              </span>
                            ) : (
                              <span className="rounded bg-white/15 px-2.5 py-0.5 uppercase tracking-wider text-[#dfe6f5]">
                                {isEn ? `Round ${round.roundNumber}` : `Ronda ${round.roundNumber}`}
                              </span>
                            )}
                            <span className="rounded bg-[#0d9488] px-2.5 py-0.5 font-mono text-white tabular-nums">
                              {formatMoney(product.totalRaised, lang)}
                            </span>
                          </div>

                          <PosterCard
                            title={product.title}
                            slogan={product.slogan}
                            description={product.description}
                            imageData={product.imageData}
                            designerName={product.designerName}
                            compact
                            highlight={product.isWinner}
                          />

                          <div className="rounded-xl bg-white/95 p-2.5 text-[11px] font-bold text-[#04134a] space-y-1">
                            <p className="truncate" title={product.problemText}>
                              <span className="text-[#0a2f8f] uppercase">
                                {isEn ? 'Problem:' : 'Problema:'}
                              </span>{' '}
                              {product.problemText}
                            </p>
                            <p className="truncate" title={product.restrictionText}>
                              <span className="text-[#c80018] uppercase">
                                {isEn ? 'Twist:' : 'Traba:'}
                              </span>{' '}
                              {product.restrictionText}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => handleDownloadOne(round.roundNumber, product)}
                          className="tele-btn tele-btn-gold inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-xs sm:text-sm font-extrabold uppercase tracking-wide cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          <Download className="h-4 w-4 shrink-0" />
                          <span>
                            {isDownloading
                              ? isEn
                                ? 'Generating PNG...'
                                : 'Generando PNG...'
                              : isEn
                                ? 'Download product'
                                : 'Descargar producto'}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        )}
      </main>
    </>
  );
}
