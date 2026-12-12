import { classifyMistakeMasteryState, computeExamPhaseStrategy } from './v080CoachEngine.js';
import {
  AuxiliaryDrillPrefs,
  CustomMemoryCard,
  MistakeItem,
  ModuleCategory,
  SyncPayload,
  UserPreferences,
} from './types.js';

export interface ErrataPatchItem {
  questionId: string;
  moduleTitle?: string;
  correctionNote: string;
  updatedExplanation?: string;
  verifiedSource?: string;
  updatedAt: number;
  publishedBy?: string;
}

export interface DiagnosticReportInput {
  appVersion: string;
  versionCode?: number;
  platform?: string;
  viewport?: string;
  scope?: string;
  errorMessage?: string;
  syncStatus?: string;
  stats?: {
    records?: number;
    mistakes?: number;
    cards?: number;
  };
  recentErrors?: Array<{ scope?: string; message?: string; at?: number }>;
  createdAt?: number;
}

export interface SanitizedDiagnosticReport {
  appVersion: string;
  versionCode?: number;
  platform: string;
  viewport: string;
  scope: string;
  errorMessage: string;
  syncStatus: string;
  stats: {
    records: number;
    mistakes: number;
    cards: number;
  };
  recentErrors: Array<{ scope: string; message: string; at: number }>;
  createdAt: number;
}

export interface OnboardingSetupInput {
  examName?: string;
  examDate?: string;
  dailyMinutes?: 5 | 10 | 15;
  dailyGoalQuestions?: number;
  seedStarterCards?: boolean;
  existingCards?: CustomMemoryCard[];
  now?: number;
}

export interface OnboardingSetupResult {
  preferencesPatch: Partial<UserPreferences>;
  drillPrefsPatch: Partial<AuxiliaryDrillPrefs>;
  starterCardsToAdd: CustomMemoryCard[];
  firstSteps: Array<{ id: string; title: string; route: 'verbal_micro' | 'data_analysis' | 'shenlun' }>;
}

export interface StudyReportCardData {
  totalAnswered: number;
  accuracyPct: number;
  streakDays: number;
  todayDone: number;
  desensitizedMistakes: number;
  activeMistakes: number;
  customCardCount: number;
  strongestSubject: string;
  targetExamName: string;
  daysLeft: number | null;
  phaseLabel: string;
  encouragement: string;
}

const ERRATA_PATCH_LIMIT = 200;

const SUBJECT_NAMES: Record<ModuleCategory, string> = {
  idioms: '言语理解',
  judgment: '判断推理',
  common_sense: '常识判断',
  theory: '政治理论',
  shenlun: '申论写作',
  data_analysis: '资料分析',
  basic_calc: '基础速算',
  one_table: '一表通算',
  number_series: '数字推理',
  cognitive: '认知训练',
};

