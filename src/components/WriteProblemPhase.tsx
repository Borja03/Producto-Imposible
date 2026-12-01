import { CheckCircle2, Lock, Send } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../lib/i18n';
import { sfx } from '../lib/sound';
import type { ClientRoomState } from '../types/game';
import { PlayerProgressStrip } from './PlayerProgressStrip';
import { TimerBanner } from './TimerBanner';

interface WriteProblemPhaseProps {
  roomState: ClientRoomState;
  clockOffsetMs: number;
  error: string | null;
  onDraftChange: (text: string) => void;
  onSubmit: (text: string) => void;
}

const INSPIRATION_EXAMPLES_ES = [
  '¿Cómo conseguir que los cocodrilos se cepillen los dientes?',
  '¿Cómo evitar que los fantasmas paguen el alquiler con retraso?',
  '¿Cómo convencer a los vampiros de usar crema solar?',
  '¿Cómo venderle un paraguas a un pez dorado?',
];

const INSPIRATION_EXAMPLES_EN = [
  'How do you get crocodiles to brush their teeth?',
  'How do you stop ghosts from paying rent late?',
  'How do you convince vampires to wear sunscreen?',
  'How do you sell an umbrella to a goldfish?',
];

export function WriteProblemPhase({
  roomState,
  clockOffsetMs,
  error,
  onDraftChange,
  onSubmit,
}: WriteProblemPhaseProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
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
  const examples = isEn ? INSPIRATION_EXAMPLES_EN : INSPIRATION_EXAMPLES_ES;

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
        phaseTitle={isEn ? 'Phase 1: Invent an absurd problem' : 'Fase 1: Inventa un problema absurdo'}
        instruction={
          isEn
            ? 'Write a single hilarious or bizarre situation that needs a commercial solution. It stays secret: nobody will know who wrote it.'
            : 'Escribe una única situación disparatada o graciosa que necesite una solución comercial. Es secreto: nadie sabrá quién la escribió.'
        }
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={
          isEn
            ? `${readyCount}/${roomState.players.length} submitted`
            : `${readyCount}/${roomState.players.length} enviados`
        }
      />

      <section className="rounded-2xl border-[6px] border-[#ffe600] tele-card-panel p-6 sm:p-8 tele-tv-shadow">
        {submitted ? (
          <div className="space-y-4 text-center py-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[#04134a] bg-[#0d9488] text-white shadow-md">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="font-display text-3xl uppercase text-[#04134a] animate-tele-slam">
              {isEn ? 'Problem secretly submitted!' : '¡Problema enviado en secreto!'}
            </h2>
            <div className="mx-auto max-w-xl rounded-xl border-[3px] border-[#0a2f8f] bg-white p-4 text-lg font-bold text-[#04134a]">
              “{text}”
            </div>
            <p className="text-sm font-bold text-[#0a2f8f] flex items-center justify-center gap-1.5">
              <Lock className="h-4 w-4" />
              <span>
                {isEn
                  ? 'Waiting for the rest of the contestants to submit...'
                  : 'Esperando a que el resto de concursantes envíe su problema...'}
              </span>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="problem-input" className="text-sm font-extrabold uppercase text-[#04134a]">
                  {isEn ? 'Your impossible problem or need' : 'Tu problema o necesidad imposible'}
                </label>
                <span className="rounded bg-[#04134a] px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[#ffe600]">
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
                placeholder={
                  isEn
                    ? 'e.g. How can I make my cats pay for their own food?'
                    : 'Ej. ¿Cómo lograr que los gatos paguen su propia comida?'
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

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-bold text-[#334155]">
                {isEn
                  ? 'Auto-saved as you type in case the timer runs out.'
                  : 'Se guarda automáticamente mientras escribes por si se agota el tiempo.'}
              </p>
              <button
                type="submit"
                className="tele-btn tele-btn-red tele-shine-overlay inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 font-display text-xl tracking-wide uppercase cursor-pointer whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>{isEn ? 'SUBMIT PROBLEM' : 'ENVIAR PROBLEMA'}</span>
              </button>
            </div>

            <div className="border-t-2 border-[#0a2f8f]/15 pt-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#c80018] mb-2">
                {isEn
                  ? '★ Quick TV Shop Inspiration (write your own!)'
                  : '★ Inspiración rápida de teletienda (escribe el tuyo propio)'}
              </p>
              <ul className="grid gap-2 sm:grid-cols-2 text-xs font-bold text-[#04134a]">
                {examples.map((ex) => (
                  <li key={ex} className="rounded-lg border-2 border-[#0a2f8f]/25 bg-white px-3 py-2">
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
