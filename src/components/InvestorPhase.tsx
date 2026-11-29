import { Banknote, CheckCircle2, Lock, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ClientRoomState } from '../types/game';
import { formatMoney } from '../types/game';
import { sfx } from '../lib/sound';
import { PlayerProgressStrip } from './PlayerProgressStrip';
import { PosterCard } from './PosterCard';
import { TimerBanner } from './TimerBanner';

interface InvestorPhaseProps {
  roomState: ClientRoomState;
  clockOffsetMs: number;
  error: string | null;
  onSubmitInvestments: (allocations: Record<string, number>) => void;
}

export function InvestorPhase({
  roomState,
  clockOffsetMs,
  error,
  onSubmitInvestments,
}: InvestorPhaseProps) {
  const phase = roomState.investingPhase;
  const [allocations, setAllocations] = useState<Record<string, number>>(() => {
    return phase?.myAllocations ? { ...phase.myAllocations } : {};
  });

  useEffect(() => {
    if (phase?.confirmed && phase.myAllocations) {
      setAllocations({ ...phase.myAllocations });
    }
  }, [phase?.confirmed, phase?.myAllocations]);

  if (!phase) return null;

  const confirmed = phase.confirmed;
  const budget = phase.initialBudget;
  const myId = roomState.me.id;

  const totalAllocated = useMemo(() => {
    return Object.entries(allocations).reduce((acc, [id, amt]) => {
      if (id === myId) return acc;
      return acc + (Number.isFinite(amt) ? Math.max(0, Math.floor(amt)) : 0);
    }, 0);
  }, [allocations, myId]);

  const remaining = budget - totalAllocated;
  const isExact = remaining === 0;
  const confirmedCount = roomState.players.filter((p) => p.hasSubmitted).length;

  const setProductAmount = (designerId: string, nextRaw: number) => {
    if (confirmed || designerId === myId) return;
    const current = allocations[designerId] ?? 0;
    const maxAllowed = current + remaining;
    const clamped = Math.max(0, Math.min(maxAllowed, Math.floor(nextRaw || 0)));
    setAllocations((prev) => ({
      ...prev,
      [designerId]: clamped,
    }));
  };

  const addDelta = (designerId: string, delta: number) => {
    sfx.playClick();
    const current = allocations[designerId] ?? 0;
    setProductAmount(designerId, current + delta);
  };

  const allocateAllRemaining = (designerId: string) => {
    sfx.playClick();
    const current = allocations[designerId] ?? 0;
    setProductAmount(designerId, current + remaining);
  };

  const resetAll = () => {
    if (confirmed) return;
    sfx.playClick();
    setAllocations({});
  };

  const handleConfirm = (e: FormEvent) => {
    e.preventDefault();
    if (!isExact || confirmed) return;
    sfx.playCash();
    onSubmitInvestments(allocations);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <TimerBanner
        roundLabel={`Ronda ${roomState.currentRound} de ${roomState.config.rounds}`}
        phaseTitle="Fase 6: Mesa de inversores"
        instruction="Reparte todo tu presupuesto entre los productos que quieras (excepto el tuyo). Las inversiones son secretas hasta que todos confirmen."
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={`${confirmedCount}/${roomState.players.length} han invertido`}
      />

      {/* TV Game Show Budget Ledger */}
      <section className="rounded-2xl border-2 border-[#18181B] bg-[#18181B] p-5 sm:p-6 text-white studio-shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-6 sm:gap-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                Presupuesto inicial
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-white sm:text-3xl">
                {formatMoney(budget)}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                Invertido
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums text-[#F59E0B] sm:text-3xl">
                {formatMoney(totalAllocated)}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                Por asignar
              </p>
              <p
                className={`font-mono text-2xl font-bold tabular-nums sm:text-3xl ${
                  isExact ? 'text-[#2DD4BF]' : 'text-[#FB7185]'
                }`}
              >
                {formatMoney(remaining)}
              </p>
            </div>
          </div>

          {!confirmed ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border-2 border-white/30 bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reiniciar</span>
              </button>
              <form onSubmit={handleConfirm}>
                <button
                  type="submit"
                  disabled={!isExact}
                  className="studio-btn inline-flex h-12 items-center gap-2 rounded-xl border-2 border-[#18181B] bg-[#0D9488] px-6 text-base font-extrabold text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Banknote className="h-5 w-5" />
                  <span>Confirmar inversiones</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl border-2 border-[#2DD4BF] bg-[#0D9488]/20 px-4 py-3 text-sm font-bold text-[#99F6E4]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>Inversión confirmada en secreto</span>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border-2 border-[#E11D48] bg-[#FFF1F2] px-4 py-3 text-sm font-semibold text-[#9F1239]"
        >
          {error}
        </div>
      )}

      <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {phase.products.map((product) => {
          const isMine = product.designerId === myId;
          const amount = allocations[product.designerId] ?? 0;

          return (
            <div
              key={product.designerId}
              className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#18181B] bg-white p-4 studio-shadow"
            >
              <PosterCard
                title={product.title}
                slogan={product.slogan}
                description={product.description}
                imageData={product.imageData}
                designerName={product.designerName}
                compact
              />

              {isMine ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#71717A] bg-[#FAF6EC] px-4 py-3.5 text-sm font-bold text-[#52525B]">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>Tu producto (inversión bloqueada)</span>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border-2 border-[#18181B] bg-[#FAF6EC] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`invest-${product.designerId}`}
                      className="text-xs font-extrabold uppercase tracking-wider text-[#18181B]"
                    >
                      Tu inversión
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id={`invest-${product.designerId}`}
                        type="number"
                        min={0}
                        max={amount + remaining}
                        step={10}
                        disabled={confirmed}
                        value={amount}
                        onChange={(e) => setProductAmount(product.designerId, Number(e.target.value))}
                        className="h-10 w-28 rounded-lg border-2 border-[#18181B] bg-white px-2.5 text-right font-mono text-base font-bold tabular-nums text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#0D9488] disabled:opacity-70"
                      />
                      <span className="font-mono text-sm font-bold text-[#18181B]">€</span>
                    </div>
                  </div>

                  {!confirmed && (
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        disabled={remaining < 50}
                        onClick={() => addDelta(product.designerId, 50)}
                        className="h-9 rounded-lg border border-[#18181B] bg-white text-xs font-bold text-[#18181B] hover:bg-[#F59E0B] disabled:opacity-40 cursor-pointer"
                      >
                        +50
                      </button>
                      <button
                        type="button"
                        disabled={remaining < 100}
                        onClick={() => addDelta(product.designerId, 100)}
                        className="h-9 rounded-lg border border-[#18181B] bg-white text-xs font-bold text-[#18181B] hover:bg-[#F59E0B] disabled:opacity-40 cursor-pointer"
                      >
                        +100
                      </button>
                      <button
                        type="button"
                        disabled={remaining <= 0}
                        onClick={() => allocateAllRemaining(product.designerId)}
                        className="h-9 rounded-lg border border-[#18181B] bg-[#0D9488] text-xs font-bold text-white hover:bg-[#0F766E] disabled:opacity-40 cursor-pointer"
                      >
                        Todo
                      </button>
                      <button
                        type="button"
                        disabled={amount === 0}
                        onClick={() => {
                          sfx.playClick();
                          setProductAmount(product.designerId, 0);
                        }}
                        className="h-9 rounded-lg border border-[#18181B] bg-white text-xs font-bold text-[#E11D48] hover:bg-[#FFF1F2] disabled:opacity-40 cursor-pointer"
                      >
                        Cero
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <PlayerProgressStrip players={roomState.players} myId={myId} />
    </main>
  );
}