/** 10 张新用户精选起步记忆卡（覆盖五大高频刚需模块，法条均附现行条文依据） */
export const STARTER_MEMORY_CARDS: CustomMemoryCard[] = [
  {
    id: 'starter_v090_01',
    front: '成语辨析：{{南辕北辙}} vs {{背道而驰}}',
    back: '【南辕北辙】侧重「自己行动和目的完全相反」（主体只有一个）；【背道而驰】侧重「双方或两者方向完全相反，彼此相违背」（常有对比对象）。',
    tag: '言语·成语',
    deck: '新用户起步卡包',
    mnemonic: '南辕北辙自己拧自己，背道而驰双方反着走。',
    starred: true,
    source: 'starter_v090',
    createdAt: 1734000000001,
    updatedAt: 1734000000001,
  },
  {
    id: 'starter_v090_02',
    front: '言语排雷：{{绝对化表述}} 与 {{未然偷换已然}}',
    back: '原文为「可能/部分/逐步/拟研究」等温和或未然表述，选项改写成「彻底解决/所有/必然/已全面实施」时，优先判为干扰项。',
    tag: '言语·片段',
    deck: '新用户起步卡包',
    mnemonic: '看到「彻底/所有/必须/已全面」先回原文找缓冲词。',
    source: 'starter_v090',
    createdAt: 1734000000002,
    updatedAt: 1734000000002,
  },
  {
    id: 'starter_v090_03',
    front: '资料高频：{{两期比重差}} 的秒判与估算上限',
    back: '公式：(A/B) × (a - b) / (1 + a)。先比大小定升降（a > b 上升，a < b 下降），再直接用 |a - b| 当绝对值天花板，选比 |a - b| 更小的那一项！',
    tag: '资料·公式',
    deck: '新用户起步卡包',
    mnemonic: '先看 a 减 b 定方向，差值一定小于 |a - b|。',
    starred: true,
    source: 'starter_v090',
    createdAt: 1734000000003,
    updatedAt: 1734000000003,
  },
  {
    id: 'starter_v090_04',
    front: '资料高频：{{隔年增长率}} 公式',
    back: 'r_隔 = r₁ + r₂ + r₁ × r₂。若两期增速均较小（如 10% 以内），乘积项约为微调正数；注意看清「增长了」与「增长率提高/回落百分点」。',
    tag: '资料·公式',
    deck: '新用户起步卡包',
    mnemonic: '隔年 = 两年增速之和 + 两增速乘积。',
    source: 'starter_v090',
    createdAt: 1734000000004,
    updatedAt: 1734000000004,
  },
  {
    id: 'starter_v090_05',
    front: '判断口诀：{{肯前必肯后，否后必否前}}',
    back: '「只有 A 才 B」→ B => A；「如果 A 那么 B」→ A => B；「除非 A 否则不 B」→ B => A。肯后、否前不能推出确定结论。',
    tag: '判断·翻译',
    deck: '新用户起步卡包',
    mnemonic: '「只有才」后推前，「只要就」前推后；否后才能否前。',
    starred: true,
    source: 'starter_v090',
    createdAt: 1734000000005,
    updatedAt: 1734000000005,
  },
  {
    id: 'starter_v090_06',
    front: '图推五秒看：{{面数量 / 笔画数 / 对称性 / 线与点}}',
    back: '元素凌乱优先看对称与曲直，多封闭区间数面数或最大面形状，出现日字/田字/端点外露优先查「一笔画（奇点数 = 0 或 2）」。',
    tag: '判断·图推',
    deck: '新用户起步卡包',
    mnemonic: '乱看属性封闭数，奇点零二一笔画。',
    source: 'starter_v090',
    createdAt: 1734000000006,
    updatedAt: 1734000000006,
  },
  {
    id: 'starter_v090_07',
    front: '宪法高频：谁有权 {{修改宪法}} 与 {{解释宪法和法律}}？',
    back: '修改宪法仅限「全国人民代表大会」（全体代表 2/3 以上多数通过）；解释宪法与解释法律专属「全国人民代表大会常务委员会」。依据：《宪法》第62条、第64条、第67条。',
    tag: '常识·法律',
    deck: '新用户起步卡包',
    mnemonic: '修宪仅全国人大，释宪释法找常委会。',
    source: 'starter_v090',
    createdAt: 1734000000007,
    updatedAt: 1734000000007,
  },
  {
    id: 'starter_v090_08',
    front: '行政复议 vs 行政诉讼起诉期限（重要修订）',
    back: '一般申请行政复议期限为知道或应当知道行政行为之日起「60日」（《行政复议法》第20条）；直接提起行政诉讼一般为知道或者应当知道作出行政行为之日起「6个月」（《行政诉讼法》第46条）。',
    tag: '常识·法律',
    deck: '新用户起步卡包',
    mnemonic: '复议一般六十日，直诉一般六个月。',
    source: 'starter_v090',
    createdAt: 1734000000008,
    updatedAt: 1734000000008,
  },
  {
    id: 'starter_v090_09',
    front: '申论规范词：材料说「办证跑四个部门填八张表」怎么转译？',
    back: '标准采分词：「政务服务流程繁琐、跨部门协同不足（信息孤岛）」→ 对应对策：「推进“高效办成一件事”集成化改革，打通数据壁垒、减环节减材料」。',
    tag: '申论·规范词',
    deck: '新用户起步卡包',
    mnemonic: '多头跑 = 协同不畅，合窗办 = 高效办成一件事。',
    source: 'starter_v090',
    createdAt: 1734000000009,
    updatedAt: 1734000000009,
  },
  {
    id: 'starter_v090_10',
    front: '公文硬规矩：{{成文日期}} 与 {{请示 vs 报告结尾}}',
    back: '成文日期一律用阿拉伯数字（如 2026年12月12日），不写汉字或斜杠；「报告」结尾用「特此报告，请审阅」（不可夹带请示），「请示」用「妥否，请批示」（坚持一文一事）。',
    tag: '申论·公文',
    deck: '新用户起步卡包',
    mnemonic: '日期写数字，一文一请示。',
    source: 'starter_v090',
    createdAt: 1734000000010,
    updatedAt: 1734000000010,
  },
];

