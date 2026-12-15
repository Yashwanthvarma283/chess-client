export type MoveClassification =
  | 'book'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface EngineScore {
  type: 'cp' | 'mate';
  value: number;
}

export interface EngineLine {
  multipv: number;
  score: EngineScore;
  winPercentWhite: number;
  evalDisplay: string;
  pvUci: string[];
  pvSan: string[];
}

export interface MoveEvalResult {
  moveSan: string;
  moveUci: string;
  from: string;
  to: string;
  classification: MoveClassification;
  winPercentBefore: number;
  winPercentAfter: number;
  winPercentLoss: number;
  evalBefore: string;
  evalAfter: string;
  bestMoveUci: string;
  bestMoveSan: string;
  bestMoveFrom: string;
  bestMoveTo: string;
  topLines: EngineLine[];
}

export interface PositionAnalysis {
  fen: string;
  depth: number;
  bestMoveUci: string;
  bestMoveSan: string;
  evalDisplay: string;
  winPercentWhite: number;
  lines: EngineLine[];
  isGameOver: boolean;
}

export interface PlayedMoveNode {
  id: string;
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evaluation?: MoveEvalResult;
  isBook?: boolean;
  stepNote?: string;
}

export interface OpeningMoveNode {
  san: string;
  note: string;
  tag?: 'mainline' | 'trap' | 'refutation' | 'sideline';
  children?: OpeningMoveNode[];
}

export interface OpeningLesson {
  id: string;
  eco: string;
  name: string;
  category: 'gambit' | 'e4' | 'd4' | 'flank' | 'defense';
  color: 'w' | 'b';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  keyIdeas: string[];
  trapsToKnow: string[];
  tree: OpeningMoveNode[];
}

export type BoardAction =
  | { type: 'PLAY_MOVE'; move: string; side?: 'w' | 'b' }
  | { type: 'PLAY_MOVES'; moves: string[] }
  | { type: 'GO_BACK'; steps?: number }
  | { type: 'GO_FORWARD'; steps?: number }
  | { type: 'RESET_BOARD' }
  | { type: 'FLIP_BOARD' }
  | { type: 'SHOW_CONTROL_LINES'; focusSquares?: string[] }
  | {
      type: 'DRAW_LINES';
      green?: Array<{ from: string; to: string }>;
      red?: Array<{ from: string; to: string }>;
    }
  | { type: 'CLEAR_LINES' }
  | {
      type: 'SET_SESSION_STRATEGY';
      openingName?: string;
      preferredMoves?: string[];
      styleRule?: string;
      directive?: string;
      botColor?: 'w' | 'b';
    }
  | { type: 'SET_BOT_COLOR'; color: 'w' | 'b' }
  | { type: 'SET_PIECE'; square: string; piece: string | null }
  | { type: 'SET_TURN'; turn: 'w' | 'b' }
  | { type: 'CLEAR_BOARD' }
  | { type: 'LOAD_FEN'; fen: string };

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  fen?: string;
  moveSan?: string;
  actionsExecuted?: string[];
  timestamp: number;
}

export interface TimeControl {
  label: string;
  initialSeconds: number;
  incrementSeconds: number;
}

export interface RoomPlayer {
  id: string;
  name: string;
  color: 'w' | 'b';
  connected: boolean;
}

export interface RoomChatMessage {
  id: string;
  sender: string;
  color?: 'w' | 'b' | 'system';
  text: string;
  timestamp: number;
}

export interface RoomPublicState {
  code: string;
  mode: 'standard' | 'friendly';
  timeControl: TimeControl;
  status: 'waiting' | 'playing' | 'finished';
  fen: string;
  turn: 'w' | 'b';
  moves: Array<{ san: string; uci: string; fen: string; color: 'w' | 'b' }>;
  players: {
    w: RoomPlayer | null;
    b: RoomPlayer | null;
  };
  clocks: {
    wMs: number;
    bMs: number;
  };
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  resultReason: string | null;
  drawOfferBy: 'w' | 'b' | null;
  takebackOfferBy: 'w' | 'b' | null;
  rematchVotes: ('w' | 'b')[];
  chat: RoomChatMessage[];
}

export type GamePhaseGrade =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface PhasePerformance {
  present: boolean;
  startPly?: number;
  endPly?: number;
  whiteAccuracy?: number;
  blackAccuracy?: number;
  whiteGrade?: GamePhaseGrade;
  blackGrade?: GamePhaseGrade;
}

