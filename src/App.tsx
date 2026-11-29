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
import { LEGAL_DOCS, LegalModal, type LegalDoc } from './legal/LegalModal';
import { sfx } from './lib/sound';
import type { ClientRoomState, GameConfig, GamePhase } from './types/game';

export default function App() {
  const [roomState, setRoomState] = useState<ClientRoomState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [socketConnected, setSocketConnected] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(() => sfx.isMuted());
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

  return (
    <div className="min-h-screen studio-grid-bg flex flex-col">
      <TopBar
        roomState={roomState}
        muted={muted}
        onToggleMute={handleToggleMute}
        onLeaveRoom={handleLeaveRoom}
        onOpenRules={() => setRulesOpen(true)}
      />

      {!socketConnected && (
        <div
          role="status"
          className="border-b-2 border-[#18181B] bg-[#E11D48] px-4 py-2 text-center text-xs font-bold text-white flex items-center justify-center gap-2"
        >
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>Conexión perdida con el servidor. Intentando reconectar automáticamente...</span>
        </div>
      )}

      <div className="flex-1">{renderPhase()}</div>

      <footer className="flex flex-wrap justify-center gap-x-4 gap-y-2 border-t-2 border-[#18181B] px-4 py-4 text-xs font-semibold text-[#52525B]">
        {LEGAL_DOCS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setLegalDoc(d.id)}
            className="cursor-pointer underline underline-offset-2 hover:text-[#E11D48]"
          >
            {d.label}
          </button>
        ))}
      </footer>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <LegalModal doc={legalDoc} onSelect={setLegalDoc} onClose={closeLegal} />
    </div>
  );
}
