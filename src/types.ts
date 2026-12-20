export type Direction = 'N' | 'E' | 'S' | 'W';

export type CommandType = 'forward' | 'left' | 'right' | 'repeat' | 'if' | 'stop';

export type ConditionType = 'path_clear' | 'obstacle_ahead' | 'edge_ahead' | 'at_goal';

export type DifficultyLevel = 1 | 2 | 3;

export type AppView = 'lab' | 'debug' | 'poll' | 'teacher';

export type ActivityStatus = 'waiting' | 'running' | 'paused' | 'ended';

export type ClassroomMode = 'competitive' | 'collaborative';

export type TimerDuration = 60 | 120 | 180 | 300;

export type HelpLevel = 'small' | 'big' | 'explain_error';

export type ExecutionOutcome =
  | 'running'
  | 'success'
  | 'collision'
  | 'out_of_bounds'
  | 'stopped_early'
  | 'incomplete'
  | 'max_steps';

export type ErrorCategory =
  | 'sudar'
  | 'rub'
  | 'nedovrseno'
  | 'prerani_stop'
  | 'petlja'
  | 'none';

export interface GridPoint {
  x: number;
  y: number;
}

export interface CommandBlock {
  id: string;
  type: CommandType;
  count?: number;
  condition?: ConditionType;
  children?: CommandBlock[];
}

export interface Challenge {
  id: string;
  title: string;
  level: DifficultyLevel;
  gradeLabel: string;
  description: string;
  goalText: string;
  rows: number;
  cols: number;
  start: GridPoint;
  startDirection: Direction;
  goal: GridPoint;
  obstacles: GridPoint[];
  availableCommands: CommandType[];
  optimalBlocks: number;
  maxSteps: number;
  hints: {
    small: string;
    big: string;
  };
}

export interface DebugChallenge extends Challenge {
  bugType: 'order' | 'missing' | 'extra' | 'loop' | 'condition';
  bugTypeLabel: string;
  bugDescription: string;
  buggyProgram: CommandBlock[];
  postFixExplanation: string;
  solutionHint: string;
}

export interface ExecutionStep {
  stepIndex: number;
  x: number;
  y: number;
  direction: Direction;
  activeBlockIds: string[];
  executedSteps: number;
  trail: GridPoint[];
  message: string;
  outcome: ExecutionOutcome;
  errorCategory: ErrorCategory;
  soundEvent?: 'step' | 'turn' | 'error' | 'success';
  conditionResult?: boolean;
}

export interface ExecutionResult {
  steps: ExecutionStep[];
  finalOutcome: ExecutionOutcome;
  errorCategory: ErrorCategory;
  executedSteps: number;
  commandCount: number;
  finalMessage: string;
  finalPosition: GridPoint;
  finalDirection: Direction;
}

export interface ScoreBreakdown {
  correctnessPoints: number;
  efficiencyPoints: number;
  speedPoints: number;
  totalPoints: number;
  explanation: string;
}

export interface StudentSession {
  id: string;
  name: string;
  grade: 5 | 6 | 7 | 8;
  joinedAt: string;
}

export interface ReflectionEntry {
  challengeId: string;
  challengeTitle: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  learned: string;
  improve: string;
  createdAt: string;
}

export interface StudentAward {
  id: string;
  title: string;
  description: string;
  studentId: string;
  studentName: string;
  assignedAt: string;
}

export interface StudentRecord {
  studentId: string;
  name: string;
  grade: 5 | 6 | 7 | 8;
  status: 'aktivan' | 'rješava' | 'završio' | 'treba_pomoć';
  currentChallengeId: string;
  currentChallengeTitle: string;
  difficulty: DifficultyLevel;
  attempts: number;
  executedSteps: number;
  commandCount: number;
  score: number;
  bestTimeSec: number | null;
  completedChallenges: string[];
  debugCompleted: string[];
  helpRequested: boolean;
  helpResolved: boolean;
  helpRequestedAt: string | null;
  lastAlgorithm: CommandBlock[];
  lastError: ErrorCategory;
  isDemo: boolean;
  updatedAt: string;
  reflections: ReflectionEntry[];
}

export interface PollOption {
  id: string;
  label: string;
}

export interface PollState {
  id: string;
  question: string;
  gridRows: number;
  gridCols: number;
  start: GridPoint;
  startDirection: Direction;
  goal: GridPoint;
  obstacles: GridPoint[];
  program: CommandBlock[];
  options: PollOption[];
  correctOptionId: string;
  explanation: string;
  isOpen: boolean;
  revealed: boolean;
  votes: Record<string, string>;
  demoVotes: Record<string, number>;
  updatedAt: string;
}

export interface ClassroomState {
  activityStatus: ActivityStatus;
  timerDuration: TimerDuration;
  timerRemaining: number;
  timerUpdatedAt: number;
  activeChallengeId: string;
  customChallenge: Challenge | null;
  mode: ClassroomMode;
  demoMode: boolean;
  activePoll: PollState | null;
  awards: StudentAward[];
  updatedAt: number;
}

export interface ApiramaInbox {
  submit: (topic: string, payload: Record<string, unknown>) => Promise<unknown>;
  count: (topic: string) => Promise<number>;
  isOwner: () => Promise<boolean>;
  list: (topic: string) => Promise<Array<{ id?: string; payload?: Record<string, unknown>; data?: Record<string, unknown>; createdAt?: string }>>;
}

export interface ApiramaAI {
  chat: (args: { prompt: string; system?: string }) => Promise<string | { text?: string; message?: string; content?: string }>;
}

export interface ApiramaGlobal {
  inbox?: ApiramaInbox;
  ai?: ApiramaAI;
}

declare global {
  interface Window {
    apirama?: ApiramaGlobal;
  }
}
