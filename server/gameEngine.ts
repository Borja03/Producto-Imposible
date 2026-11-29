import crypto from 'crypto';
import type {
  ClientPosterView,
  ClientRoomState,
  CompletedRoundSummary,
  GameConfig,
  Player,
  PosterData,
  PublicPlayer,
  Room,
  RoundProductResult,
  RoundState,
} from './types.ts';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createDefaultConfig(): GameConfig {
  return {
    rounds: 3,
    problemTimeSec: 60,
    restrictionTimeSec: 45,
    designTimeSec: 120,
    presentationTimeSec: 35,
    investingTimeSec: 60,
    initialBudget: 1000,
    minPlayers: 3,
    maxTextLength: 120,
  };
}

export function generateRoomCode(existingCheck: (code: string) => boolean): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx];
    }
    if (!existingCheck(code)) {
      return code;
    }
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

export function sanitizeText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function sanitizeDraftText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw.slice(0, maxLength);
}

export function sanitizeImageData(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length === 0) return '';
  if (raw.length > 1_500_000) return '';
  if (
    raw.startsWith('data:image/png;base64,') ||
    raw.startsWith('data:image/jpeg;base64,') ||
    raw.startsWith('data:image/webp;base64,')
  ) {
    return raw;
  }
  return '';
}

export function clampConfig(partial: Partial<GameConfig>, base: GameConfig): GameConfig {
  const toInt = (val: unknown, fallback: number, min: number, max: number): number => {
    const num = typeof val === 'number' ? Math.round(val) : Number.parseInt(String(val), 10);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  };

  return {
    rounds: toInt(partial.rounds, base.rounds, 1, 10),
    problemTimeSec: toInt(partial.problemTimeSec, base.problemTimeSec, 20, 180),
    restrictionTimeSec: toInt(partial.restrictionTimeSec, base.restrictionTimeSec, 20, 180),
    designTimeSec: toInt(partial.designTimeSec, base.designTimeSec, 45, 300),
    presentationTimeSec: toInt(partial.presentationTimeSec, base.presentationTimeSec, 30, 45),
    investingTimeSec: toInt(partial.investingTimeSec, base.investingTimeSec, 30, 180),
    initialBudget: toInt(partial.initialBudget, base.initialBudget, 100, 10000),
    minPlayers: toInt(partial.minPlayers, base.minPlayers, 2, 12),
    maxTextLength: toInt(partial.maxTextLength, base.maxTextLength, 60, 200),
  };
}

export function createRoom(code: string, adminName: string, socketId: string): { room: Room; player: Player } {
  const now = Date.now();
  const playerId = crypto.randomUUID();
  const playerToken = crypto.randomUUID();
  const cleanName = sanitizeText(adminName, 20);

  const admin: Player = {
    id: playerId,
    token: playerToken,
    name: cleanName,
    socketId,
    connected: true,
    isAdmin: true,
    totalEarnings: 0,
    joinedAt: now,
  };

  const room: Room = {
    code,
    createdAt: now,
    updatedAt: now,
    phase: 'LOBBY',
    phaseStartedAt: now,
    phaseEndsAt: null,
    config: createDefaultConfig(),
    players: { [playerId]: admin },
    playerOrder: [playerId],
    currentRound: 0,
    roundState: null,
    roundHistory: [],
  };

  return { room, player: admin };
}

export function createEmptyRoundState(roundNumber: number, playerOrder: string[]): RoundState {
  const problems: RoundState['problems'] = {};
  for (const pid of playerOrder) {
    problems[pid] = {
      id: crypto.randomUUID(),
      authorId: pid,
      text: '',
      draft: '',
      submitted: false,
    };
  }

  return {
    roundNumber,
    problems,
    problemAssignmentByPlayer: {},
    restrictions: {},
    comboAssignmentByPlayer: {},
    posters: {},
    presentationOrder: [],
    currentPresentationIndex: 0,
    investments: {},
    results: [],
  };
}

