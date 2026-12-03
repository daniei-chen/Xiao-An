export type Difficulty = 'easy' | 'medium' | 'hard';
export type KeypadOrder = 'asc' | 'desc' | 'shuffle';
export type ThemeMode = 'light' | 'dark';
export type PresentationMode = 'formula' | 'material';
export type AnswerInputMode = 'fill' | 'choice';
export type NBackLevel = 0 | 1 | 2;

export type ModuleCategory =
  | 'basic_calc'
  | 'data_analysis'
  | 'one_table'
  | 'number_series'
  | 'cognitive'
  | 'idioms'
  | 'shenlun';

export type BasicCalcType =
  | 'two_add_sub'
  | 'make_hundred'
  | 'three_add'
  | 'three_sub'
  | 'three_add_sub'
  | 'multi_add'
  | 'mixed_add_sub'
  | 'two_mul_one'
  | 'three_mul_one'
  | 'two_mul_11'
  | 'two_mul_15'
  | 'two_mul_two'
  | 'three_div_one'
  | 'three_div_two'
  | 'mul_est'
  | 'five_div_three'
  | 'three_div_four'
  | 'custom'
  | 'random';

export type CustomCalcOp = '+' | '-' | '×' | '÷';

export interface CustomCalcConfig {
  mode: 'standard' | 'power';
  // Standard operation settings
  firstDigits: 1 | 2 | 3 | 4;
  ops: CustomCalcOp[];
  secondMode: 'digits' | 'fixed' | 'range';
  secondDigits: 1 | 2 | 3 | 4;
  fixedSecond: number;
  rangeMin: number;
  rangeMax: number;
  // Power operation settings
  baseMode: 'range' | 'digits';
  baseMin: number;
  baseMax: number;
  baseDigits: 1 | 2;
  powerTypes: ('square' | 'cube')[];
}

export type DataAnalysisType =
  | 'random'
  | 'base_period'
  | 'growth_amount'
  | 'percent_frac'
  | 'growth_compare'
  | 'base_compare'
  | 'cagr'
  | 'frac_lt_one'
  | 'frac_gt_one'
  | 'base_share'
  | 'frac_compare'
  | 'share_diff'
  | 'avg_growth'
  | 'mix_growth';

export type NumberSeriesType =
  | 'basic'
  | 'multi_diff'
  | 'power'
  | 'recurrence'
  | 'factor'
  | 'fraction'
  | 'split'
  | 'alternate'
  | 'graphic'
  | 'periodic';

export type CognitiveGameId =
  | 'schulte'
  | 'rolling_schulte'
  | 'word_spot'
  | 'sudoku'
  | 'guess_number'
  | 'calc_24'
  | 'flash_memory'
  | 'flash_math'
  | 'stroop'
  | 'shape_rotate';

export interface QuestionOption {
  id: string;
  label: string;
  sublabel?: string;
}

export interface GraphicCell {
  label?: string;
  value: string;
  isBlank?: boolean;
}

export interface GraphicDiagram {
  shape: 'grid3x3' | 'circle4' | 'triangle';
  items: GraphicCell[][];
}

export interface MaterialTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface PracticeQuestion {
  id: string;
  category: ModuleCategory;
  subType: string;
  subTypeLabel: string;
  prompt: string;
  subPrompt?: string;
  materialText?: string;
  materialTable?: MaterialTable;
  graphic?: GraphicDiagram;
  answerType: 'numeric' | 'text' | 'choice';
  expectedValue: number | string;
  unit?: string;
  tolerancePercent?: number; // e.g. 3 for ±3%, 0 for exact
  minAbsTolerance?: number;
  allowNegative?: boolean;
  options?: QuestionOption[];
  formula: string;
  explanation: string;
}

export interface GradeResult {
  correct: boolean;
  userAnswer: string;
  expectedDisplay: string;
  deviationPercent: number | null;
}

export interface PracticeRecord {
  id: string;
  timestamp: number;
  category: ModuleCategory;
  subType: string;
  subTypeLabel: string;
  totalCount: number;
  correctCount: number;
  durationMs: number;
  paceGrade?: '优秀' | '良好' | '合格' | '需提速';
}

export interface MistakeItem {
  id: string;
  timestamp: number;
  category: ModuleCategory;
  subType: string;
  subTypeLabel: string;
  prompt: string;
  materialText?: string;
  userAnswer: string;
  expectedAnswer: string;
  formula: string;
  explanation: string;
  mastered: boolean;
  questionSnapshot?: PracticeQuestion;
}

export interface FocusSession {
  id: string;
  timestamp: number;
  presetId: string;
  label: string;
  targetSeconds: number;
  actualSeconds: number;
  completed: boolean;
  note?: string;
}

export interface CognitiveScore {
  id: string;
  gameId: CognitiveGameId;
  gameLabel: string;
  variant?: string;
  timestamp: number;
  score: number;
  metricText: string;
  durationMs: number;
}

export interface IdiomEntry {
  id: string;
  groupIndex: number;
  groupTitle: string;
  subGroup: string;
  word: string;
  explanation: string;
  examTip?: string;
  tone?: '褒义' | '贬义' | '中性';
  extraGroups?: number[];
}

export interface IdiomMemoryState {
  idiomId: string;
  /** 0=未学, 1=初识, 2=熟悉, 3=巩固, 4=牢记, 5=已斩 */
  level: number;
  nextReviewAt: number;
  seenCount: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  lastSeenAt: number;
  slashed?: boolean;
}

export interface MockExamEntry {
  id: string;
  timestamp: number;
  title: string;
  totalScore: number;
  dataAcc?: number;
  logicAcc?: number;
  verbalAcc?: number;
  quantAcc?: number;
  commonAcc?: number;
  note?: string;
}

export interface UserPreferences {
  theme: ThemeMode;
  keypadOrder: KeypadOrder;
  stylusMode: boolean;
  quickFeedback: boolean;
  soundEnabled: boolean;
  serverUrl: string;
  syncKey: string;
  keypadScale: number;
  keypadOffsetX: number;
  targetExamName?: string;
  targetExamDate?: string; // YYYY-MM-DD
  toleranceScale?: 'strict' | 'standard' | 'relaxed';
}

export interface SyncPayload {
  version: number;
  updatedAt: number;
  preferences: UserPreferences;
  records: PracticeRecord[];
  mistakes: MistakeItem[];
  focusSessions: FocusSession[];
  cognitiveScores: CognitiveScore[];
  mockExams?: MockExamEntry[];
  idiomProgress?: Record<string, IdiomMemoryState>;
  idiomXp?: number;
  idiomBestStreak?: number;
  shenlunSavedIds?: string[];
  shenlunMasteredIds?: string[];
}