/** 判断是否应当为纯新用户弹出 30 秒极简引导（已有做题记录/错题/卡片或已跳过则不再打扰） */
export function shouldPromptOnboarding(payload: SyncPayload | null | undefined): boolean {
  if (!payload) return false;
  if (payload.auxiliaryState?.onboardingDone) return false;
  const hasRecords = Array.isArray(payload.records) && payload.records.length > 0;
  const hasMistakes = Array.isArray(payload.mistakes) && payload.mistakes.length > 0;
  const hasCards = Array.isArray(payload.auxiliaryState?.customMemoryCards) && payload.auxiliaryState.customMemoryCards.length > 0;
  return !hasRecords && !hasMistakes && !hasCards;
}

/** 根据新用户 30 秒建档选择生成偏好补丁与起步记忆卡（不覆盖已有同 ID 卡片） */
export function buildOnboardingSetupPatch(input: OnboardingSetupInput): OnboardingSetupResult {
  const now = Number.isFinite(input.now) ? Number(input.now) : Date.now();
  const dailyMinutes: 5 | 10 | 15 = input.dailyMinutes === 10 || input.dailyMinutes === 15 ? input.dailyMinutes : 5;
  const budgetMap: Record<5 | 10 | 15, 3 | 5 | 10> = { 5: 3, 10: 5, 15: 10 };
  const goalMap: Record<5 | 10 | 15, number> = { 5: 15, 10: 30, 15: 50 };
  const rawGoal = Number(input.dailyGoalQuestions);
  const dailyGoalQuestions = Number.isFinite(rawGoal) && rawGoal >= 5 ? Math.min(200, Math.round(rawGoal)) : goalMap[dailyMinutes];

  const preferencesPatch: Partial<UserPreferences> = {
    dailyMinutesBudget: budgetMap[dailyMinutes],
    ...(input.examName?.trim() ? { targetExamName: input.examName.trim().slice(0, 40) } : {}),
    ...(input.examDate && /^\d{4}-\d{2}-\d{2}$/.test(input.examDate.trim()) ? { targetExamDate: input.examDate.trim() } : {}),
  };

  const drillPrefsPatch: Partial<AuxiliaryDrillPrefs> = {
    dailyComboMinutes: dailyMinutes,
    dailyGoalQuestions,
  };

  const existingIds = new Set((input.existingCards ?? []).map((c) => c.id));
  const starterCardsToAdd: CustomMemoryCard[] = input.seedStarterCards
    ? STARTER_MEMORY_CARDS.filter((c) => !existingIds.has(c.id)).map((c) => ({
        ...c,
        createdAt: now,
        updatedAt: now,
      }))
    : [];

  return {
    preferencesPatch,
    drillPrefsPatch,
    starterCardsToAdd,
    firstSteps: [
      { id: 'step_verbal', title: '1. 先刷 1 组言语逻辑填空 / 高频成语', route: 'verbal_micro' },
      { id: 'step_data', title: '2. 再练 5 题资料 3 秒公式快判', route: 'data_analysis' },
      { id: 'step_shenlun', title: '3. 顺手过 3 句申论规范词转译', route: 'shenlun' },
    ],
  };
}

/** 校验并清洗轻量勘误补丁列表（上限 200 条） */
export function sanitizeErrataPatchList(raw: unknown): ErrataPatchItem[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, ErrataPatchItem>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const questionId = String(obj.questionId ?? '').trim().slice(0, 100);
    const correctionNote = String(obj.correctionNote ?? '').trim().slice(0, 600);
    if (!questionId || !correctionNote) continue;
    const moduleTitle = obj.moduleTitle ? String(obj.moduleTitle).trim().slice(0, 80) : undefined;
    const updatedExplanation = obj.updatedExplanation ? String(obj.updatedExplanation).trim().slice(0, 1200) : undefined;
    const verifiedSource = obj.verifiedSource ? String(obj.verifiedSource).trim().slice(0, 200) : undefined;
    const publishedBy = obj.publishedBy ? String(obj.publishedBy).trim().slice(0, 40) : undefined;
    const updatedAt = Number.isFinite(Number(obj.updatedAt)) ? Number(obj.updatedAt) : Date.now();
    const prev = byId.get(questionId);
    if (!prev || updatedAt >= prev.updatedAt) {
      byId.set(questionId, {
        questionId,
        ...(moduleTitle ? { moduleTitle } : {}),
        correctionNote,
        ...(updatedExplanation ? { updatedExplanation } : {}),
        ...(verifiedSource ? { verifiedSource } : {}),
        updatedAt,
        ...(publishedBy ? { publishedBy } : {}),
      });
    }
  }
  return [...byId.values()]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, ERRATA_PATCH_LIMIT);
}

