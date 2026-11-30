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
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10 space-y-10">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left: 2000s Teletienda Hero Stage */}
        <section className="lg:col-span-7 flex flex-col gap-5">
          <div className="self-start inline-flex items-center gap-2 bg-[#c80018] px-4 py-2 text-sm sm:text-lg font-bold italic uppercase tracking-wide text-white shadow-lg animate-tele-ribbon">
            <Tv className="h-5 w-5 shrink-0" />
            <span>¿CANSADO DE PROBLEMAS ABSURDOS?</span>
          </div>

          <h1 className="font-display text-5xl sm:text-7xl lg:text-[84px] font-normal uppercase leading-[0.95] text-[#ffe600] tele-title-shadow animate-tele-hero">
            PRODUCTO
            <br />
            IMPOSIBLE
          </h1>

          <p className="text-lg sm:text-xl text-white max-w-xl leading-relaxed font-normal">
            ¡Inventa soluciones disparatadas, dibuja su cartel publicitario en directo y véndelas
            al mejor postor!{' '}
            <strong className="text-[#ffe600] underline decoration-[#c80018] decoration-4 underline-offset-4">
              Pero espera, ¡aún hay más!
            </strong>
          </p>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <div className="h-28 w-28 sm:h-32 sm:w-32 shrink-0 flex items-center justify-center text-center bg-[#ffe600] text-[#04134a] font-display text-2xl sm:text-3xl leading-none tele-starburst animate-tele-starburst shadow-lg">
              <span>¡GRATIS!</span>
            </div>

            <div className="space-y-1.5 text-sm sm:text-base font-bold text-white">
              <p className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#ffe600]" />
                <span>Sin registros · Sin descargas</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#ffe600]" />
                <span>Hasta 12 concursantes en directo</span>
              </p>
              <p className="flex items-center gap-2 text-[#ffe600]">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#c80018]" />
                <span>¡Juega desde móvil, tablet u ordenador!</span>
              </p>
            </div>
          </div>

          <div className="mt-1 overflow-hidden rounded-2xl border-4 border-[#c9d2e3] bg-[#04134a] tele-tv-shadow relative">
            <div className="flex items-center justify-between bg-[#04134a] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ffe600] border-b-2 border-[#c9d2e3]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#c80018] animate-tele-live-dot" />
                <span>PLATÓ CENTRAL · EMISIÓN ESPECIAL</span>
              </span>
              <span>CANAL IMPOSIBLE</span>
            </div>
            <img
              src="/src/assets/images/hero_invention_studio_1795276059510.jpg"
              alt="Escenario retro de televisión del concurso Producto Imposible"
              className="h-52 w-full object-cover sm:h-60"
              referrerPolicy="no-referrer"
            />
          </div>
        </section>

        {/* Right: Classic Silver/Yellow Bordered Teletienda Order Card */}
        <section className="lg:col-span-5 flex flex-col justify-between rounded-2xl border-[6px] border-[#ffe600] tele-card-panel p-6 sm:p-7 tele-tv-shadow">
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <h2 className="font-display text-4xl sm:text-5xl font-normal uppercase text-[#c80018] leading-none animate-tele-slam">
                ¡ENTRA YA!
              </h2>
              <p className="text-sm font-bold text-[#0a2f8f]">
                Elige tu nombre artístico para abrir sala o entrar con código.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl border-2 border-[#04134a] bg-[#c9d2e3]/60 p-1.5">
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setMode('create');
                }}
                className={`flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'create'
                    ? 'bg-[#04134a] text-[#ffe600] shadow-sm'
                    : 'text-[#04134a] hover:bg-white/60'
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
                    ? 'bg-[#04134a] text-[#ffe600] shadow-sm'
                    : 'text-[#04134a] hover:bg-white/60'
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
                  className="block text-sm font-bold text-[#04134a] mb-1.5"
                >
                  Tu nombre de concursante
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
                  className="h-12 w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white px-4 text-base font-bold text-[#04134a] placeholder:text-[#64748b] focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                />
              </div>

              {mode === 'join' && (
                <div>
                  <label
                    htmlFor="room-code"
                    className="block text-sm font-bold text-[#04134a] mb-1.5"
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
                    className="h-12 w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white px-4 font-mono text-lg font-extrabold tracking-widest uppercase text-[#c80018] placeholder:text-[#64748b] placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#c80018]"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-[#c80018] bg-[#fff1f2] px-4 py-3 text-sm font-bold text-[#9f1239]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`tele-btn tele-shine-overlay flex h-14 w-full items-center justify-center gap-2 rounded-full px-6 font-display text-2xl tracking-wide uppercase disabled:opacity-60 cursor-pointer ${
                  mode === 'create' ? 'tele-btn-red' : 'tele-btn-blue'
                }`}
              >
                <span>
                  {loading
                    ? 'CONECTANDO...'
                    : mode === 'create'
                      ? 'CREAR PARTIDA'
                      : 'UNIRME A LA SALA'}
                </span>
                <ArrowRight className="h-6 w-6 shrink-0" />
              </button>

              <p className="text-xs text-[#334155] leading-relaxed">
                Al crear o unirte a una sala aceptas las{' '}
                <a
                  href="/?legal=condiciones"
                  target="_blank"
                  className="font-bold text-[#0a2f8f] underline hover:text-[#c80018]"
                >
                  condiciones de uso
                </a>
                . Tu nombre y tus creaciones los verán los demás jugadores; no incluyas datos
                personales reales.{' '}
                <a
                  href="/?legal=privacidad"
                  target="_blank"
                  className="font-bold text-[#0a2f8f] underline hover:text-[#c80018]"
                >
                  Privacidad
                </a>
                .
              </p>
            </form>
          </div>

          <div className="mt-5 border-t-2 border-[#0a2f8f]/15 pt-3 text-center text-xs font-bold text-[#0a2f8f]">
            ¡OFERTA LIMITADA! Comparte el código y empieza en segundos.
          </div>
        </section>
      </div>

      {/* 4-Step Teletienda Guide */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            num: '01',
            step: 'Problemas y trabas',
            desc: 'Cada jugador inventa una situación absurda y luego añade una restricción imposible al problema de otro.',
          },
          {
            num: '02',
            step: 'Cartel publicitario',
            desc: 'Recibe un combo secreto y diseña un producto con el editor de dibujo, nombre comercial y eslogan.',
          },
          {
            num: '03',
            step: 'Defensa en directo',
            desc: 'Presenta tu invento ante todos antes de que se agote el cronómetro del plató.',
          },
          {
            num: '04',
            step: 'Lluvia de millones',
            desc: 'Reparte todo tu presupuesto entre los mejores inventos rivales y descubre quién arrasa en la revelación final.',
          },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-5 tele-tv-shadow-sm flex flex-col gap-2"
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#c80018] font-display text-lg text-[#ffe600]">
                {item.num}
              </span>
              <h3 className="font-display text-xl uppercase text-[#04134a] tracking-wide">
                {item.step}
              </h3>
            </div>
            <p className="text-sm text-[#1e293b] leading-relaxed font-normal">{item.desc}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
