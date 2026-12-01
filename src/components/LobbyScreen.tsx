import { Check, Copy, Crown, Eye, EyeOff, Play, Settings, Share2, Users } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../lib/i18n';
import { sfx } from '../lib/sound';
import { formatMoney, type ClientRoomState, type GameConfig } from '../types/game';

interface LobbyScreenProps {
  roomState: ClientRoomState;
  error: string | null;
  onUpdateConfig: (partial: Partial<GameConfig>) => void;
  onStartGame: () => void;
}

export function LobbyScreen({
  roomState,
  error,
  onUpdateConfig,
  onStartGame,
}: LobbyScreenProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [codeRevealed, setCodeRevealed] = useState(false);

  const isAdmin = roomState.me.isAdmin;
  const connectedCount = roomState.players.filter((p) => p.connected).length;
  const canStart = connectedCount >= roomState.config.minPlayers;

  const copyCode = async () => {
    sfx.playClick();
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore
    }
  };

  const copyInviteLink = async () => {
    sfx.playClick();
    try {
      const url = `${window.location.origin}/?sala=${roomState.code}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore
    }
  };

  const cfg = roomState.config;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <section className="rounded-2xl border-4 border-[#ffe600] bg-[#04134a]/95 p-6 tele-tv-shadow animate-tele-wipe">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-block bg-[#c80018] px-3 py-1 text-xs font-bold uppercase tracking-wider text-white animate-tele-ribbon mb-2">
              {isEn
                ? 'GREEN ROOM · INVITE YOUR CONTESTANTS!'
                : 'SALA DE ESPERA · ¡INVITA A TUS CONCURSANTES!'}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {/* Streamer-Safe Blurred Room Code (Click to Reveal/Hide) */}
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setCodeRevealed((prev) => !prev);
                }}
                title={
                  codeRevealed
                    ? isEn
                      ? 'Click to hide code'
                      : 'Haz clic para ocultar el código'
                    : isEn
                      ? 'Click to reveal code'
                      : 'Haz clic para revelar el código'
                }
                aria-label={
                  codeRevealed
                    ? isEn
                      ? 'Hide room code'
                      : 'Ocultar código de sala'
                    : isEn
                      ? 'Reveal room code'
                      : 'Revelar código de sala'
                }
                className="group relative inline-flex items-center gap-3 rounded-xl border-2 border-dashed border-[#ffe600]/60 bg-[#16033a]/70 px-4 py-2 cursor-pointer transition-colors hover:border-[#ffe600]"
              >
                <span
                  className={`font-display text-5xl sm:text-6xl tracking-widest text-[#ffe600] tele-title-shadow-sm transition-all duration-200 ${
                    codeRevealed ? 'blur-none' : 'blur-md select-none'
                  }`}
                >
                  {roomState.code}
                </span>
                {!codeRevealed && (
                  <span className="absolute inset-0 flex items-center justify-center gap-1.5 rounded-xl bg-[#04134a]/40 text-xs font-extrabold uppercase tracking-wider text-white drop-shadow">
                    <Eye className="h-4 w-4 text-[#ffe600]" />
                    <span>{isEn ? 'Click to reveal' : 'Clic para revelar'}</span>
                  </span>
                )}
                {codeRevealed && (
                  <EyeOff className="h-5 w-5 text-[#ffe600]/80 group-hover:text-[#ffe600] shrink-0" />
                )}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyCode}
                  className="tele-btn tele-btn-chrome inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  {copiedCode ? <Check className="h-4 w-4 text-[#0d9488]" /> : <Copy className="h-4 w-4" />}
                  <span>
                    {copiedCode ? (isEn ? 'Copied' : 'Copiado') : isEn ? 'Copy code' : 'Copiar código'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="tele-btn tele-btn-chrome inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  {copiedLink ? <Check className="h-4 w-4 text-[#0d9488]" /> : <Share2 className="h-4 w-4" />}
                  <span>
                    {copiedLink ? (isEn ? 'Link copied' : 'Enlace copiado') : isEn ? 'Copy link' : 'Copiar enlace'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {isAdmin ? (
            <div className="flex flex-col items-start md:items-end gap-2">
              <button
                type="button"
                disabled={!canStart}
                onClick={() => {
                  sfx.playPhaseChange();
                  onStartGame();
                }}
                className="tele-btn tele-btn-red tele-shine-overlay inline-flex h-14 items-center gap-2 rounded-full px-8 font-display text-2xl tracking-wide uppercase disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>{isEn ? 'START GAME' : 'EMPEZAR PARTIDA'}</span>
              </button>
              {!canStart && (
                <span className="rounded bg-[#ffe600] px-2.5 py-0.5 text-xs font-extrabold text-[#04134a]">
                  {isEn
                    ? `Need ${cfg.minPlayers - connectedCount} more connected player(s) (min ${cfg.minPlayers})`
                    : `Faltan ${cfg.minPlayers - connectedCount} jugador(es) conectado(s) (mínimo ${cfg.minPlayers})`}
                </span>
              )}
            </div>
          ) : (
            <div className="rounded-xl border-2 border-[#ffe600] bg-white/10 px-4 py-3 text-sm font-bold text-[#ffe600]">
              {isEn
                ? 'Waiting for the host to start the broadcast...'
                : 'Esperando a que el administrador inicie la emisión...'}
            </div>
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border-2 border-[#ffe600] bg-[#c80018] px-4 py-3 text-sm font-bold text-white"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-6 tele-tv-shadow">
          <div className="flex items-center justify-between border-b-2 border-[#0a2f8f]/20 pb-3">
            <h2 className="font-display text-2xl uppercase text-[#04134a] flex items-center gap-2">
              <Users className="h-5 w-5 text-[#c80018]" />
              <span>{isEn ? 'Players in room' : 'Jugadores en sala'}</span>
            </h2>
            <span className="rounded-full bg-[#04134a] px-3 py-1 font-mono text-xs font-extrabold tabular-nums text-[#ffe600]">
              {connectedCount} / 12
            </span>
          </div>

          <ul className="mt-4 space-y-2.5">
            {roomState.players.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-xl border-2 border-[#0a2f8f]/35 bg-white px-4 py-3 shadow-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {p.isAdmin && <Crown className="h-4 w-4 text-[#d97706] shrink-0" />}
                  <span className="font-bold text-[#04134a] truncate">
                    {p.name}
                    {p.id === roomState.me.id ? (isEn ? ' (You)' : ' (Tú)') : ''}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold uppercase whitespace-nowrap ${
                    p.connected
                      ? 'bg-[#e6fffa] text-[#065f46] border border-[#0d9488]'
                      : 'bg-[#fff1f2] text-[#9f1239] border border-[#c80018]'
                  }`}
                >
                  {p.connected
                    ? p.isAdmin
                      ? isEn
                        ? 'Host · Ready'
                        : 'Admin · Listo'
                      : isEn
                        ? 'Connected'
                        : 'Conectado'
                    : isEn
                      ? 'Offline'
                      : 'Desconectado'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-7 rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-6 tele-tv-shadow">
          <div className="flex items-center justify-between border-b-2 border-[#0a2f8f]/20 pb-3">
            <h2 className="font-display text-2xl uppercase text-[#04134a] flex items-center gap-2">
              <Settings className="h-5 w-5 text-[#c80018]" />
              <span>{isEn ? 'Show Settings' : 'Configuración del programa'}</span>
            </h2>
            <span className="rounded bg-[#04134a] px-2.5 py-1 text-xs font-bold text-[#ffe600]">
              {isAdmin
                ? isEn
                  ? 'Editable by host'
                  : 'Editable por el administrador'
                : isEn
                  ? 'Read only'
                  : 'Solo lectura'}
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <ConfigField
              label={isEn ? 'Number of rounds' : 'Número de rondas'}
              value={cfg.rounds}
              disabled={!isAdmin}
              options={[
                { value: 1, label: isEn ? '1 round (quick)' : '1 ronda (rápida)' },
                { value: 2, label: isEn ? '2 rounds' : '2 rondas' },
                { value: 3, label: isEn ? '3 rounds (standard)' : '3 rondas (estándar)' },
                { value: 5, label: isEn ? '5 rounds' : '5 rondas' },
                { value: 7, label: isEn ? '7 rounds' : '7 rondas' },
              ]}
              onChange={(v) => onUpdateConfig({ rounds: v })}
            />

            <ConfigField
              label={isEn ? 'Minimum players' : 'Mínimo de jugadores'}
              value={cfg.minPlayers}
              disabled={!isAdmin}
              options={[
                { value: 2, label: isEn ? '2 players' : '2 jugadores' },
                { value: 3, label: isEn ? '3 players' : '3 jugadores' },
                { value: 4, label: isEn ? '4 players' : '4 jugadores' },
                { value: 5, label: isEn ? '5 players' : '5 jugadores' },
                { value: 6, label: isEn ? '6 players' : '6 jugadores' },
              ]}
              onChange={(v) => onUpdateConfig({ minPlayers: v })}
            />

            <ConfigField
              label={isEn ? 'Problem writing time' : 'Tiempo para problemas'}
              value={cfg.problemTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: isEn ? '30 seconds' : '30 segundos' },
                { value: 45, label: isEn ? '45 seconds' : '45 segundos' },
                { value: 60, label: isEn ? '60 seconds' : '60 segundos' },
                { value: 90, label: isEn ? '90 seconds' : '90 segundos' },
                { value: 120, label: isEn ? '120 seconds' : '120 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ problemTimeSec: v })}
            />

            <ConfigField
              label={isEn ? 'Restriction writing time' : 'Tiempo para restricciones'}
              value={cfg.restrictionTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: isEn ? '30 seconds' : '30 segundos' },
                { value: 45, label: isEn ? '45 seconds' : '45 segundos' },
                { value: 60, label: isEn ? '60 seconds' : '60 segundos' },
                { value: 90, label: isEn ? '90 seconds' : '90 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ restrictionTimeSec: v })}
            />

            <ConfigField
              label={isEn ? 'Poster design time' : 'Tiempo para diseñar carteles'}
              value={cfg.designTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 60, label: isEn ? '60 seconds' : '60 segundos' },
                { value: 90, label: isEn ? '90 seconds' : '90 segundos' },
                { value: 120, label: isEn ? '120 seconds' : '120 segundos' },
                { value: 180, label: isEn ? '180 seconds' : '180 segundos' },
                { value: 240, label: isEn ? '240 seconds' : '240 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ designTimeSec: v })}
            />

            <ConfigField
              label={isEn ? 'Pitch time per player' : 'Presentación por jugador'}
              value={cfg.presentationTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: isEn ? '30 seconds' : '30 segundos' },
                { value: 35, label: isEn ? '35 seconds' : '35 segundos' },
                { value: 40, label: isEn ? '40 seconds' : '40 segundos' },
                { value: 45, label: isEn ? '45 seconds' : '45 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ presentationTimeSec: v })}
            />

            <ConfigField
              label={isEn ? 'Investing time' : 'Tiempo para invertir'}
              value={cfg.investingTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: isEn ? '30 seconds' : '30 segundos' },
                { value: 45, label: isEn ? '45 seconds' : '45 segundos' },
                { value: 60, label: isEn ? '60 seconds' : '60 segundos' },
                { value: 90, label: isEn ? '90 seconds' : '90 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ investingTimeSec: v })}
            />

            <ConfigField
              label={isEn ? 'Budget per investor & round' : 'Presupuesto por inversor y ronda'}
              value={cfg.initialBudget}
              disabled={!isAdmin}
              options={[
                { value: 500, label: formatMoney(500, lang) },
                { value: 1000, label: formatMoney(1000, lang) },
                { value: 2000, label: formatMoney(2000, lang) },
                { value: 5000, label: formatMoney(5000, lang) },
              ]}
              onChange={(v) => onUpdateConfig({ initialBudget: v })}
            />

            <ConfigField
              label={
                isEn
                  ? 'Character limit (problems/twists)'
                  : 'Límite de caracteres (problemas/trabas)'
              }
              value={cfg.maxTextLength}
              disabled={!isAdmin}
              options={[
                { value: 80, label: isEn ? '80 characters' : '80 caracteres' },
                { value: 120, label: isEn ? '120 characters' : '120 caracteres' },
                { value: 160, label: isEn ? '160 characters' : '160 caracteres' },
                { value: 200, label: isEn ? '200 characters' : '200 caracteres' },
              ]}
              onChange={(v) => onUpdateConfig({ maxTextLength: v })}
            />
          </div>
        </section>
      </div>
    </main>
  );
}

interface ConfigFieldProps {
  label: string;
  value: number;
  disabled: boolean;
  options: Array<{ value: number; label: string }>;
  onChange: (value: number) => void;
}

function ConfigField({ label, value, disabled, options, onChange }: ConfigFieldProps) {
  return (
    <div>
      <label className="block text-xs font-extrabold uppercase tracking-wide text-[#0a2f8f] mb-1.5">
        {label}
      </label>
      <select
        disabled={disabled}
        value={value}
        onChange={(e) => {
          sfx.playClick();
          onChange(Number(e.target.value));
        }}
        className="h-11 w-full rounded-xl border-[3px] border-[#0a2f8f] bg-white px-3 text-sm font-bold text-[#04134a] focus:outline-none focus:ring-2 focus:ring-[#c80018] disabled:opacity-75 disabled:cursor-not-allowed"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
