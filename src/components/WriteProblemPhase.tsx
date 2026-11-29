import { CheckCircle2, Lock, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { ClientRoomState } from '../types/game';
import { sfx } from '../lib/sound';
import { PlayerProgressStrip } from './PlayerProgressStrip';
import { TimerBanner } from './TimerBanner';

interface WriteProblemPhaseProps {
  roomState: ClientRoomState;
  clockOffsetMs: number;
  error: string | null;
  onDraftChange: (text: string) => void;
  onSubmit: (text: string) => void;
}

const INSPIRATION_EXAMPLES = [
  '¿Cómo conseguir que los cocodrilos se cepillen los dientes?',
  '¿Cómo evitar que los fantasmas paguen el alquiler con retraso?',
  '¿Cómo convencer a los vampiros de usar crema solar?',
  '¿Cómo venderle un paraguas a un pez dorado?',
];

export function WriteProblemPhase({
  roomState,
  clockOffsetMs,
  error,
  onDraftChange,
  onSubmit,
}: WriteProblemPhaseProps) {
  const phaseData = roomState.problemPhase;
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
        phaseTitle="Fase 1: Inventa un problema absurdo"
        instruction="Escribe una única situación disparatada o graciosa que necesite una solución comercial. Es secreto: nadie sabrá quién la escribió."
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={`${readyCount}/${roomState.players.length} enviados`}
      />

      <section className="rounded-2xl border-2 border-[#18181B] bg-white p-6 sm:p-8 studio-shadow">
        {submitted ? (
          <div className="space-y-4 text-center py-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#18181B] bg-[#0D9488] text-white">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#18181B]">
              Problema enviado en secreto
            </h2>
            <div className="mx-auto max-w-xl rounded-xl border-2 border-[#18181B] bg-[#FAF6EC] p-4 text-base font-semibold text-[#18181B]">
              “{text}”
            </div>
            <p className="text-sm text-[#52525B] flex items-center justify-center gap-1.5">
              <Lock className="h-4 w-4" />
              <span>Esperando a que el resto de concursantes envíe su problema...</span>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="problem-input" className="text-sm font-bold text-[#18181B]">
                  Tu problema o necesidad imposible
                </label>
                <span className="font-mono text-xs font-bold tabular-nums text-[#52525B]">
                  {text.length} / {maxLen}
                </span>
              </div>
              <textarea
                id="problem-input"
                rows={3}
                maxLength={maxLen}
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Ej. ¿Cómo lograr que los gatos paguen su propia comida?"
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

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#52525B]">
                Se guarda automáticamente mientras escribes por si se agota el tiempo.
              </p>
              <button
                type="submit"
                className="studio-btn inline-flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#18181B] bg-[#E11D48] px-6 text-base font-extrabold text-white studio-shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>Enviar problema</span>
              </button>
            </div>

            <div className="border-t border-[#E4E4E7] pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#52525B] mb-2">
                Inspiración rápida (escribe el tuyo propio)
              </p>
              <ul className="grid gap-2 sm:grid-cols-2 text-xs text-[#3F3F46]">
                {INSPIRATION_EXAMPLES.map((ex) => (
                  <li key={ex} className="rounded-lg border border-[#E4E4E7] bg-[#FAF6EC] px-3 py-2">
                    {ex}
                  </li>
                ))}
              </ul>
            </div>
          </form>
        )}
      </section>

      <PlayerProgressStrip players={roomState.players} myId={roomState.me.id} />
    </main>
  );
}