export function buildErrataPatchMap(list: ErrataPatchItem[]): Record<string, ErrataPatchItem> {
  const map: Record<string, ErrataPatchItem> = {};
  for (const item of sanitizeErrataPatchList(list)) {
    map[item.questionId] = item;
  }
  return map;
}

export function findErrataPatch(
  mapOrList: Record<string, ErrataPatchItem> | ErrataPatchItem[] | null | undefined,
  questionId: string | null | undefined
): ErrataPatchItem | null {
  const key = String(questionId ?? '').trim();
  if (!key || !mapOrList) return null;
  if (Array.isArray(mapOrList)) {
    return mapOrList.find((item) => item.questionId === key) ?? null;
  }
  return mapOrList[key] ?? null;
}

function scrubSensitiveText(raw: string, maxLen = 240): string {
  const cleaned = String(raw || '')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/=]+/gi, 'Bearer [REDACTED]')
    .replace(/(token|password|passwd|secret|syncKey|inviteCode)\s*[:=]\s*[^\s,;'"&]+/gi, '$1=[REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
    .replace(/\b1[3-9]\d{9}\b/g, '[PHONE]')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLen);
}

/** 构造脱敏诊断快照（严禁携带账号密码、Bearer Token、邮箱、手机号与个人学习笔记） */
export function buildSanitizedDiagnosticReport(input: DiagnosticReportInput): SanitizedDiagnosticReport {
  const createdAt = Number.isFinite(Number(input.createdAt)) ? Number(input.createdAt) : Date.now();
  const recentRaw = Array.isArray(input.recentErrors) ? input.recentErrors : [];
  const recentErrors = recentRaw
    .slice(-5)
    .map((entry) => ({
      scope: scrubSensitiveText(entry?.scope || 'global', 48) || 'global',
      message: scrubSensitiveText(entry?.message || 'unknown_error', 180) || 'unknown_error',
      at: Number.isFinite(Number(entry?.at)) ? Number(entry?.at) : createdAt,
    }));

  return {
    appVersion: scrubSensitiveText(input.appVersion || '0.9.0', 24) || '0.9.0',
    ...(Number.isFinite(Number(input.versionCode)) ? { versionCode: Number(input.versionCode) } : {}),
    platform: scrubSensitiveText(input.platform || 'web', 32) || 'web',
    viewport: scrubSensitiveText(input.viewport || 'unknown', 24) || 'unknown',
    scope: scrubSensitiveText(input.scope || 'app', 48) || 'app',
    errorMessage: scrubSensitiveText(input.errorMessage || 'manual_diagnostic', 240) || 'manual_diagnostic',
    syncStatus: scrubSensitiveText(input.syncStatus || 'idle', 24) || 'idle',
    stats: {
      records: Math.max(0, Math.trunc(Number(input.stats?.records || 0))),
      mistakes: Math.max(0, Math.trunc(Number(input.stats?.mistakes || 0))),
      cards: Math.max(0, Math.trunc(Number(input.stats?.cards || 0))),
    },
    recentErrors,
    createdAt,
  };
}

function escapeAnkiCell(raw: string): string {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/\n+/g, '<br>')
    .trim();
}

/** 将个人记忆卡与错题本导出为标准 Anki Tab 分隔导入包 (.tsv) */
export function exportPersonalAssetsToAnkiTsv(
  cards: CustomMemoryCard[] = [],
  mistakes: MistakeItem[] = []
): string {
  const lines: string[] = [
    '#separator:tab',
    '#html:true',
    '#tags column:3',
  ];

  for (const card of cards) {
    const front = escapeAnkiCell(card.front);
    if (!front) continue;
    const backParts = [escapeAnkiCell(card.back)];
    if (card.mnemonic?.trim()) {
      backParts.push(`防坑口诀：${escapeAnkiCell(card.mnemonic)}`);
    }
    const tagClean = (card.tag || '小岸记忆卡').replace(/\s+/g, '_').replace(/[^\u4e00-\u9fa5A-Za-z0-9_·-]/g, '');
    const deckClean = (card.deck || '').replace(/\s+/g, '_').replace(/[^\u4e00-\u9fa5A-Za-z0-9_·-]/g, '');
    const tags = ['小岸', tagClean, deckClean].filter(Boolean).join(' ');
    lines.push(`${front}\t${backParts.join('<br><br>')}\t${tags}`);
  }

  for (const m of mistakes) {
    const state = classifyMistakeMasteryState(m);
    if (state === 'mastered' || state === 'desensitized') continue;
    const front = escapeAnkiCell(m.prompt);
    if (!front) continue;
    const backParts = [`正确答案：${escapeAnkiCell(m.expectedAnswer)}`];
    if (m.userMnemonic?.trim()) {
      backParts.push(`我的记忆锚：${escapeAnkiCell(m.userMnemonic)}`);
    } else if (m.explanation?.trim()) {
      backParts.push(`解析：${escapeAnkiCell(m.explanation.slice(0, 260))}`);
    }
    const subjTag = (SUBJECT_NAMES[m.category] || m.subTypeLabel || '错题').replace(/\s+/g, '_');
    lines.push(`${front}\t${backParts.join('<br><br>')}\t小岸_错题_${subjTag}`);
  }

  return `${lines.join('\n')}\n`;
}

