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
          className="rounded-xl border-2 border-[#E11D48] bg-[#FFF1F2] px-4 py-3 text-sm font-semibold text-[#9F1239]"
        >
          {error}
        </div>
      )}

      <section className="rounded-2xl border-2 border-[#18181B] bg-[#18181B] p-5 sm:p-8 text-white studio-shadow">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/15 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-white bg-[#E11D48] text-white shrink-0">
              <Mic className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                En el escenario ahora mismo
              </p>
              <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                {pres.currentPresenterName}
                {isPresenter ? ' (Tu turno)' : ''}
              </h2>
            </div>
          </div>

          {canAdvance && (
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onNextPresentation();
              }}
              className="studio-btn inline-flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#18181B] bg-[#F59E0B] px-5 text-sm font-extrabold text-[#18181B] cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{isLast ? 'Terminar e ir a invertir' : 'Siguiente producto'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {currentPoster && (
          <div className="mx-auto max-w-xl">
            <PosterCard
              title={currentPoster.title}
              slogan={currentPoster.slogan}
              description={currentPoster.description}
              imageData={currentPoster.imageData}
              designerName={currentPoster.designerName}
              highlight
            />
          </div>
        )}
      </section>

      {previousPosters.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-extrabold text-[#18181B]">
              Productos ya presentados en esta ronda
            </h3>
            <span className="font-mono text-xs font-bold text-[#52525B]">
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
