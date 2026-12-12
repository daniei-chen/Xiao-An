export type Difficulty = 'easy' | 'medium' | 'hard';
export type KeypadOrder = 'asc' | 'desc' | 'shuffle';
export type ThemeMode = 'system' | 'light' | 'dark';
export type AccentColorId = 'blue' | 'emerald' | 'amber' | 'violet';
export type FontScaleMode = 'normal' | 'large';
export type FsrsRating = 1 | 2 | 3 | 4;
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
  | 'shenlun'
  | 'theory'
  | 'judgment'
  | 'common_sense';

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
  | 'mix_growth'
  | 'inter_year_growth'
  | 'inter_year_base'
  | 'base_sum'
  | 'base_diff'
  | 'growth_sum'
  | 'ratio_growth_calc'
  | 'multiple_cur'
  | 'multiple_base'
  | 'current_avg'
  | 'base_avg'
  | 'avg_diff'
  | 'contrib_rate'
  | 'pull_growth'
  | 'net_export'
  | 'annual_incr'
  | 'cum_single'
  | 'unit_conv';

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
  graphicReasoning?: import('./judgment.js').GraphicReasoningQuestion;
  spatialQuestion?: import('./spatialEngine.js').SpatialQuestion;
  answerType: 'numeric' | 'text' | 'choice';
  expectedValue: number | string;
  unit?: string;
  tolerancePercent?: number; // e.g. 3 for ±3%, 0 for exact
  minAbsTolerance?: number;
  allowNegative?: boolean;
  options?: QuestionOption[];
  hints?: string[];
  formula: string;
  explanation: string;
}

export interface GradeResult {
  correct: boolean;
  userAnswer: string;
  expectedDisplay: string;
  deviationPercent: number | null;
  absError?: number | null;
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
  /** Comparable condition metadata so speed comparisons only match apples-to-apples */
  difficulty?: Difficulty;
  toleranceScale?: 'strict' | 'standard' | 'relaxed';
  answerMode?: AnswerInputMode;
  evaluationKind?: 'objective' | 'self_rated';
}

export type MistakeCauseTag = '看错时间/单位' | '公式记混' | '估算偏差' | '语境误判' | '粗心笔误'
  | '词义不清' | '搭配对象' | '程度轻重' | '感情色彩' | '漏看关联线索'
  | '关系方向' | '关系层级' | '必要条件' | '对应不完整' | '漏看限定条件'
  | '概念混淆' | '条件遗漏' | '时间节点' | '原文表述';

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
  /** Marks that a mastered mistake intentionally dropped its heavy questionSnapshot to save sync space. */
  snapshotCompacted?: boolean;
  causeTag?: MistakeCauseTag;
  reviewCount?: number;
  /** Most recent scheduled review round applied to this mistake. */
  lastRetryId?: string;
  lastRetryAt?: number;
  reviewUpdatedAt?: number;
  nextReviewAt?: number;
  transferAttempts?: { questionId: string; answeredAt: number; correct: boolean }[];
  /** A correct answer explicitly kept for a later confidence check. */
  uncertain?: boolean;
  /** User-written考场防坑口诀 for quick active recall. */
  userMnemonic?: string;
  /** Consecutive confident correct review passes; reaches 3 for automatic desensitization. */
  desensitizedStreak?: number;
  /** Accumulated wrong count; reaches 3 to trigger red-card mnemonic lock. */
  wrongCount?: number;
  /** Explicitly dismissed auto-generated draft card suggestion. */
  autoCardDismissed?: boolean;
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
  /** Verbatim attributed dictionary senses, separate from learning notes. */
  dictionaryExcerpts?: string[];
  examTip?: string;
  tone?: '褒义' | '贬义' | '中性';
  extraGroups?: number[];
  /** Optional rich memory fields for personal/curated study cards */
  collocation?: string;
  distinction?: string;
  exampleSentence?: string;
  sourceRefs?: import('./contentReview.js').ContentSource[];
  review?: import('./contentReview.js').ContentReview;
  /** Explicit comparisons avoid treating an editorial batch as a synonym group. */
  relatedWords?: string[];
  isCustom?: boolean;
  createdAt?: number;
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
  /** Factual recall breakdown separating objective quiz vs hint vs card self-rating */
  independentCorrectCount?: number;
  hintCorrectCount?: number;
  selfRatedCount?: number;
}

