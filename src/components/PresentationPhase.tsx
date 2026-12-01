import { ArrowRight, Mic } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { sfx } from '../lib/sound';
import type { ClientRoomState } from '../types/game';
import { PosterCard } from './PosterCard';
import { TimerBanner } from './TimerBanner';

interface PresentationPhaseProps {
  roomState: ClientRoomState;
  clockOffsetMs: number;
  error: string | null;
  onNextPresentation: () => void;
}

export function PresentationPhase({
  roomState,
  clockOffsetMs,
  error,
  onNextPresentation,
}: PresentationPhaseProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const pres = roomState.presentationPhase;
  const currentIndex = pres?.currentIndex ?? -1;
  const shownIntroKeyRef = useRef<string>('');

  const [introSecondsLeft, setIntroSecondsLeft] = useState<number>(() => {
    const turnKey = `${currentIndex}-${roomState.phaseStartedAt}`;
    shownIntroKeyRef.current = turnKey;
    const elapsedMs = Date.now() + clockOffsetMs - roomState.phaseStartedAt;
    return elapsedMs < 4500 ? 3 : 0;
  });

  useEffect(() => {
    if (currentIndex < 0) return;
    const turnKey = `${currentIndex}-${roomState.phaseStartedAt}`;
    if (shownIntroKeyRef.current === turnKey) return;
    shownIntroKeyRef.current = turnKey;
    const elapsedMs = Date.now() + clockOffsetMs - roomState.phaseStartedAt;
    setIntroSecondsLeft(elapsedMs < 4500 ? 3 : 0);
  }, [currentIndex, roomState.phaseStartedAt, clockOffsetMs]);

  useEffect(() => {
    if (introSecondsLeft <= 0) return;
    sfx.playTick();
    const timer = window.setTimeout(() => {
      setIntroSecondsLeft((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          sfx.playPhaseChange();
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [introSecondsLeft]);

  if (!pres) return null;

  const currentPoster = pres.presentedPosters[pres.currentIndex];
  const previousPosters = pres.presentedPosters.slice(0, pres.currentIndex);
  const isPresenter = pres.currentPresenterId === roomState.me.id;
  const canAdvance = roomState.me.isAdmin || isPresenter;
  const isLast = pres.currentIndex + 1 >= pres.totalCount;

  // 3-second Presenter Spotlight Countdown BEFORE showing the poster and starting the presentation
  if (introSecondsLeft > 0) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 flex flex-col items-center justify-center min-h-[70vh]">
        <section className="w-full rounded-3xl border-[6px] border-[#ffe600] bg-[#16033a]/95 p-6 sm:p-10 text-center tele-tv-shadow space-y-6 animate-tele-slam">
          <div className="inline-flex items-center gap-2 bg-[#c80018] px-4 py-1.5 text-sm sm:text-base font-extrabold uppercase tracking-wider text-white animate-tele-ribbon">
            <Mic className="h-4 w-4" />
            <span>
              {isEn
                ? `TURN ${pres.currentIndex + 1} OF ${pres.totalCount} · TO THE STAGE!`
                : `TURNO ${pres.currentIndex + 1} DE ${pres.totalCount} · ¡AL ESCENARIO!`}
            </span>
          </div>

          <div className="space-y-3">
            <p className="text-sm sm:text-base font-extrabold uppercase tracking-widest text-[#dfe6f5]">
              {isEn ? 'Up next pitching their invention:' : 'A continuación presenta su invento:'}
            </p>
            <h1 className="font-display text-5xl sm:text-7xl uppercase tracking-wide text-[#ffe600] tele-title-shadow animate-tele-hero">
              {pres.currentPresenterName}
            </h1>
            {isPresenter && (
              <span className="inline-block rounded-full bg-[#c80018] border-2 border-[#ffe600] px-4 py-1 text-sm font-extrabold uppercase tracking-wider text-white">
                {isEn ? 'GET READY, IT’S YOUR TURN!' : '¡PREPÁRATE, ES TU TURNO!'}
              </span>
            )}
          </div>

          <div className="pt-2 flex flex-col items-center gap-2">
            <p className="text-xs sm:text-sm font-extrabold uppercase tracking-widest text-[#ffe600]">
              {isEn ? 'Their poster goes live in...' : 'Su cartel sale en directo en...'}
            </p>
            <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-[#ffe600] bg-[#04134a] font-display text-6xl text-[#ffe600] tele-title-shadow-sm animate-tele-urgent">
              {introSecondsLeft}
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <TimerBanner
        roundLabel={
          isEn
            ? `Round ${roomState.currentRound} of ${roomState.config.rounds}`
            : `Ronda ${roomState.currentRound} de ${roomState.config.rounds}`
        }
        phaseTitle={isEn ? 'Phase 5: Live TV Pitch' : 'Fase 5: Defensa en directo'}
        instruction={
          isEn
            ? 'Each inventor pitches their product to the investors. Listen closely before opening your checkbook.'
            : 'Cada inventor defiende su producto ante los inversores. Escucha bien los argumentos antes de abrir la chequera.'
        }
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={
          isEn
            ? `Product ${pres.currentIndex + 1} of ${pres.totalCount}`
            : `Producto ${pres.currentIndex + 1} de ${pres.totalCount}`
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border-2 border-[#ffe600] bg-[#c80018] px-4 py-3 text-sm font-bold text-white"
        >
          {error}
        </div>
      )}

      {/* Live Infomercial Stage */}
      <section className="rounded-2xl border-4 border-[#ffe600] bg-[#16033a]/85 p-5 sm:p-8 text-white tele-tv-shadow">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left: Featured Product TV Screen */}
          <div className="lg:col-span-7">
            {currentPoster && (
              <PosterCard
                key={currentPoster.designerId}
                title={currentPoster.title}
                slogan={currentPoster.slogan}
                description={currentPoster.description}
                imageData={currentPoster.imageData}
                designerName={currentPoster.designerName}
                highlight
              />
            )}
          </div>

          {/* Right: Live Infomercial Callouts & Controls */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="bg-[#c80018] px-5 py-3 text-center font-display text-2xl sm:text-3xl uppercase tracking-wide text-white shadow-lg animate-tele-ribbon">
              {isEn ? 'BUT WAIT, THERE’S MORE!' : '¡PERO ESPERA, AÚN HAY MÁS!'}
            </div>

            <div className="rounded-2xl border-4 border-[#ffe600] bg-[#04134a] p-5 text-center space-y-2 shadow-lg">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#ffe600]">
                <Mic className="h-4 w-4 text-[#c80018]" />
                <span>{isEn ? 'ON STAGE RIGHT NOW' : 'EN EL ESCENARIO AHORA MISMO'}</span>
              </div>
              <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-wide text-[#ffe600] tele-title-shadow-sm animate-tele-slam">
                {pres.currentPresenterName}
              </h2>
              {isPresenter && (
                <span className="inline-block rounded-full bg-[#c80018] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                  {isEn ? 'YOU ARE LIVE ON AIR!' : '¡ES TU TURNO EN DIRECTO!'}
                </span>
              )}
              <p className="pt-1 text-sm font-bold text-[#dfe6f5]">
                {isEn
                  ? 'Pitch this invention like your life depends on it. Investing comes next!'
                  : 'Defiende este invento como si tu vida dependiera de ello. ¡Luego toca invertir!'}
              </p>
            </div>

            {canAdvance && (
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  onNextPresentation();
                }}
                className="tele-btn tele-btn-gold tele-shine-overlay inline-flex h-16 w-full items-center justify-center gap-2 rounded-full px-6 font-display text-2xl tracking-wide uppercase cursor-pointer whitespace-nowrap"
              >
                <span>
                  {isLast
                    ? isEn
                      ? 'FINISH & GO INVEST'
                      : 'TERMINAR E IR A INVERTIR'
                    : isEn
                      ? 'NEXT PRODUCT'
                      : 'SIGUIENTE PRODUCTO'}
                </span>
                <ArrowRight className="h-6 w-6 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </section>

      {previousPosters.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b-2 border-[#ffe600]/40 pb-2">
            <h3 className="font-display text-2xl uppercase tracking-wide text-[#ffe600] tele-title-shadow-sm">
              {isEn ? 'Products already pitched this round' : 'Productos ya presentados en esta ronda'}
            </h3>
            <span className="rounded-full bg-[#04134a] border border-[#ffe600] px-3 py-1 font-mono text-xs font-bold text-[#ffe600]">
              {isEn ? `${previousPosters.length} seen` : `${previousPosters.length} vistos`}
            </span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {previousPosters.map((poster) => (
              <PosterCard
                key={poster.designerId}
                title={poster.title}
                slogan={poster.slogan}
                description={poster.description}
                imageData={poster.imageData}
                designerName={poster.designerName}
                compact
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
