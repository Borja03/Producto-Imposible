import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { sfx } from '../lib/sound';

interface TimerBannerProps {
  roundLabel: string;
  phaseTitle: string;
  instruction: string;
  phaseEndsAt: number | null;
  clockOffsetMs: number;
  progressText?: string;
}

export function TimerBanner({
  roundLabel,
  phaseTitle,
  instruction,
  phaseEndsAt,
  clockOffsetMs,
  progressText,
}: TimerBannerProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (!phaseEndsAt) return 0;
    return Math.max(0, Math.ceil((phaseEndsAt - (Date.now() + clockOffsetMs)) / 1000));
  });

  useEffect(() => {
    if (!phaseEndsAt) {
      setSecondsLeft(0);
      return;
    }

    const update = () => {
      const serverNowApprox = Date.now() + clockOffsetMs;
      const next = Math.max(0, Math.ceil((phaseEndsAt - serverNowApprox) / 1000));
      setSecondsLeft((prev) => {
        if (next !== prev && next > 0 && next <= 5) {
          sfx.playTick();
        }
        return next;
      });
    };

    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [phaseEndsAt, clockOffsetMs]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isUrgent = phaseEndsAt !== null && secondsLeft <= 10;

  return (
    <section className="rounded-2xl border-4 border-[#ffe600] bg-[#16033a]/95 p-4 sm:p-6 text-white tele-tv-shadow animate-tele-wipe">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5 rounded bg-[#c80018] px-2.5 py-0.5 text-white">
              <span className="h-2 w-2 rounded-full bg-white animate-tele-live-dot" />
              <span>{isEn ? 'LIVE' : 'EN DIRECTO'}</span>
            </span>
            <span className="rounded bg-[#ffe600] px-2.5 py-0.5 font-mono font-extrabold text-[#04134a]">
              {roundLabel}
            </span>
            {progressText && (
              <span className="rounded border border-white/25 bg-white/10 px-2.5 py-0.5 font-mono tabular-nums text-[#ffe600]">
                {progressText}
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl tracking-wide uppercase text-[#ffe600] tele-title-shadow-sm text-balance animate-tele-slam">
            {phaseTitle}
          </h1>
          <p className="text-sm sm:text-base text-[#dfe6f5] max-w-2xl leading-snug">{instruction}</p>
        </div>

        {phaseEndsAt !== null && (
          <div
            className={`flex flex-col items-center justify-center self-start rounded-xl border-4 px-5 py-2.5 sm:self-center shrink-0 ${
              isUrgent
                ? 'border-white bg-[#c80018] text-white animate-tele-urgent'
                : 'border-[#ffe600] bg-[#04134a] text-[#ffe600]'
            }`}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1 opacity-90">
              <Clock className="h-3 w-3" />
              <span>{isEn ? 'Offer ends in' : 'La oferta termina en'}</span>
            </span>
            <span className="font-display text-4xl sm:text-5xl tabular-nums leading-none mt-0.5">
              {formattedTime}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
