import { Banknote, CheckCircle2, Lock, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useI18n } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { formatMoney, type ClientRoomState } from '../types/game';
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
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const phase = roomState.investingPhase;
  const [allocations, setAllocations] = useState<Record<string, number>>(() => {
    return phase?.myAllocations ? { ...phase.myAllocations } : {};
  });

  useEffect(() => {
    if (phase?.confirmed && phase.myAllocations) {
      setAllocations({ ...phase.myAllocations });
    }
  }, [phase?.confirmed, phase?.myAllocations]);

  const myId = roomState.me.id;
  const totalAllocated = useMemo(() => {
    return Object.entries(allocations).reduce((acc, [id, amt]) => {
      if (id === myId) return acc;
      return acc + (Number.isFinite(amt) ? Math.max(0, Math.floor(amt)) : 0);
    }, 0);
  }, [allocations, myId]);

  if (!phase) return null;

  const confirmed = phase.confirmed;
  const budget = phase.initialBudget;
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
        roundLabel={
          isEn
            ? `Round ${roomState.currentRound} of ${roomState.config.rounds}`
            : `Ronda ${roomState.currentRound} de ${roomState.config.rounds}`
        }
        phaseTitle={isEn ? 'Phase 6: Investor Desk' : 'Fase 6: Mesa de inversores'}
        instruction={
          isEn
            ? 'Invest your entire budget across any rival products you like (never your own). Investments stay secret until everyone locks in.'
            : 'Reparte todo tu presupuesto entre los productos que quieras (excepto el tuyo). Las inversiones son secretas hasta que todos confirmen.'
        }
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={
          isEn
            ? `${confirmedCount}/${roomState.players.length} invested`
            : `${confirmedCount}/${roomState.players.length} han invertido`
        }
      />

      {/* TV Game Show Budget Ledger */}
      <section className="rounded-2xl border-4 border-[#ffe600] bg-[#16033a]/95 p-5 sm:p-6 text-white tele-tv-shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-6 sm:gap-10">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#c9d2e3]">
                {isEn ? 'Starting budget' : 'Presupuesto inicial'}
              </p>
              <p className="font-display text-3xl sm:text-4xl tabular-nums text-white">
                {formatMoney(budget, lang)}
              </p>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#c9d2e3]">
                {isEn ? 'Invested' : 'Invertido'}
              </p>
              <p className="font-display text-3xl sm:text-4xl tabular-nums text-[#ffe600]">
                {formatMoney(totalAllocated, lang)}
              </p>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#c9d2e3]">
                {isEn ? 'Remaining' : 'Por asignar'}
              </p>
              <p
                className={`font-display text-3xl sm:text-4xl tabular-nums ${
                  isExact ? 'text-[#2dd4bf]' : 'text-[#ff5268]'
                }`}
              >
                {formatMoney(remaining, lang)}
              </p>
            </div>
          </div>

          {!confirmed ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="tele-btn tele-btn-chrome inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{isEn ? 'Reset' : 'Reiniciar'}</span>
              </button>
              <form onSubmit={handleConfirm}>
                <button
                  type="submit"
                  disabled={!isExact}
                  className="tele-btn tele-btn-gold tele-shine-overlay inline-flex h-13 items-center gap-2 rounded-full px-7 font-display text-xl tracking-wide uppercase disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Banknote className="h-5 w-5" />
                  <span>{isEn ? 'LOCK INVESTMENTS' : 'CONFIRMAR INVERSIONES'}</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#2dd4bf] bg-[#0d9488]/30 px-5 py-2.5 text-sm font-extrabold text-[#99f6e4]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>
                {isEn ? 'Order secretly confirmed!' : '¡Pedido confirmado en secreto!'}
              </span>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border-2 border-[#ffe600] bg-[#c80018] px-4 py-3 text-sm font-bold text-white"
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
              className="flex flex-col justify-between gap-4 rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-4 tele-tv-shadow-sm"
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
                <div className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#0a2f8f]/50 bg-white/80 px-4 py-3.5 text-sm font-extrabold text-[#0a2f8f]">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    {isEn ? 'Your product (investment locked)' : 'Tu producto (inversión bloqueada)'}
                  </span>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border-[3px] border-[#04134a] bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`invest-${product.designerId}`}
                      className="text-xs font-extrabold uppercase tracking-wider text-[#04134a]"
                    >
                      {isEn ? 'Your bid' : 'Tu inversión'}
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
                        className="h-10 w-28 rounded-lg border-2 border-[#0a2f8f] bg-[#f8fafc] px-2.5 text-right font-mono text-base font-extrabold tabular-nums text-[#04134a] focus:outline-none focus:ring-2 focus:ring-[#c80018] disabled:opacity-70"
                      />
                      <span className="font-mono text-sm font-extrabold text-[#04134a]">€</span>
                    </div>
                  </div>

                  {!confirmed && (
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        disabled={remaining < 50}
                        onClick={() => addDelta(product.designerId, 50)}
                        className="h-9 rounded-lg border-2 border-[#04134a] bg-[#dfe6f5] text-xs font-extrabold text-[#04134a] hover:bg-[#ffe600] disabled:opacity-40 cursor-pointer"
                      >
                        +50
                      </button>
                      <button
                        type="button"
                        disabled={remaining < 100}
                        onClick={() => addDelta(product.designerId, 100)}
                        className="h-9 rounded-lg border-2 border-[#04134a] bg-[#dfe6f5] text-xs font-extrabold text-[#04134a] hover:bg-[#ffe600] disabled:opacity-40 cursor-pointer"
                      >
                        +100
                      </button>
                      <button
                        type="button"
                        disabled={remaining <= 0}
                        onClick={() => allocateAllRemaining(product.designerId)}
                        className="h-9 rounded-lg border-2 border-[#04134a] bg-[#0d9488] text-xs font-extrabold text-white hover:bg-[#0f766e] disabled:opacity-40 cursor-pointer"
                      >
                        {isEn ? 'All' : 'Todo'}
                      </button>
                      <button
                        type="button"
                        disabled={amount === 0}
                        onClick={() => {
                          sfx.playClick();
                          setProductAmount(product.designerId, 0);
                        }}
                        className="h-9 rounded-lg border-2 border-[#04134a] bg-white text-xs font-extrabold text-[#c80018] hover:bg-[#fff1f2] disabled:opacity-40 cursor-pointer"
                      >
                        {isEn ? 'Zero' : 'Cero'}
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