export interface PoliticalTheoryQuiz {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface PoliticalTheoryCard {
  id: string;
  dayTag: string;
  scope: '基础概念' | '近期文件' | '安徽补充';
  title: string;
  sourceName: string;
  sourceDate: string;
  sourceLocation: string;
  auditStatus: '已核验' | '待复核';
  updatedAt: string;
  originalQuote: string;
  plainExplain: string;
  keyDistinction: {
    title: string;
    leftLabel: string;
    leftText: string;
    rightLabel: string;
    rightText: string;
  };
  quizzes: PoliticalTheoryQuiz[];
}

export interface TheoryMemoryState {
  cardId: string;
  readCount: number;
  lastReadAt: number;
  saved?: boolean;
  quizPassed?: boolean;
  nextReviewAt?: number;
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

export interface LastActivityHint {
  view:
    | 'basic_calc'
    | 'data_analysis'
    | 'one_table'
    | 'idioms'
    | 'theory'
    | 'shenlun'
    | 'number_series'
    | 'judgment'
    | 'common_sense'
    | 'quant_templates'
    | 'micro_mock'
    | 'genesis_lab'
    | 'cognitive_radar';
  subType?: string;
  label: string;
  timestamp: number;
}

export interface FsrsCardState {
  cardId: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  lastReviewAt: number;
  dueAt: number;
}

export interface CustomClozeNote {
  id: string;
  title: string;
  rawText: string;
  createdAt: number;
  updatedAt: number;
}

export interface CustomMemoryCard {
  id: string;
  front: string;
  back: string;
  tag: string;
  deck?: string;
  mnemonic?: string;
  starred?: boolean;
  source?: string;
  createdAt: number;
  updatedAt: number;
}

export interface DailyReminderPref {
  enabled: boolean;
  hour: number;
  minute: number;
}

export interface AuxiliaryDrillPrefs {
  fastFlow?: boolean;
  paceSec?: number;
  timedSec?: number;
  readingDensity?: 'compact' | 'comfort' | 'large';
  oledBlack?: boolean;
  dailyGoalQuestions?: number;
  sprintMode?: boolean;
  dailyComboMinutes?: 5 | 10 | 15;
  oneHandMode?: boolean;
  warmPaper?: boolean;
  bedtimeAudioMode?: boolean;
}

export interface ReflexSprintBestStats {
  bestScore: number;
  bestStreak: number;
  bestAccuracy: number;
  avgMs: number;
  totalRuns: number;
  updatedAt: number;
}

export interface AuxiliaryStudyState {
  shenlunFormatPassedIds?: string[];
  shenlunWorkshopDrafts?: Record<string, string>;
  lectureBookmarks?: string[];
  lectureWeakIds?: string[];
  cheatsheetPins?: string[];
  microSeenIds?: string[];
  onboardingDone?: boolean;
  drillPrefs?: AuxiliaryDrillPrefs;
  customMemoryCards?: CustomMemoryCard[];
  dailyReminder?: DailyReminderPref;
  reflexSprintBest?: ReflexSprintBestStats;
  updatedAt?: number;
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
  dailyMinutesBudget?: 3 | 5 | 10;
  lastActivity?: LastActivityHint;
  accentColor?: AccentColorId;
  fontScale?: FontScaleMode;
  fsrsDesiredRetention?: 0.85 | 0.9 | 0.95;
}

export interface UserProfile {
  nickname: string;
  /** Compressed base64 data URL (e.g. 200x200 JPEG) or preset URL synced across devices */
  avatarUrl?: string;
  avatarPreset?: string;
  authProvider?: 'local' | 'account' | 'wechat';
  accountUsername?: string;
  wechatBound?: boolean;
  updatedAt?: number;
}

export interface LectureTopicProgress {
  topicId: string;
  revealedCount: number;
  totalBlanks: number;
  lastStudiedAt: number;
  mastered?: boolean;
}

export type PlanTimePeriod = 'none' | 'dawn' | 'morning' | 'afternoon' | 'evening';
export type PlanSubjectKey = 'quant' | 'verbal' | 'theory' | 'shenlun' | 'review' | 'custom';

export interface PlanTodoItem {
  id: string;
  title: string;
  subject: PlanSubjectKey;
  mins: number;
  period: PlanTimePeriod;
  startTime: string;
  endTime?: string;
  customTag?: string;
  date: string;
  done: boolean;
  updatedAt: number;
  deleted?: boolean;
  linkedRoute?: string;
}

export interface SyncPayload {
  version: number;
  updatedAt: number;
  /**
   * 删除水位（毫秒）。resetAt = T 表示「T 之前产生的学习数据视为已删除」。
   * 合并时取 max(local, remote) 单调不减，离线设备回传旧包也拉不回去；
   * 缺省或 0 = 从未清空，行为与 v0.0.6 完全一致。
   */
  resetAt?: number;
  profile?: UserProfile;
  preferences: UserPreferences;
  records: PracticeRecord[];
  mistakes: MistakeItem[];
  focusSessions: FocusSession[];
  cognitiveScores: CognitiveScore[];
  mockExams?: MockExamEntry[];
  idiomProgress?: Record<string, IdiomMemoryState>;
  idiomXp?: number;
  idiomBestStreak?: number;
  customIdioms?: IdiomEntry[];
  shenlunSavedIds?: string[];
  shenlunMasteredIds?: string[];
  theoryProgress?: Record<string, TheoryMemoryState>;
  lectureProgress?: Record<string, LectureTopicProgress>;
  planTodos?: PlanTodoItem[];
  fsrsStates?: Record<string, FsrsCardState>;
  customClozeNotes?: CustomClozeNote[];
  auxiliaryState?: AuxiliaryStudyState;
  /**
   * 实体删除墓碑（v1.0.0）：记录 `<kind>:<id>` -> 删除时间戳（毫秒），
   * 防止多端同步时已删除的计划、私人记忆卡或错题在另一台设备复活。
   */
  deletedTombstones?: Record<string, number>;
  /** 最近一次主动导出本地备份或 Anki 记忆卡包的时间戳（毫秒），用于 14 天温和备份提醒。 */
  lastBackupExportAt?: number;
  /**
   * 今日任务打卡状态（v0.0.8）。
   *
   * 与 `idiomXp` / `idiomBestStreak` 同类：**没有时间戳、水位管不到**，合并永远取最大。
   * 因此 `clearLocalRecords` 必须保留它——否则用户点一次「清空学习记录」，
   * 60 天坚持归零，且清空后会被云端原样带回来（见 storage.ts 的客户端义务）。
   */
  dailyCheckIn?: DailyCheckInState;
}

/** 今日任务打卡状态。定义在 types 以免 core 模块互相 import 成环。 */
export interface DailyCheckInState {
  /** 累计打卡天数（不归零：断一天不清零）。 */
  streakDays: number;
  /** 最后一次完成任务的本地日期（YYYY-MM-DD）。 */
  lastCheckInDate: string;
  /** 今日已完成题量。 */
  todayDone: number;
}
