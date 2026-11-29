import { Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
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
    <section className="rounded-xl border-2 border-[#18181B] bg-white p-4 sm:p-5 studio-shadow">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#52525B]">
            <span className="font-mono uppercase tracking-wider text-[#E11D48]">{roundLabel}</span>
            {progressText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#0D9488]">{progressText}</span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#18181B] sm:text-3xl text-balance">
            {phaseTitle}
          </h1>
          <p className="text-sm text-[#3F3F46] sm:text-base max-w-2xl">{instruction}</p>
        </div>

        {phaseEndsAt !== null && (
          <div
            className={`flex items-center gap-2.5 self-start rounded-lg border-2 border-[#18181B] px-4 py-2.5 sm:self-center shrink-0 ${
              isUrgent ? 'bg-[#E11D48] text-white' : 'bg-[#F59E0B] text-[#18181B]'
            }`}
          >
            <Clock className="h-5 w-5 shrink-0" />
            <span className="font-mono text-2xl font-bold tabular-nums leading-none">
              {formattedTime}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
