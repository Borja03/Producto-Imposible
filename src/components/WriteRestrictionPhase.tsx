import { CheckCircle2, Lock, ShieldAlert, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../lib/i18n';
import { sfx } from '../lib/sound';
import type { ClientRoomState } from '../types/game';
import { PlayerProgressStrip } from './PlayerProgressStrip';
import { TimerBanner } from './TimerBanner';

interface WriteRestrictionPhaseProps {
  roomState: ClientRoomState;
  clockOffsetMs: number;
  error: string | null;
  onDraftChange: (text: string) => void;
  onSubmit: (text: string) => void;
}

export function WriteRestrictionPhase({
  roomState,
  clockOffsetMs,
  error,
  onDraftChange,
  onSubmit,
}: WriteRestrictionPhaseProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const phaseData = roomState.restrictionPhase;
  const maxLen = roomState.config.maxTextLength;
  const [text, setText] = useState(phaseData?.myText || phaseData?.myDraft || '');

  useEffect(() => {
    if (phaseData?.submitted && phaseData.myText) {
      setText(phaseData.myText);
    }
  }, [phaseData?.submitted, phaseData?.myText]);

  useEffect(() => {
    if (phaseData?.submitted) return;
    const t = setTimeout(() => {
      onDraftChange(text);
    }, 350);
    return () => clearTimeout(t);
  }, [text, phaseData?.submitted, onDraftChange]);

  const submitted = Boolean(phaseData?.submitted);
  const readyCount = roomState.players.filter((p) => p.hasSubmitted).length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sfx.playClick();
    onSubmit(text);
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <TimerBanner
        roundLabel={
          isEn
            ? `Round ${roomState.currentRound} of ${roomState.config.rounds}`
            : `Ronda ${roomState.currentRound} de ${roomState.config.rounds}`
        }
        phaseTitle={isEn ? 'Phase 2: Add a constraint' : 'Fase 2: Añade una restricción'}
        instruction={
          isEn
            ? 'You received an anonymous problem. Write ONE mandatory twist or limitation the inventor must follow. It cannot be edited once sent.'
            : 'Has recibido un problema anónimo. Escribe UNA única traba o condición obligatoria que deberá cumplir quien diseñe el invento. No podrás editarla después de enviarla.'
        }
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={
          isEn
            ? `${readyCount}/${roomState.players.length} submitted`
            : `${readyCount}/${roomState.players.length} enviados`
        }
      />

      <section className="rounded-2xl border-4 border-[#04134a] bg-[#ffe600] p-6 text-[#04134a] tele-tv-shadow">
        <div className="inline-block bg-[#c80018] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white animate-tele-ribbon mb-2">
          {isEn ? 'ASSIGNED ANONYMOUS PROBLEM' : 'PROBLEMA ANÓNIMO ASIGNADO'}
        </div>
        <p className="font-display text-2xl sm:text-4xl uppercase leading-tight text-[#16033a] animate-tele-slam">
          “{phaseData?.assignedProblemText}”
        </p>
      </section>

      <section className="rounded-2xl border-[6px] border-[#c9d2e3] tele-card-panel p-6 sm:p-8 tele-tv-shadow">
        {submitted ? (
          <div className="space-y-4 text-center py-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[#04134a] bg-[#0d9488] text-white shadow-md">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="font-display text-3xl uppercase text-[#04134a] animate-tele-slam">
              {isEn ? 'Constraint locked & sent!' : '¡Restricción bloqueada y enviada!'}
            </h2>
            <div className="mx-auto max-w-xl rounded-xl border-[3px] border-[#0a2f8f] bg-white p-4 text-lg font-bold text-[#04134a]">
              “{text}”
            </div>
            <p className="text-sm font-bold text-[#0a2f8f] flex items-center justify-center gap-1.5">
              <Lock className="h-4 w-4" />
              <span>
                {isEn
                  ? 'Waiting for the others to submit their constraint so inventions can be drawn...'
                  : 'Esperando a que los demás envíen su restricción para sortear los inventos...'}
              </span>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="restriction-input" className="text-sm font-extrabold uppercase text-[#04134a]">
                  {isEn
                    ? 'Your mandatory constraint for this problem'
                    : 'Tu restricción obligatoria para este problema'}
                </label>
                <span className="rounded bg-[#04134a] px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[#ffe600]">
                  {text.length} / {maxLen}
                </span>
              </div>
              <textarea
                id="restriction-input"
                rows={3}
                maxLength={maxLen}
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  isEn
                    ? 'e.g. Cannot use electricity / Must fit in a pocket / Must be completely invisible...'
                    : 'Ej. No puede usar electricidad / Tiene que caber en un bolsillo / Debe ser completamente invisible...'
                }
                className="w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white p-4 text-lg font-bold text-[#04134a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border-2 border-[#c80018] bg-[#fff1f2] px-4 py-3 text-sm font-bold text-[#9f1239]"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0a2f8f]">
                <ShieldAlert className="h-4 w-4 text-[#c80018] shrink-0" />
                <span>
                  {isEn
                    ? 'Once submitted, it cannot be changed.'
                    : 'Una vez enviada no se puede modificar.'}
                </span>
              </p>
              <button
                type="submit"
                className="tele-btn tele-btn-red tele-shine-overlay inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 font-display text-xl tracking-wide uppercase cursor-pointer whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>{isEn ? 'SUBMIT CONSTRAINT' : 'ENVIAR RESTRICCIÓN'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      <PlayerProgressStrip players={roomState.players} myId={roomState.me.id} />
    </main>
  );
}