/** 聚合纯本地「每日/阶段战报图」展示指标 */
export function computeStudyReportCardData(payload: SyncPayload, now = Date.now()): StudyReportCardData {
  const records = payload.records ?? [];
  const mistakes = payload.mistakes ?? [];
  const cards = payload.auxiliaryState?.customMemoryCards ?? [];

  let totalAnswered = 0;
  let totalCorrect = 0;
  const bySubject: Partial<Record<ModuleCategory, { total: number; correct: number }>> = {};

  for (const r of records) {
    const t = Math.max(0, Number(r.totalCount || 0));
    const c = Math.max(0, Number(r.correctCount || 0));
    totalAnswered += t;
    totalCorrect += c;
    const key = r.category;
    const bucket = bySubject[key] ?? { total: 0, correct: 0 };
    bucket.total += t;
    bucket.correct += c;
    bySubject[key] = bucket;
  }

  const accuracyPct = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
  const desensitizedMistakes = mistakes.filter((m) => classifyMistakeMasteryState(m) === 'desensitized').length;
  const activeMistakes = mistakes.filter((m) => {
    const state = classifyMistakeMasteryState(m);
    return state === 'active' || state === 'red_card' || state === 'uncertain';
  }).length;

  let strongestKey: ModuleCategory = 'idioms';
  let bestScore = -1;
  for (const [key, stat] of Object.entries(bySubject) as Array<[ModuleCategory, { total: number; correct: number } | undefined]>) {
    if (!stat || stat.total < 3) continue;
    const rate = stat.correct / stat.total;
    if (rate > bestScore) {
      bestScore = rate;
      strongestKey = key;
    }
  }

  let daysLeft: number | null = null;
  if (payload.preferences?.targetExamDate && /^\d{4}-\d{2}-\d{2}$/.test(payload.preferences.targetExamDate)) {
    const targetMs = Date.parse(`${payload.preferences.targetExamDate}T23:59:59`);
    if (Number.isFinite(targetMs)) {
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      daysLeft = Math.max(0, Math.ceil((targetMs - todayStart.getTime()) / 86400000));
    }
  }

  const strategy = computeExamPhaseStrategy(payload.preferences?.targetExamDate, now);
  const streakDays = Math.max(0, Number(payload.dailyCheckIn?.streakDays || 0));
  const todayDone = Math.max(0, Number(payload.dailyCheckIn?.todayDone || 0));

  let encouragement = '每天五分钟，把碎片时间练成考场条件反射。';
  if (desensitizedMistakes >= 10) {
    encouragement = `已成功脱敏 ${desensitizedMistakes} 道顽固错题，考场遇到同类坑点稳稳避开！`;
  } else if (streakDays >= 7) {
    encouragement = `连续 ${streakDays} 天稳步打卡，节奏比突发冲刺更决定上线。`;
  } else if (totalAnswered >= 100) {
    encouragement = `累计精练 ${totalAnswered} 题，正确率 ${accuracyPct}%，继续按考期节奏推进。`;
  }

  return {
    totalAnswered,
    accuracyPct,
    streakDays,
    todayDone,
    desensitizedMistakes,
    activeMistakes,
    customCardCount: cards.length,
    strongestSubject: totalAnswered > 0 ? SUBJECT_NAMES[strongestKey] || '综合专项' : '待开启首刷',
    targetExamName: payload.preferences?.targetExamName?.trim() || '目标公考',
    daysLeft,
    phaseLabel: strategy.label,
    encouragement,
  };
}
