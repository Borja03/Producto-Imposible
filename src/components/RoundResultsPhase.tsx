import { ArrowRight, Award, Trophy, Users } from 'lucide-react';
import { useEffect } from 'react';
import type { ClientRoomState } from '../types/game';
import { formatMoney } from '../types/game';
import { sfx } from '../lib/sound';
import { PosterCard } from './PosterCard';

interface RoundResultsPhaseProps {
  roomState: ClientRoomState;
  onNextRound: () => void;
}

export function RoundResultsPhase({ roomState, onNextRound }: RoundResultsPhaseProps) {
  const phase = roomState.roundResultsPhase;
  useEffect(() => {
    sfx.playFanfare();
  }, [phase?.roundNumber]);

  if (!phase) return null;

  const winners = phase.results.filter((r) => r.isWinner);
  const isTie = winners.length > 1;
  const isLastRound = roomState.currentRound >= roomState.config.rounds;
  const sortedStandings = [...roomState.players].sort((a, b) => b.totalEarnings - a.totalEarnings);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-8">
      {/* Winner Reveal Banner */}
      <section className="rounded-2xl border-2 border-[#18181B] bg-[#F59E0B] p-6 sm:p-8 studio-shadow">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#18181B]">
              <Trophy className="h-4 w-4" />
              <span>
                Resultados de la Ronda {phase.roundNumber} de {roomState.config.rounds}
              </span>
            </div>
            <h1 className="font-display text-3xl font-extrabold text-[#18181B] sm:text-4xl text-balance">
              {isTie
                ? `¡Empate en la cima! Victoria compartida`
                : `¡${winners[0]?.designerName ?? 'Ganador'} gana la ronda!`}
            </h1>
            <p className="text-base font-bold text-[#18181B]">
              {isTie
                ? `${winners.map((w) => w.designerName).join(' y ')} recaudaron ${formatMoney(phase.topAmount)} cada uno.`
                : `Su producto “${winners[0]?.title}” recaudó ${formatMoney(phase.topAmount)}.`}
            </p>
          </div>

          {roomState.me.isAdmin ? (
            <button
              type="button"
              onClick={() => {
                sfx.playPhaseChange();
                onNextRound();
              }}
              className="studio-btn inline-flex h-13 items-center justify-center gap-2 rounded-xl border-2 border-[#18181B] bg-[#E11D48] px-6 text-base font-extrabold text-white studio-shadow-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{isLastRound ? 'Ver ganador final' : `Empezar ronda ${roomState.currentRound + 1}`}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          ) : (
            <div className="rounded-xl border-2 border-[#18181B] bg-white px-4 py-3 text-sm font-bold text-[#18181B] shrink-0">
              Esperando al administrador para continuar...
            </div>
          )}
        </div>
      </section>

      {/* Ranked Products with Full Secret Reveal */}
      <section className="space-y-5">
        <h2 className="font-display text-2xl font-extrabold text-[#18181B]">
          Clasificación y revelación de autores
        </h2>

        <div className="space-y-6">
          {phase.results.map((res, index) => (
            <article
              key={res.designerId}
              className={`grid gap-6 rounded-2xl border-2 border-[#18181B] bg-white p-5 sm:p-6 lg:grid-cols-12 studio-shadow ${
                res.isWinner ? 'ring-4 ring-[#F59E0B]' : ''
              }`}
            >
              <div className="lg:col-span-5">
                <PosterCard
                  title={res.title}
                  slogan={res.slogan}
                  description={res.description}
                  imageData={res.imageData}
                  designerName={res.designerName}
                  compact
                />
              </div>

              <div className="lg:col-span-7 flex flex-col justify-between gap-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#52525B]">
                      <span>Puesto #{index + 1}</span>
                      {res.isWinner && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E11D48] flex items-center gap-1">
                            <Award className="h-3.5 w-3.5" />
                            Ganador de ronda
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-extrabold text-[#18181B]">
                      {res.title}
                    </h3>
                    <p className="text-sm font-semibold text-[#52525B]">
                      Diseñado por <strong className="text-[#18181B]">{res.designerName}</strong>
                    </p>
                  </div>

                  <div className="rounded-xl border-2 border-[#18181B] bg-[#0D9488] px-4 py-2.5 text-right text-white">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#CCFBF1]">
                      Recaudado
                    </span>
                    <span className="font-mono text-2xl font-bold tabular-nums">
                      {formatMoney(res.totalRaised)}
                    </span>
                  </div>
                </div>

                {/* Original Problem & Restriction Reveal */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAF6EC] p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
                      Problema original · Escrito por {res.problemAuthorName}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#18181B]">“{res.problemText}”</p>
                  </div>
                  <div className="rounded-xl border border-[#E4E4E7] bg-[#FAF6EC] p-3.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
                      Restricción · Escrita por {res.restrictionAuthorName}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#18181B]">“{res.restrictionText}”</p>
                  </div>
                </div>

                {/* Investors Breakdown */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#52525B] mb-2">
                    Inversiones recibidas
                  </p>
                  {res.investors.length === 0 ? (
                    <p className="text-sm italic text-[#71717A]">
                      Ningún inversor apostó por este producto.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-3 text-sm">
                      {res.investors.map((inv) => (
                        <div
                          key={inv.investorId}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#18181B] bg-[#FAF6EC] px-3 py-1.5"
                        >
                          <span className="font-bold text-[#18181B]">{inv.investorName}</span>
                          <span className="font-mono font-bold tabular-nums text-[#0D9488]">
                            {formatMoney(inv.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* General Standings */}
      <section className="rounded-2xl border-2 border-[#18181B] bg-white p-6 studio-shadow">
        <div className="flex items-center gap-2 border-b border-[#E4E4E7] pb-3 mb-4">
          <Users className="h-5 w-5 text-[#0D9488]" />
          <h2 className="font-display text-xl font-extrabold text-[#18181B]">
            Clasificación general acumulada
          </h2>
        </div>

        <div className="divide-y divide-[#E4E4E7]">
          {sortedStandings.map((p, idx) => (
            <div key={p.id} className="flex items-center justify-between py-3 text-base">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-bold text-[#52525B] w-6">#{idx + 1}</span>
                <span className="font-bold text-[#18181B]">
                  {p.name}
                  {p.id === roomState.me.id ? ' (Tú)' : ''}
                </span>
              </div>
              <span className="font-mono text-lg font-bold tabular-nums text-[#18181B]">
                {formatMoney(p.totalEarnings)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