export function startRound(room: Room, roundNumber: number): void {
  const now = Date.now();
  room.currentRound = roundNumber;
  room.roundState = createEmptyRoundState(roundNumber, room.playerOrder);
  room.phase = 'WRITING_PROBLEMS';
  room.phaseStartedAt = now;
  room.phaseEndsAt = now + room.config.problemTimeSec * 1000;
}

export function allPlayersSubmittedProblems(room: Room): boolean {
  if (!room.roundState) return false;
  return room.playerOrder.every((pid) => room.roundState!.problems[pid]?.submitted);
}

export function advanceToWritingRestrictions(room: Room): void {
  if (!room.roundState) return;
  const rs = room.roundState;

  // Finalize any unsubmitted problems using their auto-saved draft or fallback
  for (const pid of room.playerOrder) {
    const entry = rs.problems[pid];
    if (!entry) continue;
    if (!entry.submitted || !entry.text.trim()) {
      const fromDraft = sanitizeText(entry.draft, room.config.maxTextLength);
      entry.text = fromDraft || '¿Cómo resolver un problema tan secreto que nadie lo escribió a tiempo?';
      entry.submitted = true;
    }
  }

  // Shuffle problems randomly; players CAN receive their own problem
  const problemIds = room.playerOrder.map((pid) => rs.problems[pid].id);
  const shuffledProblemIds = shuffleArray(problemIds);

  rs.problemAssignmentByPlayer = {};
  rs.restrictions = {};

  for (let i = 0; i < room.playerOrder.length; i++) {
    const pid = room.playerOrder[i];
    const assignedProblemId = shuffledProblemIds[i];
    rs.problemAssignmentByPlayer[pid] = assignedProblemId;
    rs.restrictions[pid] = {
      id: crypto.randomUUID(),
      problemId: assignedProblemId,
      authorId: pid,
      text: '',
      draft: '',
      submitted: false,
    };
  }

  const now = Date.now();
  room.phase = 'WRITING_RESTRICTIONS';
  room.phaseStartedAt = now;
  room.phaseEndsAt = now + room.config.restrictionTimeSec * 1000;
}

export function allPlayersSubmittedRestrictions(room: Room): boolean {
  if (!room.roundState) return false;
  return room.playerOrder.every((pid) => room.roundState!.restrictions[pid]?.submitted);
}

export function advanceToDesigningPosters(room: Room): void {
  if (!room.roundState) return;
  const rs = room.roundState;

  // Finalize any unsubmitted restrictions using draft or neutral fallback
  for (const pid of room.playerOrder) {
    const entry = rs.restrictions[pid];
    if (!entry) continue;
    if (!entry.submitted || !entry.text.trim()) {
      const fromDraft = sanitizeText(entry.draft, room.config.maxTextLength);
      entry.text = fromDraft || 'Sin restricción adicional (vía libre creativa)';
      entry.submitted = true;
    }
  }

  // Collect all (problemId, restrictionId) pairs and shuffle 1-to-1 across ALL players without exclusions
  const combos = room.playerOrder.map((pid) => {
    const restriction = rs.restrictions[pid];
    return {
      problemId: restriction.problemId,
      restrictionId: restriction.id,
    };
  });

  const shuffledCombos = shuffleArray(combos);
  rs.comboAssignmentByPlayer = {};
  rs.posters = {};

  for (let i = 0; i < room.playerOrder.length; i++) {
    const pid = room.playerOrder[i];
    const combo = shuffledCombos[i];
    rs.comboAssignmentByPlayer[pid] = combo;
    rs.posters[pid] = {
      designerId: pid,
      problemId: combo.problemId,
      restrictionId: combo.restrictionId,
      imageData: '',
      title: '',
      slogan: '',
      description: '',
      submitted: false,
      updatedAt: Date.now(),
    };
  }

  const now = Date.now();
  room.phase = 'DESIGNING_POSTERS';
  room.phaseStartedAt = now;
  room.phaseEndsAt = now + room.config.designTimeSec * 1000;
}

