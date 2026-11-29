import { CheckCircle2, Lock, ShieldAlert, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { ClientRoomState } from '../types/game';
import { sfx } from '../lib/sound';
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
        roundLabel={`Ronda ${roomState.currentRound} de ${roomState.config.rounds}`}
        phaseTitle="Fase 2: Añade una restricción"
        instruction="Has recibido un problema anónimo. Escribe UNA única traba o condición obligatoria que deberá cumplir quien diseñe el invento. No podrás editarla después de enviarla."
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={`${readyCount}/${roomState.players.length} enviados`}
      />

      <section className="rounded-2xl border-2 border-[#18181B] bg-[#F59E0B] p-6 studio-shadow">
        <p className="text-xs font-bold uppercase tracking-wider text-[#18181B]">
          Problema anónimo asignado
        </p>
        <p className="mt-2 font-display text-2xl font-extrabold text-[#18181B] sm:text-3xl leading-snug">
          “{phaseData?.assignedProblemText}”
        </p>
      </section>

      <section className="rounded-2xl border-2 border-[#18181B] bg-white p-6 sm:p-8 studio-shadow">
        {submitted ? (
          <div className="space-y-4 text-center py-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#18181B] bg-[#0D9488] text-white">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#18181B]">
              Restricción bloqueada y enviada
            </h2>
            <div className="mx-auto max-w-xl rounded-xl border-2 border-[#18181B] bg-[#FAF6EC] p-4 text-base font-semibold text-[#18181B]">
              “{text}”
            </div>
            <p className="text-sm text-[#52525B] flex items-center justify-center gap-1.5">
              <Lock className="h-4 w-4" />
              <span>Esperando a que los demás envíen su restricción para sortear los inventos...</span>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="restriction-input" className="text-sm font-bold text-[#18181B]">
                  Tu restricción obligatoria para este problema
                </label>
                <span className="font-mono text-xs font-bold tabular-nums text-[#52525B]">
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
                placeholder="Ej. No puede usar electricidad / Tiene que caber en un bolsillo / Debe ser completamente invisible..."
                className="w-full rounded-xl border-2 border-[#18181B] bg-[#FAF6EC] p-4 text-lg font-semibold text-[#18181B] placeholder:text-[#71717A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border-2 border-[#E11D48] bg-[#FFF1F2] px-4 py-3 text-sm font-semibold text-[#9F1239]"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#52525B]">
                <ShieldAlert className="h-4 w-4 text-[#E11D48] shrink-0" />
                <span>Una vez enviada no se puede modificar.</span>
              </p>
              <button
                type="submit"
                className="studio-btn inline-flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#18181B] bg-[#E11D48] px-6 text-base font-extrabold text-white studio-shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>Enviar restricción</span>
              </button>
            </div>
          </form>
        )}
      </section>

      <PlayerProgressStrip players={roomState.players} myId={roomState.me.id} />
    </main>
  );
}
