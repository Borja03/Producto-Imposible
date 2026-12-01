import { WifiOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FinalResultsPhase } from './components/FinalResultsPhase';
import { HomeScreen } from './components/HomeScreen';
import { InvestorPhase } from './components/InvestorPhase';
import { LobbyScreen } from './components/LobbyScreen';
import { PosterEditorPhase } from './components/PosterEditorPhase';
import { PresentationPhase } from './components/PresentationPhase';
import { RoundResultsPhase } from './components/RoundResultsPhase';
import { RulesModal } from './components/RulesModal';
import { TopBar } from './components/TopBar';
import { WriteProblemPhase } from './components/WriteProblemPhase';
import { WriteRestrictionPhase } from './components/WriteRestrictionPhase';
import {
  clearSession,
  emitWithAck,
  getSocket,
  loadSession,
  saveSession,
} from './lib/socket';
import { useI18n } from './lib/i18n';
import { LEGAL_DOCS, LegalModal, type LegalDoc } from './legal/LegalModal';
import { sfx } from './lib/sound';
import type { ClientRoomState, GameConfig, GamePhase } from './types/game';

const TICKER_ITEMS_ES = [
  '1. ESCRIBE UN PROBLEMA ABSURDO',
  '2. PONLE UNA TRABA IMPOSIBLE',
  '3. DISEÑA EL ANUNCIO EN DIRECTO',
  '4. ¡VÉNDELO AL MEJOR POSTOR!',
  'PERO ESPERA, ¡AÚN HAY MÁS!',
  '¡LLAMA YA Y CONSIGUE INVERSIÓN RÉCORD!',
  'SIN REGISTROS · SIN DESCARGAS · HASTA 12 CONCURSANTES',
];

const TICKER_ITEMS_EN = [
  '1. INVENT AN ABSURD PROBLEM',
  '2. ADD AN IMPOSSIBLE TWIST',
  '3. DESIGN THE TV AD LIVE',
  '4. PITCH IT TO THE HIGHEST BIDDER!',
  'BUT WAIT, THERE’S MORE!',
  'CALL NOW FOR RECORD-BREAKING INVESTMENT!',
  'NO SIGN-UPS · NO DOWNLOADS · UP TO 12 CONTESTANTS',
];

