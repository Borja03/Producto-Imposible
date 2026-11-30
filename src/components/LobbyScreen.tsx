import { Check, Copy, Crown, Play, Settings, Share2, Users } from 'lucide-react';
import { useState } from 'react';
import type { ClientRoomState, GameConfig } from '../types/game';
import { formatMoney } from '../types/game';
import { sfx } from '../lib/sound';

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
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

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
              SALA DE ESPERA · ¡INVITA A TUS CONCURSANTES!
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-display text-5xl sm:text-6xl tracking-widest text-[#ffe600] tele-title-shadow-sm">
                {roomState.code}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyCode}
                  className="tele-btn tele-btn-chrome inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  {copiedCode ? <Check className="h-4 w-4 text-[#0d9488]" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedCode ? 'Copiado' : 'Copiar código'}</span>
                </button>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="tele-btn tele-btn-chrome inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  {copiedLink ? <Check className="h-4 w-4 text-[#0d9488]" /> : <Share2 className="h-4 w-4" />}
                  <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace'}</span>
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
                <span>EMPEZAR PARTIDA</span>
              </button>
              {!canStart && (
                <span className="rounded bg-[#ffe600] px-2.5 py-0.5 text-xs font-extrabold text-[#04134a]">
                  Faltan {cfg.minPlayers - connectedCount} jugador(es) conectado(s) (mínimo {cfg.minPlayers})
                </span>
              )}
            </div>
          ) : (
            <div className="rounded-xl border-2 border-[#ffe600] bg-white/10 px-4 py-3 text-sm font-bold text-[#ffe600]">
              Esperando a que el administrador inicie la emisión...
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
              <span>Jugadores en sala</span>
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
                    {p.id === roomState.me.id ? ' (Tú)' : ''}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold uppercase whitespace-nowrap ${
                    p.connected
                      ? 'bg-[#e6fffa] text-[#065f46] border border-[#0d9488]'
                      : 'bg-[#fff1f2] text-[#9f1239] border border-[#c80018]'
                  }`}
                >
                  {p.connected ? (p.isAdmin ? 'Admin · Listo' : 'Conectado') : 'Desconectado'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-7 rounded-2xl border-4 border-[#c9d2e3] tele-card-panel p-6 tele-tv-shadow">
          <div className="flex items-center justify-between border-b-2 border-[#0a2f8f]/20 pb-3">
            <h2 className="font-display text-2xl uppercase text-[#04134a] flex items-center gap-2">
              <Settings className="h-5 w-5 text-[#c80018]" />
              <span>Configuración del programa</span>
            </h2>
            <span className="rounded bg-[#04134a] px-2.5 py-1 text-xs font-bold text-[#ffe600]">
              {isAdmin ? 'Editable por el administrador' : 'Solo lectura'}
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <ConfigField
              label="Número de rondas"
              value={cfg.rounds}
              disabled={!isAdmin}
              options={[
                { value: 1, label: '1 ronda (rápida)' },
                { value: 2, label: '2 rondas' },
                { value: 3, label: '3 rondas (estándar)' },
                { value: 5, label: '5 rondas' },
                { value: 7, label: '7 rondas' },
              ]}
              onChange={(v) => onUpdateConfig({ rounds: v })}
            />

            <ConfigField
              label="Mínimo de jugadores"
              value={cfg.minPlayers}
              disabled={!isAdmin}
              options={[
                { value: 2, label: '2 jugadores' },
                { value: 3, label: '3 jugadores' },
                { value: 4, label: '4 jugadores' },
                { value: 5, label: '5 jugadores' },
                { value: 6, label: '6 jugadores' },
              ]}
              onChange={(v) => onUpdateConfig({ minPlayers: v })}
            />

            <ConfigField
              label="Tiempo para problemas"
              value={cfg.problemTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: '30 segundos' },
                { value: 45, label: '45 segundos' },
                { value: 60, label: '60 segundos' },
                { value: 90, label: '90 segundos' },
                { value: 120, label: '120 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ problemTimeSec: v })}
            />

            <ConfigField
              label="Tiempo para restricciones"
              value={cfg.restrictionTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: '30 segundos' },
                { value: 45, label: '45 segundos' },
                { value: 60, label: '60 segundos' },
                { value: 90, label: '90 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ restrictionTimeSec: v })}
            />

            <ConfigField
              label="Tiempo para diseñar carteles"
              value={cfg.designTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 60, label: '60 segundos' },
                { value: 90, label: '90 segundos' },
                { value: 120, label: '120 segundos' },
                { value: 180, label: '180 segundos' },
                { value: 240, label: '240 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ designTimeSec: v })}
            />

            <ConfigField
              label="Presentación por jugador"
              value={cfg.presentationTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: '30 segundos' },
                { value: 35, label: '35 segundos' },
                { value: 40, label: '40 segundos' },
                { value: 45, label: '45 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ presentationTimeSec: v })}
            />

            <ConfigField
              label="Tiempo para invertir"
              value={cfg.investingTimeSec}
              disabled={!isAdmin}
              options={[
                { value: 30, label: '30 segundos' },
                { value: 45, label: '45 segundos' },
                { value: 60, label: '60 segundos' },
                { value: 90, label: '90 segundos' },
              ]}
              onChange={(v) => onUpdateConfig({ investingTimeSec: v })}
            />

            <ConfigField
              label="Presupuesto por inversor y ronda"
              value={cfg.initialBudget}
              disabled={!isAdmin}
              options={[
                { value: 500, label: formatMoney(500) },
                { value: 1000, label: formatMoney(1000) },
                { value: 2000, label: formatMoney(2000) },
                { value: 5000, label: formatMoney(5000) },
              ]}
              onChange={(v) => onUpdateConfig({ initialBudget: v })}
            />

            <ConfigField
              label="Límite de caracteres (problemas/trabas)"
              value={cfg.maxTextLength}
              disabled={!isAdmin}
              options={[
                { value: 80, label: '80 caracteres' },
                { value: 120, label: '120 caracteres' },
                { value: 160, label: '160 caracteres' },
                { value: 200, label: '200 caracteres' },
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
