import { ArrowRight, Award, Download, Trophy, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { downloadProductPoster } from '../lib/posterDownload';
import { sfx } from '../lib/sound';
import { formatMoney, type ClientRoomState, type RoundProductResult } from '../types/game';
import { PosterCard } from './PosterCard';

interface RoundResultsPhaseProps {
  roomState: ClientRoomState;
  onNextRound: () => void;
}

export function RoundResultsPhase({ roomState, onNextRound }: RoundResultsPhaseProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const phase = roomState.roundResultsPhase;
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);

  useEffect(() => {
    sfx.playFanfare();
  }, [phase?.roundNumber]);

  if (!phase) return null;

  const handleDownloadOne = async (product: RoundProductResult) => {
    setDownloadingId(product.designerId);
    sfx.playClick();
    try {
      await downloadProductPoster(product, phase.roundNumber, lang);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadAll = async () => {
    if (downloadingAll || phase.results.length === 0) return;
    setDownloadingAll(true);
    sfx.playClick();
    try {
      for (const product of phase.results) {
        await downloadProductPoster(product, phase.roundNumber, lang);
        await new Promise((r) => setTimeout(r, 180));
      }
    } finally {
      setDownloadingAll(false);
    }
  };

  const winners = phase.results.filter((r) => r.isWinner);
  const isTie = winners.length > 1;
  const isLastRound = roomState.currentRound >= roomState.config.rounds;
  const sortedStandings = [...roomState.players].sort((a, b) => b.totalEarnings - a.totalEarnings);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-8">
      {/* Winner Reveal Banner */}
      <section className="rounded-2xl border-4 border-[#04134a] bg-[#ffe600] p-6 sm:p-8 text-[#16033a] tele-tv-shadow">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            <div className="hidden sm:flex h-24 w-24 shrink-0 items-center justify-center text-center bg-[#c80018] text-[#ffe600] font-display text-lg leading-tight tele-starburst animate-tele-starburst shadow-md">
              <span>{isEn ? 'TOP SELLER!' : '¡TOP VENTAS!'}</span>
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 bg-[#c80018] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white animate-tele-ribbon">
                <Trophy className="h-3.5 w-3.5" />
                <span>
                  {isEn
                    ? `Round ${phase.roundNumber} of ${roomState.config.rounds} Results`
                    : `Resultados de la Ronda ${phase.roundNumber} de ${roomState.config.rounds}`}
                </span>
              </div>
              <h1 className="font-display text-4xl sm:text-5xl uppercase leading-none text-[#16033a] animate-tele-slam text-balance">
                {isTie
                  ? isEn
                    ? 'TIE AT THE TOP! SHARED VICTORY'
                    : '¡EMPATE EN LA CIMA! VICTORIA COMPARTIDA'
                  : isEn
                    ? `${winners[0]?.designerName ?? 'WINNER'} WINS THE ROUND!`
                    : `¡${winners[0]?.designerName ?? 'GANADOR'} GANA LA RONDA!`}
              </h1>
              <p className="text-base sm:text-lg font-extrabold text-[#04134a]">
                {isTie
                  ? isEn
                    ? `${winners.map((w) => w.designerName).join(' & ')} raised ${formatMoney(phase.topAmount, lang)} each.`
                    : `${winners.map((w) => w.designerName).join(' y ')} recaudaron ${formatMoney(phase.topAmount, lang)} cada uno.`
                  : isEn
                    ? `Their product “${winners[0]?.title}” raised ${formatMoney(phase.topAmount, lang)}.`
                    : `Su producto “${winners[0]?.title}” recaudó ${formatMoney(phase.topAmount, lang)}.`}
              </p>
            </div>
          </div>

          {roomState.me.isAdmin ? (
            <button
              type="button"
              onClick={() => {
                sfx.playPhaseChange();
                onNextRound();
              }}
              className="tele-btn tele-btn-red tele-shine-overlay inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 font-display text-xl tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>
                {isLastRound
                  ? isEn
                    ? 'SEE FINAL WINNER'
                    : 'VER GANADOR FINAL'
                  : isEn
                    ? `START ROUND ${roomState.currentRound + 1}`
                    : `EMPEZAR RONDA ${roomState.currentRound + 1}`}
              </span>
              <ArrowRight className="h-5 w-5" />
            </button>
          ) : (
            <div className="rounded-xl border-[3px] border-[#04134a] bg-white px-4 py-3 text-sm font-extrabold text-[#04134a] shrink-0">
              {isEn
                ? 'Waiting for the host to continue...'
                : 'Esperando al administrador para continuar...'}
            </div>
          )}
        </div>
      </section>

      {/* Ranked Products with Full Secret Reveal */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl uppercase tracking-wide text-[#ffe600] tele-title-shadow-sm">
            {isEn ? 'Rankings & Secret Prompt Reveal' : 'Clasificación y revelación de autores'}
          </h2>

          {phase.results.length > 1 && (
            <button
              type="button"
              disabled={downloadingAll}
              onClick={handleDownloadAll}
              className="tele-btn tele-btn-teal inline-flex h-11 items-center gap-2 rounded-full px-5 text-xs sm:text-sm font-extrabold uppercase tracking-wide cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>
                {downloadingAll
                  ? isEn
                    ? 'Downloading...'
                    : 'Descargando...'
                  : isEn
                    ? `Download round (${phase.results.length})`
                    : `Descargar ronda (${phase.results.length})`}
              </span>
            </button>
          )}
        </div>

        <div className="space-y-6">
          {phase.results.map((res, index) => {
            const isDownloading = downloadingId === res.designerId;
            return (
              <article
                key={res.designerId}
                className={`grid gap-6 rounded-2xl tele-card-panel p-5 sm:p-6 lg:grid-cols-12 tele-tv-shadow ${
                  res.isWinner
                    ? 'border-[6px] border-[#ffe600] ring-4 ring-[#c80018]'
                    : 'border-4 border-[#c9d2e3]'
                }`}
              >
                <div className="lg:col-span-5 flex flex-col gap-3">
                  <PosterCard
                    title={res.title}
                    slogan={res.slogan}
                    description={res.description}
                    imageData={res.imageData}
                    designerName={res.designerName}
                    compact
                  />
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={() => handleDownloadOne(res)}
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

              <div className="lg:col-span-7 flex flex-col justify-between gap-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0a2f8f]/20 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                      <span className="rounded bg-[#04134a] px-2.5 py-0.5 text-[#ffe600]">
                        {isEn ? `Rank #${index + 1}` : `Puesto #${index + 1}`}
                      </span>
                      {res.isWinner && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#c80018] px-2.5 py-0.5 text-white">
                          <Award className="h-3.5 w-3.5" />
                          <span>{isEn ? 'Round winner' : 'Ganador de ronda'}</span>
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-3xl uppercase text-[#04134a]">
                      {res.title}
                    </h3>
                    <p className="text-sm font-bold text-[#334155]">
                      {isEn ? 'Designed by ' : 'Diseñado por '}
                      <strong className="text-[#c80018]">{res.designerName}</strong>
                    </p>
                  </div>

                  <div className="rounded-xl border-[3px] border-[#04134a] bg-[#0d9488] px-4 py-2.5 text-right text-white shadow-sm">
                    <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#ccfbf1]">
                      {isEn ? 'Raised' : 'Recaudado'}
                    </span>
                    <span className="font-display text-3xl tabular-nums">
                      {formatMoney(res.totalRaised, lang)}
                    </span>
                  </div>
                </div>

                {/* Original Problem & Restriction Reveal */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border-2 border-[#0a2f8f]/30 bg-white p-3.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#0a2f8f]">
                      {isEn
                        ? `Problem · By ${res.problemAuthorName}`
                        : `Problema · Por ${res.problemAuthorName}`}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#04134a]">“{res.problemText}”</p>
                  </div>
                  <div className="rounded-xl border-2 border-[#0a2f8f]/30 bg-white p-3.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#c80018]">
                      {isEn
                        ? `Constraint · By ${res.restrictionAuthorName}`
                        : `Restricción · Por ${res.restrictionAuthorName}`}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#04134a]">“{res.restrictionText}”</p>
                  </div>
                </div>

                {/* Investors Breakdown */}
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#0a2f8f] mb-2">
                    {isEn ? 'Investments received' : 'Inversiones recibidas'}
                  </p>
                  {res.investors.length === 0 ? (
                    <p className="text-sm italic font-bold text-[#475569]">
                      {isEn
                        ? 'No investor backed this product.'
                        : 'Ningún inversor apostó por este producto.'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2.5 text-sm">
                      {res.investors.map((inv) => (
                        <div
                          key={inv.investorId}
                          className="inline-flex items-center gap-2 rounded-lg border-2 border-[#04134a] bg-white px-3 py-1.5 shadow-sm"
                        >
                          <span className="font-bold text-[#04134a]">{inv.investorName}</span>
                          <span className="font-mono font-extrabold tabular-nums text-[#0d9488]">
                            {formatMoney(inv.amount, lang)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* General Standings */}
      <section className="rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-6 tele-tv-shadow">
        <div className="flex items-center gap-2 border-b-2 border-[#0a2f8f]/20 pb-3 mb-4">
          <Users className="h-5 w-5 text-[#c80018]" />
          <h2 className="font-display text-2xl uppercase text-[#04134a]">
            {isEn ? 'Overall Leaderboard' : 'Clasificación general acumulada'}
          </h2>
        </div>

        <div className="divide-y divide-[#0a2f8f]/15">
          {sortedStandings.map((p, idx) => (
            <div key={p.id} className="flex items-center justify-between py-3 text-base">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-extrabold text-[#0a2f8f] w-7">#{idx + 1}</span>
                <span className="font-bold text-[#04134a]">
                  {p.name}
                  {p.id === roomState.me.id ? (isEn ? ' (You)' : ' (Tú)') : ''}
                </span>
              </div>
              <span className="font-display text-2xl tabular-nums text-[#0d9488]">
                {formatMoney(p.totalEarnings, lang)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