export function allPlayersSubmittedPosters(room: Room): boolean {
  if (!room.roundState) return false;
  return room.playerOrder.every((pid) => room.roundState!.posters[pid]?.submitted);
}

export function advanceToPresenting(room: Room): void {
  if (!room.roundState) return;
  const rs = room.roundState;

  for (const pid of room.playerOrder) {
    const poster = rs.posters[pid];
    if (!poster) continue;
    if (!poster.submitted) {
      poster.title = poster.title.trim() || `Invento de ${room.players[pid]?.name ?? 'Anónimo'}`;
      poster.slogan = poster.slogan.trim() || '¡La solución que nadie esperaba!';
      poster.description = poster.description.trim() || 'Diseñado contra reloj en el estudio.';
      poster.submitted = true;
    }
  }

  rs.presentationOrder = shuffleArray([...room.playerOrder]);
  rs.currentPresentationIndex = 0;

  const now = Date.now();
  room.phase = 'PRESENTING';
  room.phaseStartedAt = now;
  room.phaseEndsAt = now + room.config.presentationTimeSec * 1000;
}

export function advancePresentationOrInvesting(room: Room): void {
  if (!room.roundState) return;
  const rs = room.roundState;
  const now = Date.now();

  if (rs.currentPresentationIndex + 1 < rs.presentationOrder.length) {
    rs.currentPresentationIndex += 1;
    room.phaseStartedAt = now;
    room.phaseEndsAt = now + room.config.presentationTimeSec * 1000;
    return;
  }

  // All products presented -> transition to INVESTING
  rs.investments = {};
  for (const pid of room.playerOrder) {
    rs.investments[pid] = {
      investorId: pid,
      allocations: {},
      confirmed: false,
      confirmedAt: null,
    };
  }

  room.phase = 'INVESTING';
  room.phaseStartedAt = now;
  room.phaseEndsAt = now + room.config.investingTimeSec * 1000;
}

export function allPlayersConfirmedInvestments(room: Room): boolean {
  if (!room.roundState) return false;
  return room.playerOrder.every((pid) => room.roundState!.investments[pid]?.confirmed);
}

export function finalizeRoundResults(room: Room): void {
  if (!room.roundState) return;
  const rs = room.roundState;

  // Map problemId -> ProblemEntry and restrictionId -> RestrictionEntry
  const problemById = new Map(Object.values(rs.problems).map((p) => [p.id, p]));
  const restrictionById = new Map(Object.values(rs.restrictions).map((r) => [r.id, r]));

  const rawResults: RoundProductResult[] = [];

  for (const designerId of room.playerOrder) {
    const poster: PosterData | undefined = rs.posters[designerId];
    if (!poster) continue;

    const problem = problemById.get(poster.problemId);
    const restriction = restrictionById.get(poster.restrictionId);

    const investors: RoundProductResult['investors'] = [];
    let totalRaised = 0;

    for (const investorId of room.playerOrder) {
      if (investorId === designerId) continue;
      const allocRecord = rs.investments[investorId];
      if (!allocRecord || !allocRecord.confirmed) continue;
      const amount = allocRecord.allocations[designerId] ?? 0;
      if (amount > 0) {
        totalRaised += amount;
        investors.push({
          investorId,
          investorName: room.players[investorId]?.name ?? 'Inversor',
          amount,
        });
      }
    }

    investors.sort((a, b) => b.amount - a.amount);

    const problemAuthorId = problem?.authorId ?? '';
    const restrictionAuthorId = restriction?.authorId ?? '';

    rawResults.push({
      designerId,
      designerName: room.players[designerId]?.name ?? 'Inventor',
      title: poster.title || 'Producto Sin Nombre',
      slogan: poster.slogan || '',
      description: poster.description || '',
      imageData: poster.imageData || '',
      totalRaised,
      isWinner: false,
      investors,
      problemText: problem?.text ?? '',
      problemAuthorId,
      problemAuthorName: room.players[problemAuthorId]?.name ?? 'Desconocido',
      restrictionText: restriction?.text ?? '',
      restrictionAuthorId,
      restrictionAuthorName: room.players[restrictionAuthorId]?.name ?? 'Desconocido',
    });
  }

  rawResults.sort((a, b) => b.totalRaised - a.totalRaised);
  const topAmount = rawResults.length > 0 ? rawResults[0].totalRaised : 0;

  for (const res of rawResults) {
    res.isWinner = res.totalRaised === topAmount;
    const player = room.players[res.designerId];
    if (player) {
      player.totalEarnings += res.totalRaised;
    }
  }

  rs.results = rawResults;

  const winners = rawResults.filter((r) => r.isWinner);
  const summary: CompletedRoundSummary = {
    roundNumber: rs.roundNumber,
    winnerIds: winners.map((w) => w.designerId),
    winnerNames: winners.map((w) => w.designerName),
    topAmount,
    results: rawResults,
  };

  // Prevent duplicate summary on double-call
  const existingIdx = room.roundHistory.findIndex((h) => h.roundNumber === rs.roundNumber);
  if (existingIdx >= 0) {
    room.roundHistory[existingIdx] = summary;
  } else {
    room.roundHistory.push(summary);
  }

  room.phase = 'ROUND_RESULTS';
  room.phaseStartedAt = Date.now();
  room.phaseEndsAt = null;
}