export default function App() {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [roomState, setRoomState] = useState<ClientRoomState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [socketConnected, setSocketConnected] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [musicMuted, setMusicMuted] = useState(() => sfx.isMusicMuted());
  // Permite enlazar un texto legal directamente: /?legal=privacidad
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(() => {
    const wanted = new URLSearchParams(window.location.search).get('legal');
    return LEGAL_DOCS.find((d) => d.id === wanted)?.id ?? null;
  });
  const closeLegal = useCallback(() => setLegalDoc(null), []);

  const prevPhaseRef = useRef<GamePhase | null>(null);

  const initialSalaFromUrl = (() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    } catch {
      return '';
    }
  })();

  const applyRoomState = useCallback((nextState: ClientRoomState) => {
    setClockOffsetMs(nextState.serverNow - Date.now());
    setRoomState(nextState);
    setError(null);

    if (prevPhaseRef.current && prevPhaseRef.current !== nextState.phase) {
      sfx.playPhaseChange();
    }
    prevPhaseRef.current = nextState.phase;
  }, []);

  useEffect(() => {
    const socket = getSocket();

    const attemptReconnect = async () => {
      const stored = loadSession();
      if (!stored) return;
      const res = await emitWithAck<ClientRoomState>(socket, 'room:reconnect', {
        roomCode: stored.roomCode,
        playerToken: stored.playerToken,
      });
      if (res.ok && res.state) {
        applyRoomState(res.state);
      } else {
        clearSession();
      }
    };

    const handleConnect = () => {
      setSocketConnected(true);
      void attemptReconnect();
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleRoomState = (nextState: ClientRoomState) => {
      applyRoomState(nextState);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('room:state', handleRoomState);

    if (socket.connected) {
      setSocketConnected(true);
      void attemptReconnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('room:state', handleRoomState);
    };
  }, [applyRoomState]);

  const handleToggleMute = () => {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
  };

  const handleToggleMusic = () => {
    const next = !musicMuted;
    sfx.setMusicMuted(next);
    setMusicMuted(next);
  };

  const handleCreateRoom = async (playerName: string) => {
    setLoading(true);
    setError(null);
    const socket = getSocket();
    const res = await emitWithAck<ClientRoomState>(socket, 'room:create', { playerName });
    setLoading(false);

    if (!res.ok || !res.state || !res.roomCode || !res.playerToken) {
      setError(res.error || 'No se pudo crear la sala.');
      return;
    }

    saveSession({
      roomCode: res.roomCode,
      playerToken: res.playerToken,
      playerName: res.state.me.name,
    });
    window.history.replaceState(null, '', `/?sala=${res.roomCode}`);
    applyRoomState(res.state);
  };

  const handleJoinRoom = async (roomCode: string, playerName: string) => {
    setLoading(true);
    setError(null);
    const socket = getSocket();
    const stored = loadSession();
    const res = await emitWithAck<ClientRoomState>(socket, 'room:join', {
      roomCode,
      playerName,
      playerToken: stored?.roomCode === roomCode.toUpperCase() ? stored.playerToken : undefined,
    });
    setLoading(false);

    if (!res.ok || !res.state || !res.roomCode || !res.playerToken) {
      setError(res.error || 'No se pudo unir a la sala.');
      return;
    }

    saveSession({
      roomCode: res.roomCode,
      playerToken: res.playerToken,
      playerName: res.state.me.name,
    });
    window.history.replaceState(null, '', `/?sala=${res.roomCode}`);
    applyRoomState(res.state);
  };

  const handleLeaveRoom = async () => {
    const socket = getSocket();
    await emitWithAck(socket, 'room:leave');
    clearSession();
    prevPhaseRef.current = null;
    setRoomState(null);
    setError(null);
    window.history.replaceState(null, '', '/');
  };

  const handleUpdateConfig = async (partial: Partial<GameConfig>) => {
    const socket = getSocket();
    const res = await emitWithAck(socket, 'config:update', { config: partial });
    if (!res.ok && res.error) setError(res.error);
  };

  const handleStartGame = async () => {
    const socket = getSocket();
    const res = await emitWithAck(socket, 'game:start');
    if (!res.ok && res.error) setError(res.error);
  };

  const handleProblemDraft = useCallback((text: string) => {
    getSocket().emit('problem:draft', { text });
  }, []);

  const handleProblemSubmit = async (text: string) => {
    const res = await emitWithAck(getSocket(), 'problem:submit', { text });
    if (!res.ok && res.error) setError(res.error);
  };

  const handleRestrictionDraft = useCallback((text: string) => {
    getSocket().emit('restriction:draft', { text });
  }, []);

  const handleRestrictionSubmit = async (text: string) => {
    const res = await emitWithAck(getSocket(), 'restriction:submit', { text });
    if (!res.ok && res.error) setError(res.error);
  };

  const handlePosterAutoSave = useCallback(
    (data: { imageData: string; title: string; slogan: string; description: string }) => {
      getSocket().emit('poster:autosave', data);
    },
    []
  );

  const handlePosterSubmit = async (data: {
    imageData: string;
    title: string;
    slogan: string;
    description: string;
  }) => {
    const res = await emitWithAck(getSocket(), 'poster:submit', data);
    if (!res.ok && res.error) setError(res.error);
  };

  const handleNextPresentation = async () => {
    const res = await emitWithAck(getSocket(), 'presentation:next');
    if (!res.ok && res.error) setError(res.error);
  };

  const handleSubmitInvestments = async (allocations: Record<string, number>) => {
    const res = await emitWithAck(getSocket(), 'investment:submit', { allocations });
    if (!res.ok && res.error) setError(res.error);
  };

  const handleNextRound = async () => {
    const res = await emitWithAck(getSocket(), 'round:next');
    if (!res.ok && res.error) setError(res.error);
  };

  const handlePlayAgain = async () => {
    const res = await emitWithAck(getSocket(), 'game:play_again');
    if (!res.ok && res.error) setError(res.error);
  };

  const renderPhase = () => {
    if (!roomState) {
      return (
        <HomeScreen
          initialRoomCode={initialSalaFromUrl}
          loading={loading}
          error={error}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      );
    }

    switch (roomState.phase) {
      case 'LOBBY':
        return (
          <LobbyScreen
            roomState={roomState}
            error={error}
            onUpdateConfig={handleUpdateConfig}
            onStartGame={handleStartGame}
          />
        );
      case 'WRITING_PROBLEMS':
        return (
          <WriteProblemPhase
            key={`prob-${roomState.currentRound}`}
            roomState={roomState}
            clockOffsetMs={clockOffsetMs}
            error={error}
            onDraftChange={handleProblemDraft}
            onSubmit={handleProblemSubmit}
          />
        );
      case 'WRITING_RESTRICTIONS':
        return (
          <WriteRestrictionPhase
            key={`rest-${roomState.currentRound}`}
            roomState={roomState}
            clockOffsetMs={clockOffsetMs}
            error={error}
            onDraftChange={handleRestrictionDraft}
            onSubmit={handleRestrictionSubmit}
          />
        );
      case 'DESIGNING_POSTERS':
        return (
          <PosterEditorPhase
            key={`design-${roomState.currentRound}`}
            roomState={roomState}
            clockOffsetMs={clockOffsetMs}
            error={error}
            onAutoSave={handlePosterAutoSave}
            onSubmit={handlePosterSubmit}
          />
        );
      case 'PRESENTING':
        return (
          <PresentationPhase
            roomState={roomState}
            clockOffsetMs={clockOffsetMs}
            error={error}
            onNextPresentation={handleNextPresentation}
          />
        );
      case 'INVESTING':
        return (
          <InvestorPhase
            key={`invest-${roomState.currentRound}`}
            roomState={roomState}
            clockOffsetMs={clockOffsetMs}
            error={error}
            onSubmitInvestments={handleSubmitInvestments}
          />
        );
      case 'ROUND_RESULTS':
        return <RoundResultsPhase roomState={roomState} onNextRound={handleNextRound} />;
      case 'FINAL_RESULTS':
        return <FinalResultsPhase roomState={roomState} onPlayAgain={handlePlayAgain} />;
      default:
        return null;
    }
  };

  const isPurpleStage =
    roomState?.phase === 'PRESENTING' ||
    roomState?.phase === 'ROUND_RESULTS' ||
    roomState?.phase === 'FINAL_RESULTS';

  const tickerBadge =
    roomState?.phase === 'PRESENTING' || roomState?.phase === 'INVESTING'
      ? isEn
        ? 'CALL NOW!'
        : '¡LLAMA YA!'
      : isEn
        ? 'HOT DEAL'
        : 'OFERTÓN';

  const tickerText = roomState?.presentationPhase
    ? isEn
      ? `NOW PITCHING: ${roomState.presentationPhase.currentPresenterName.toUpperCase()} ★ GET YOUR WALLET READY: INVESTING IS NEXT ★ BUT WAIT, THERE’S MORE! ★`
      : `PRESENTANDO AHORA: ${roomState.presentationPhase.currentPresenterName.toUpperCase()} ★ PREPARA LA CARTERA: LUEGO TOCA INVERTIR ★ ¡PERO ESPERA, AÚN HAY MÁS! ★`
    : `${(isEn ? TICKER_ITEMS_EN : TICKER_ITEMS_ES).join(' ★ ')} ★`;

  return (
    <div
      className={`relative min-h-screen flex flex-col text-white ${
        isPurpleStage ? 'tele-stage-purple' : 'tele-stage-blue'
      }`}
    >
      {/* Subtle 2000s CRT TV Scanlines Overlay */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 tele-scanlines opacity-50" />

      <TopBar
        roomState={roomState}
        muted={muted}
        musicMuted={musicMuted}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onLeaveRoom={handleLeaveRoom}
        onOpenRules={() => setRulesOpen(true)}
      />

      {!socketConnected && (
        <div
          role="status"
          className="relative z-20 border-b-4 border-[#ffe600] bg-[#c80018] px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2"
        >
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            {isEn
              ? 'BROADCAST SIGNAL LOST. Reconnecting to the studio...'
              : 'SEÑAL DE TELETIENDA INTERRUMPIDA. Reconectando automáticamente con el estudio...'}
          </span>
        </div>
      )}

      <div className="relative z-10 flex-1">{renderPhase()}</div>

      {/* 2000s Teletienda Bottom Scrolling Chyron / Ticker */}
      <div
        aria-hidden="true"
        className={`relative z-10 flex items-stretch overflow-hidden border-t-4 border-[#ffe600] ${
          isPurpleStage ? 'bg-[#c80018]' : 'bg-[#04134a]'
        }`}
      >
        <div className="shrink-0 bg-[#ffe600] px-4 sm:px-6 py-2.5 font-display text-lg sm:text-xl text-[#04134a] tracking-wide flex items-center shadow-md z-10">
          {tickerBadge}
        </div>
        <div className="flex-1 overflow-hidden flex items-center">
          <div className="animate-tele-marquee whitespace-nowrap py-2 text-sm sm:text-base font-bold text-white tracking-wide">
            <span className="px-4">{tickerText}</span>
            <span className="px-4">{tickerText}</span>
          </div>
        </div>
      </div>

      <footer className="relative z-10 flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-white/15 bg-[#04134a]/95 px-4 py-3.5 text-xs font-bold text-[#dfe6f5]">
        {LEGAL_DOCS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => {
              sfx.playClick();
              setLegalDoc(d.id);
            }}
            className="cursor-pointer underline underline-offset-2 hover:text-[#ffe600] transition-colors"
          >
            {isEn ? d.labelEn : d.label}
          </button>
        ))}
      </footer>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <LegalModal doc={legalDoc} onSelect={setLegalDoc} onClose={closeLegal} />
    </div>
  );
}
