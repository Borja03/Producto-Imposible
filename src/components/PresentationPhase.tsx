import { ArrowRight, Mic } from 'lucide-react';
import type { ClientRoomState } from '../types/game';
import { sfx } from '../lib/sound';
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
  const pres = roomState.presentationPhase;
  if (!pres) return null;

  const currentPoster = pres.presentedPosters[pres.currentIndex];
  const previousPosters = pres.presentedPosters.slice(0, pres.currentIndex);
  const isPresenter = pres.currentPresenterId === roomState.me.id;
  const canAdvance = roomState.me.isAdmin || isPresenter;
  const isLast = pres.currentIndex + 1 >= pres.totalCount;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <TimerBanner
        roundLabel={`Ronda ${roomState.currentRound} de ${roomState.config.rounds}`}
        phaseTitle="Fase 5: Defensa en directo"
        instruction="Cada inventor defiende su producto ante los inversores. Escucha bien los argumentos antes de abrir la chequera."
        phaseEndsAt={roomState.phaseEndsAt}
        clockOffsetMs={clockOffsetMs}
        progressText={`Producto ${pres.currentIndex + 1} de ${pres.totalCount}`}
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border-2 border-[#ffe600] bg-[#c80018] px-4 py-3 text-sm font-bold text-white"
        >
          {error}
        </div>
      )}

      {/* Live Infomercial Stage inspired by Reference Page 2 */}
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
              ¡PERO ESPERA, AÚN HAY MÁS!
            </div>

            <div className="rounded-2xl border-4 border-[#ffe600] bg-[#04134a] p-5 text-center space-y-2 shadow-lg">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#ffe600]">
                <Mic className="h-4 w-4 text-[#c80018]" />
                <span>EN EL ESCENARIO AHORA MISMO</span>
              </div>
              <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-wide text-[#ffe600] tele-title-shadow-sm animate-tele-slam">
                {pres.currentPresenterName}
              </h2>
              {isPresenter && (
                <span className="inline-block rounded-full bg-[#c80018] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                  ¡ES TU TURNO EN DIRECTO!
                </span>
              )}
              <p className="pt-1 text-sm font-bold text-[#dfe6f5]">
                Defiende este invento como si tu vida dependiera de ello. ¡Luego toca invertir!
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
                <span>{isLast ? 'TERMINAR E IR A INVERTIR' : 'SIGUIENTE PRODUCTO'}</span>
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
              Productos ya presentados en esta ronda
            </h3>
            <span className="rounded-full bg-[#04134a] border border-[#ffe600] px-3 py-1 font-mono text-xs font-bold text-[#ffe600]">
              {previousPosters.length} vistos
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