export function advanceToNextRoundOrFinal(room: Room): void {
  if (room.currentRound < room.config.rounds) {
    startRound(room, room.currentRound + 1);
  } else {
    room.phase = 'FINAL_RESULTS';
    room.phaseStartedAt = Date.now();
    room.phaseEndsAt = null;
  }
}

export function resetRoomToLobby(room: Room): void {
  room.phase = 'LOBBY';
  room.phaseStartedAt = Date.now();
  room.phaseEndsAt = null;
  room.currentRound = 0;
  room.roundState = null;
  room.roundHistory = [];
  for (const player of Object.values(room.players)) {
    player.totalEarnings = 0;
  }
}

export function sanitizeRoomForPlayer(room: Room, playerId: string): ClientRoomState {
  const me = room.players[playerId];
  const rs = room.roundState;

  const getHasSubmitted = (pid: string): boolean | undefined => {
    if (!rs) return undefined;
    switch (room.phase) {
      case 'WRITING_PROBLEMS':
        return Boolean(rs.problems[pid]?.submitted);
      case 'WRITING_RESTRICTIONS':
        return Boolean(rs.restrictions[pid]?.submitted);
      case 'DESIGNING_POSTERS':
        return Boolean(rs.posters[pid]?.submitted);
      case 'INVESTING':
        return Boolean(rs.investments[pid]?.confirmed);
      default:
        return undefined;
    }
  };

  const players: PublicPlayer[] = room.playerOrder
    .map((pid) => room.players[pid])
    .filter((p): p is Player => Boolean(p))
    .map((p) => ({
      id: p.id,
      name: p.name,
      connected: p.connected,
      isAdmin: p.isAdmin,
      totalEarnings: p.totalEarnings,
      hasSubmitted: getHasSubmitted(p.id),
    }));

  const state: ClientRoomState = {
    code: room.code,
    phase: room.phase,
    serverNow: Date.now(),
    phaseStartedAt: room.phaseStartedAt,
    phaseEndsAt: room.phaseEndsAt,
    config: room.config,
    currentRound: room.currentRound,
    me: {
      id: me.id,
      name: me.name,
      isAdmin: me.isAdmin,
      totalEarnings: me.totalEarnings,
    },
    players,
  };

  if (room.phase === 'WRITING_PROBLEMS' && rs) {
    const myProblem = rs.problems[playerId];
    state.problemPhase = {
      myDraft: myProblem?.draft ?? '',
      myText: myProblem?.text ?? '',
      submitted: Boolean(myProblem?.submitted),
    };
  }

  if (room.phase === 'WRITING_RESTRICTIONS' && rs) {
    const assignedProblemId = rs.problemAssignmentByPlayer[playerId];
    const assignedProblem = Object.values(rs.problems).find((p) => p.id === assignedProblemId);
    const myRestriction = rs.restrictions[playerId];
    state.restrictionPhase = {
      assignedProblemText: assignedProblem?.text ?? '',
      myDraft: myRestriction?.draft ?? '',
      myText: myRestriction?.text ?? '',
      submitted: Boolean(myRestriction?.submitted),
    };
  }

  if (room.phase === 'DESIGNING_POSTERS' && rs) {
    const combo = rs.comboAssignmentByPlayer[playerId];
    const assignedProblem = Object.values(rs.problems).find((p) => p.id === combo?.problemId);
    const assignedRestriction = Object.values(rs.restrictions).find(
      (r) => r.id === combo?.restrictionId
    );
    const poster = rs.posters[playerId];
    state.designPhase = {
      assignedProblemText: assignedProblem?.text ?? '',
      assignedRestrictionText: assignedRestriction?.text ?? '',
      poster: {
        imageData: poster?.imageData ?? '',
        title: poster?.title ?? '',
        slogan: poster?.slogan ?? '',
        description: poster?.description ?? '',
        submitted: Boolean(poster?.submitted),
      },
    };
  }

  if (room.phase === 'PRESENTING' && rs) {
    const idx = Math.min(rs.currentPresentationIndex, Math.max(0, rs.presentationOrder.length - 1));
    const currentPresenterId = rs.presentationOrder[idx] ?? '';
    const currentPresenterName = room.players[currentPresenterId]?.name ?? 'Inventor';
    const presentedPosters: ClientPosterView[] = rs.presentationOrder
      .slice(0, idx + 1)
      .map((designerId) => {
        const poster = rs.posters[designerId];
        return {
          designerId,
          designerName: room.players[designerId]?.name ?? 'Inventor',
          title: poster?.title ?? 'Producto',
          slogan: poster?.slogan ?? '',
          description: poster?.description ?? '',
          imageData: poster?.imageData ?? '',
        };
      });

    state.presentationPhase = {
      currentIndex: idx,
      totalCount: rs.presentationOrder.length,
      currentPresenterId,
      currentPresenterName,
      presentedPosters,
    };
  }

  if (room.phase === 'INVESTING' && rs) {
    const products: ClientPosterView[] = (
      rs.presentationOrder.length > 0 ? rs.presentationOrder : room.playerOrder
    ).map((designerId) => {
      const poster = rs.posters[designerId];
      return {
        designerId,
        designerName: room.players[designerId]?.name ?? 'Inventor',
        title: poster?.title ?? 'Producto',
        slogan: poster?.slogan ?? '',
        description: poster?.description ?? '',
        imageData: poster?.imageData ?? '',
      };
    });

    const myAlloc = rs.investments[playerId];
    state.investingPhase = {
      initialBudget: room.config.initialBudget,
      products,
      myAllocations: myAlloc?.allocations ?? {},
      confirmed: Boolean(myAlloc?.confirmed),
    };
  }

  if (room.phase === 'ROUND_RESULTS' && rs) {
    const topAmount = rs.results.length > 0 ? rs.results[0].totalRaised : 0;
    const winnerIds = rs.results.filter((r) => r.isWinner).map((r) => r.designerId);
    state.roundResultsPhase = {
      roundNumber: rs.roundNumber,
      results: rs.results,
      winnerIds,
      topAmount,
    };
  }

  if (room.phase === 'FINAL_RESULTS') {
    const standings = [...players].sort((a, b) => b.totalEarnings - a.totalEarnings);
    const topTotalEarnings = standings.length > 0 ? standings[0].totalEarnings : 0;
    const overallWinnerIds = standings
      .filter((p) => p.totalEarnings === topTotalEarnings)
      .map((p) => p.id);

    state.finalResultsPhase = {
      overallWinnerIds,
      topTotalEarnings,
      standings,
      roundHistory: room.roundHistory,
    };
  }

  return state;
}
