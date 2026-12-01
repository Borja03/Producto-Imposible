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

export function formatMoney(amount: number, lang: 'es' | 'en' = 'es'): string {
  if (lang === 'en') {
    return `€${amount.toLocaleString('en-US')}`;
  }
  return `${amount.toLocaleString('es-ES')} €`;
}
