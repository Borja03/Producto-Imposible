export type GamePhase =
  | 'LOBBY'
  | 'WRITING_PROBLEMS'
  | 'WRITING_RESTRICTIONS'
  | 'DESIGNING_POSTERS'
  | 'PRESENTING'
  | 'INVESTING'
  | 'ROUND_RESULTS'
  | 'FINAL_RESULTS';

export interface GameConfig {
  rounds: number;
  problemTimeSec: number;
  restrictionTimeSec: number;
  designTimeSec: number;
  presentationTimeSec: number;
  investingTimeSec: number;
  initialBudget: number;
  minPlayers: number;
  maxTextLength: number;
}

export interface Player {
  id: string;
  token: string;
  name: string;
  socketId: string | null;
  connected: boolean;
  isAdmin: boolean;
  totalEarnings: number;
  joinedAt: number;
}

export interface ProblemEntry {
  id: string;
  authorId: string;
  text: string;
  draft: string;
  submitted: boolean;
}

export interface RestrictionEntry {
  id: string;
  problemId: string;
  authorId: string;
  text: string;
  draft: string;
  submitted: boolean;
}

export interface PosterData {
  designerId: string;
  problemId: string;
  restrictionId: string;
  imageData: string;
  title: string;
  slogan: string;
  description: string;
  submitted: boolean;
  updatedAt: number;
}

export interface InvestmentAllocation {
  investorId: string;
  allocations: Record<string, number>;
  confirmed: boolean;
  confirmedAt: number | null;
}

export interface RoundProductResult {
  designerId: string;
  designerName: string;
  title: string;
  slogan: string;
  description: string;
  imageData: string;
  totalRaised: number;
  isWinner: boolean;
  investors: Array<{
    investorId: string;
    investorName: string;
    amount: number;
  }>;
  problemText: string;
  problemAuthorId: string;
  problemAuthorName: string;
  restrictionText: string;
  restrictionAuthorId: string;
  restrictionAuthorName: string;
}

export interface CompletedRoundSummary {
  roundNumber: number;
  winnerIds: string[];
  winnerNames: string[];
  topAmount: number;
  results: RoundProductResult[];
}

export interface RoundState {
  roundNumber: number;
  problems: Record<string, ProblemEntry>;
  problemAssignmentByPlayer: Record<string, string>;
  restrictions: Record<string, RestrictionEntry>;
  comboAssignmentByPlayer: Record<string, { problemId: string; restrictionId: string }>;
  posters: Record<string, PosterData>;
  presentationOrder: string[];
  currentPresentationIndex: number;
  investments: Record<string, InvestmentAllocation>;
  results: RoundProductResult[];
}

export interface Room {
  code: string;
  createdAt: number;
  updatedAt: number;
  phase: GamePhase;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  config: GameConfig;
  players: Record<string, Player>;
  playerOrder: string[];
  currentRound: number;
  roundState: RoundState | null;
  roundHistory: CompletedRoundSummary[];
}

export interface PublicPlayer {
  id: string;
  name: string;
  connected: boolean;
  isAdmin: boolean;
  totalEarnings: number;
  hasSubmitted?: boolean;
}

export interface ClientPosterView {
  designerId: string;
  designerName: string;
  title: string;
  slogan: string;
  description: string;
  imageData: string;
}

export interface ClientRoomState {
  code: string;
  phase: GamePhase;
  serverNow: number;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  config: GameConfig;
  currentRound: number;
  me: {
    id: string;
    name: string;
    isAdmin: boolean;
    totalEarnings: number;
  };
  players: PublicPlayer[];
  problemPhase?: {
    myDraft: string;
    myText: string;
    submitted: boolean;
  };
  restrictionPhase?: {
    assignedProblemText: string;
    myDraft: string;
    myText: string;
    submitted: boolean;
  };
  designPhase?: {
    assignedProblemText: string;
    assignedRestrictionText: string;
    poster: {
      imageData: string;
      title: string;
      slogan: string;
      description: string;
      submitted: boolean;
    };
  };
  presentationPhase?: {
    currentIndex: number;
    totalCount: number;
    currentPresenterId: string;
    currentPresenterName: string;
    presentedPosters: ClientPosterView[];
  };
  investingPhase?: {
    initialBudget: number;
    products: ClientPosterView[];
    myAllocations: Record<string, number>;
    confirmed: boolean;
  };
  roundResultsPhase?: {
    roundNumber: number;
    results: RoundProductResult[];
    winnerIds: string[];
    topAmount: number;
  };
  finalResultsPhase?: {
    overallWinnerIds: string[];
    topTotalEarnings: number;
    standings: PublicPlayer[];
    roundHistory: CompletedRoundSummary[];
  };
}
