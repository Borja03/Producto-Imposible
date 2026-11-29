import { ArrowRight, PlusCircle, Tv, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { sfx } from '../lib/sound';

interface HomeScreenProps {
  initialRoomCode?: string;
  loading: boolean;
  error: string | null;
  onCreateRoom: (playerName: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
}

export function HomeScreen({
  initialRoomCode = '',
  loading,
  error,
  onCreateRoom,
  onJoinRoom,
}: HomeScreenProps) {
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [mode, setMode] = useState<'join' | 'create'>(initialRoomCode ? 'join' : 'create');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sfx.playClick();
    if (mode === 'create') {
      onCreateRoom(playerName);
    } else {
      onJoinRoom(roomCode, playerName);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12 space-y-10">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
        <section className="lg:col-span-7 flex flex-col justify-between rounded-2xl border-2 border-[#18181B] bg-white p-6 sm:p-8 studio-shadow">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E11D48]">
              <Tv className="h-4 w-4 shrink-0" />
              <span>Concurso Multijugador en Directo</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#18181B] sm:text-5xl text-balance leading-[1.05]">
              Inventa soluciones absurdas. Véndelas al mejor postor.
            </h1>

            <p className="text-base text-[#3F3F46] max-w-xl leading-relaxed">
              Crea una sala privada con tus amigos, inventad problemas imposibles, cruzad restricciones disparatadas, dibujad carteles publicitarios en directo e invertid vuestro presupuesto ficticio para coronar al mejor vendedor.
            </p>
          </div>

          <div className="mt-6 overflow-hidden rounded-xl border-2 border-[#18181B] bg-[#FAF6EC]">
            <img
              src="/src/assets/images/hero_invention_studio_1795276059510.jpg"
              alt="Escenario retro de televisión del concurso Producto Imposible"
              className="h-64 w-full object-cover sm:h-72"
              referrerPolicy="no-referrer"
            />
          </div>
        </section>

        <section className="lg:col-span-5 flex flex-col justify-between rounded-2xl border-2 border-[#18181B] bg-white p-6 sm:p-8 studio-shadow">
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#18181B]">
                Entrar al plató
              </h2>
              <p className="mt-1 text-sm text-[#52525B]">
                Elige tu nombre artístico para abrir una sala o unirte con un código.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border-2 border-[#18181B] bg-[#FAF6EC] p-1.5">
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setMode('create');
                }}
                className={`flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'create'
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#18181B] hover:bg-[#F2ECE1]'
                }`}
              >
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span>Crear partida</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setMode('join');
                }}
                className={`flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'join'
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#18181B] hover:bg-[#F2ECE1]'
                }`}
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>Unirse a partida</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="player-name"
                  className="block text-sm font-bold text-[#18181B] mb-1.5"
                >
                  Tu nombre de jugador
                </label>
                <input
                  id="player-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={20}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Ej. Laura, Don Invento..."
                  className="h-12 w-full rounded-xl border-2 border-[#18181B] bg-[#FAF6EC] px-4 text-base font-medium text-[#18181B] placeholder:text-[#71717A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                />
              </div>

              {mode === 'join' && (
                <div>
                  <label
                    htmlFor="room-code"
                    className="block text-sm font-bold text-[#18181B] mb-1.5"
                  >
                    Código de sala
                  </label>
                  <input
                    id="room-code"
                    type="text"
                    required
                    minLength={4}
                    maxLength={8}
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    placeholder="Ej. X7K9P2"
                    className="h-12 w-full rounded-xl border-2 border-[#18181B] bg-[#FAF6EC] px-4 font-mono text-lg font-bold tracking-widest uppercase text-[#18181B] placeholder:text-[#71717A] placeholder:tracking-normal focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-[#E11D48] bg-[#FFF1F2] px-4 py-3 text-sm font-semibold text-[#9F1239]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="studio-btn flex h-13 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#18181B] bg-[#E11D48] px-6 text-base font-extrabold text-white studio-shadow-sm disabled:opacity-60 cursor-pointer"
              >
                <span>
                  {loading
                    ? 'Conectando con el estudio...'
                    : mode === 'create'
                      ? 'Crear partida nueva'
                      : 'Unirse a la sala'}
                </span>
                <ArrowRight className="h-5 w-5 shrink-0" />
              </button>

              <p className="text-xs text-[#52525B] leading-relaxed">
                Al crear o unirte a una sala aceptas las{' '}
                <a href="/?legal=condiciones" target="_blank" className="underline">
                  condiciones de uso
                </a>
                . Tu nombre y tus creaciones los verán los demás jugadores; no incluyas datos
                personales reales.{' '}
                <a href="/?legal=privacidad" target="_blank" className="underline">
                  Privacidad
                </a>
                .
              </p>
            </form>
          </div>

          <p className="mt-6 border-t border-[#E4E4E7] pt-4 text-xs text-[#52525B]">
            Sin registros ni descargas. Comparte el código con tus amigos desde cualquier móvil, tablet u ordenador.
          </p>
        </section>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            step: '01. Problemas y trabas',
            desc: 'Cada jugador inventa una situación absurda y luego añade una restricción imposible al problema de otro.',
          },
          {
            step: '02. Cartel publicitario',
            desc: 'Recibe un combo secreto y diseña un producto con el editor de dibujo, nombre comercial y eslogan.',
          },
          {
            step: '03. Defensa en directo',
            desc: 'Presenta tu invento ante todos antes de que se agote el cronómetro del plató.',
          },
          {
            step: '04. Lluvia de millones',
            desc: 'Reparte todo tu presupuesto entre los mejores inventos rivales y descubre quién arrasa en la revelación final.',
          },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-xl border-2 border-[#18181B] bg-white p-5 studio-shadow-sm"
          >
            <h3 className="font-display text-lg font-extrabold text-[#18181B]">
              {item.step}
            </h3>
            <p className="mt-1.5 text-sm text-[#3F3F46] leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