export interface GameReviewResult {
  moves: Array<
    MoveEvalResult & {
      ply: number;
      moveNumber: number;
      color: 'w' | 'b';
      fenBefore: string;
      fenAfter: string;
      phase?: 'opening' | 'middlegame' | 'endgame';
    }
  >;
  whiteAccuracy: number;
  blackAccuracy: number;
  projectedRating?: {
    white: number;
    black: number;
  };
  phases?: {
    opening: PhasePerformance;
    middlegame: PhasePerformance;
    endgame: PhasePerformance;
  };
  summary: {
    white: Record<string, number>;
    black: Record<string, number>;
  };
}

export interface ChessComRatings {
  rapid?: number;
  blitz?: number;
  bullet?: number;
  daily?: number;
}

export interface ChessComProfile {
  username: string;
  displayName?: string;
  avatarUrl?: string;
  title?: string;
  url: string;
  countryCode?: string;
  followers?: number;
  ratings: ChessComRatings;
  connectedAt: number;
  lastSyncedAt?: number;
}

export interface SavedGameReviewSummary {
  whiteAccuracy: number;
  blackAccuracy: number;
  analyzedAt: number;
  blunderCount: number;
  mistakeCount: number;
  inaccuracyCount: number;
  brilliantCount: number;
}

export interface ImportedChessComGame {
  id: string;
  url: string;
  archiveUrl: string;
  endTime: number;
  rated: boolean;
  timeClass: string;
  timeControl: string;
  eco: string;
  openingName: string;
  pgn: string;
  movesSan: string[];
  totalMoves: number;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
  userColor: 'w' | 'b';
  userResult: 'win' | 'loss' | 'draw';
  chesscomAccuracies?: { white?: number; black?: number };
  savedReview?: SavedGameReviewSummary;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  authProvider: 'email' | 'google' | 'both';
  chesscom?: ChessComProfile;
  settings?: Record<string, unknown>;
  createdAt: number;
}

export type GmCoachId = 'magnus' | 'hikaru' | 'vishy' | 'judit' | 'tal';

export interface GmCoachProfile {
  id: GmCoachId;
  name: string;
  shortName: string;
  title: 'GM';
  peakRating: number;
  country: string;
  countryCode: string;
  specialty: string;
  tagline: string;
  styleSummary: string;
  accentHex: string;
  surfaceHex: string;
  voiceConfig: {
    preferredVoiceNames: string[];
    pitch: number;
    rate: number;
  };
}

export type LessonLevelNumber = 1 | 2 | 3 | 4;

export interface LessonStep {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  tag: 'mainline' | 'trap' | 'refutation' | 'sideline';
  title: string;
  explanation: string;
  coachTip: string;
  targetSquares?: string[];
}

export type QuizChallenge =
  | {
      id: string;
      kind: 'play-move';
      prompt: string;
      subPrompt: string;
      fen: string;
      orientation: 'white' | 'black';
      expectedSan: string;
      acceptableSans?: string[];
      fromSquare: string;
      toSquare: string;
      hintText: string;
      successExplanation: string;
      wrongExplanation: string;
    }
  | {
      id: string;
      kind: 'choice';
      prompt: string;
      subPrompt: string;
      fen: string;
      orientation: 'white' | 'black';
      options: string[];
      correctIndex: number;
      hintText: string;
      successExplanation: string;
      wrongExplanation: string;
    };

export interface OpeningLevel {
  level: LessonLevelNumber;
  key: 'foundations' | 'mainline' | 'traps' | 'mastery';
  title: string;
  subtitle: string;
  objective: string;
  /** Ordered sequence of moves taught in this level (from starting position) */
  steps: LessonStep[];
  /** Number of intro moves auto-played or highlighted before the branch focus */
  focusStartPly: number;
  /** Whether the user is prompted to play their color's moves step-by-step */
  drillMode: boolean;
  quiz: QuizChallenge[];
}

export interface OpeningCurriculum {
  lessonId: string;
  levels: [OpeningLevel, OpeningLevel, OpeningLevel, OpeningLevel];
}

export interface LevelProgressRecord {
  lessonCompleted: boolean;
  quizCompleted: boolean;
  bestQuizScore: number;
  quizTotal: number;
  stars: 0 | 1 | 2 | 3;
  updatedAt: number;
}

export interface CurriculumProgressState {
  selectedGmId: GmCoachId;
  voiceEnabled: boolean;
  autoNarrate: boolean;
  voiceRate: number;
  xp: number;
  /** keyed by `${lessonId}:${level}` */
  levels: Record<string, LevelProgressRecord>;
}
