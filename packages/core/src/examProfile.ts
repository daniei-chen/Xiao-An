/**
 * 考试参数表 —— 考试分钟数 / 题量的唯一数据源。
 *
 * 三条设计约束（来自 2026-12-04 的技术裁定，改动前请先读完）：
 *
 * 1. 「不知道」是一等公民：未核的数值填 `null`，并把 `source` 标成 `'待核实'`。
 *    **绝不填区间中值或默认值** —— 「建议 24 分钟」和「建议 30 分钟」对考生是两种节奏，
 *    猜一个数字比空着更危险。`sourced()` 会在模块加载时强制这条不变式：
 *    值非 null 却标「待核实」、或值为 null 却没标「待核实」，都会直接抛错。
 *
 * 2. 预设（FOCUS_PRESETS）与分段流（DEFAULT_EXAM_TIMELINE）的分钟数都从这里派生，
 *    不再各写一份字面量。同一板块两处数字不一致（资料 20 vs 25）在结构上不可能再发生。
 *
 * 3. `hardPreset` 的判据是「该板块的分钟数有明确依据」，不是「是不是主要板块」。
 *    当前只有判断推理（32，陈陈给 30~35 取中）与资料分析（24，陈陈明确给定）为 true。
 *    政治理论 / 常识 / 数量是沿用 v0.0.6 现值，言语只给建议，都不算硬预设。
 *
 * 本模块是纯数据 + 纯函数：不依赖其他 core 模块、不读存储、不做 IO。
 */

/** 板块 id 契约（唯一外键）。`sheet` 只出现在分段流里，不是题型。 */
export type SectionId =
  | 'politics'
  | 'common'
  | 'quant'
  | 'verbal'
  | 'judgment'
  | 'data'
  | 'sheet';

/** 每个数值都必须能说清出处；`'待核实'` 只允许与 `value: null` 同时出现。 */
export type ExamSource = '回忆版已核' | '经验值' | '待核实';

export interface SourcedNumber {
  /** 未核时为 null —— 不允许用区间中值、默认值或 0 顶替。 */
  value: number | null;
  source: ExamSource;
  /** 依据 / 缺什么，供界面与复盘直接展示，不允许留空。 */
  evidence: string;
}

export interface ExamSectionProfile {
  id: SectionId;
  label: string;
  /** 卷面顺序（1 起）。仅在回忆版已核的板块之间有确定含义。 */
  order: number;
  questionCount: SourcedNumber;
  /** 板块级官方时间。整卷只公布总时长，故当前全部待核实。 */
  officialMinutes: SourcedNumber;
  /** 建议用时：分段流与预设都用这个值。 */
  suggestedMinutes: SourcedNumber;
  /** 该板块分钟数是否有明确依据；true 才允许参与「预设 = 分段流」的同源断言。 */
  hardPreset: boolean;
  /** false = 建议用时没有独立依据，不进「合计分钟数」、默认也不进分段流。 */
  available: boolean;
  /** 分段流里的提示语。 */
  tip: string;
}

export interface ExamProfile {
  id: string;
  label: string;
  region: string;
  year: number;
  /** 整卷总时长（真卷基准，独立存在，不参与任何「合计相等」断言）。 */
  officialMinutes: SourcedNumber;
  totalQuestionCount: SourcedNumber;
  sections: ExamSectionProfile[];
  evidence: string;
}

/**
 * 分段流的一段。`minutes` 保持 number（计时器按分钟跑），
 * `available` 缺省视为 true —— 老版本持久化下来的 stages 没有这个字段。
 */
export interface ExamStageItem {
  /**
   * 段 id。取值遵循 `SectionId` 契约（politics|common|quant|verbal|judgment|data|sheet），
   * 类型保持 `string`：apps/web 的 `useFocusTimer` 用 `Map<string, ExamStageItem>` 按 id 查表，
   * 收窄成 `SectionId` 会让那边的 `byId.get(id)` 编译不过（该文件不由本工作线维护）。
   * 合法性由参数表本身保证 —— 分段流只从 `ExamProfile.sections` 派生。
   */
  id: string;
  label: string;
  minutes: number;
  tip: string;
  /** false = 这一段当前不计入合计、也不自动开跑；缺省视为 true（老存档没有这个字段）。 */
  available?: boolean;
}

/**
 * 专注预设。`id` 保留 `data_20` / `logic_35` 这类历史命名（可能是 UI / 持久化 key，
 * 改名无收益只有风险），真实分钟后缀以 `minutes` 为准。
 */
export interface FocusPreset {
  id: string;
  /** 关联板块；番茄钟 / 全真模考为 null。 */
  sectionId: SectionId | null;
  label: string;
  minutes: number;
  /** 题数成为数据 —— 未核时为 null，逻辑不再去读 tag 里的自由文本。 */
  questionCount: number | null;
  hardPreset: boolean;
  /** 预设卡副标题（自由文本，仅用于展示）。 */
  tag: string;
}

function sourced(value: number | null, source: ExamSource, evidence: string): SourcedNumber {
  if ((value === null) !== (source === '待核实')) {
    throw new Error(
      `参数表自相矛盾：value=${String(value)} 却标 source=${source}。` +
        '值为 null 必须标「待核实」，非 null 不得标「待核实」。'
    );
  }
  return { value, source, evidence };
}

const SECTION_UNVERIFIED_EVIDENCE = '整卷只公布总时长，板块间官方时间分配未见卷面依据。';
const QUESTION_UNVERIFIED_EVIDENCE =
  '网友回忆版题号只数到 Q123，板块分界未核；不填 20 / 30 这类区间中值。';

/**
 * 2026 安徽《行测》（网友回忆版）参数表。
 *
 * 已核：政治理论 Q1–Q12 共 12 题（p.2–4 连续）。
 * 未核：其余板块题量、各板块边界、总题量。120 分钟是沿用 v0.0.6 分段流合计的经验值，
 * 不是卷面核出来的 —— 分段流改完是否等于 120 由界面展示差值，不靠压缩板块去凑。
 */
export const ANHUI_2026_EXAM_PROFILE: ExamProfile = {
  id: 'anhui_2026',
  label: '2026 安徽省公务员录用考试《行测》',
  region: '安徽',
  year: 2026,
  officialMinutes: sourced(
    120,
    '经验值',
    '沿用 v0.0.6 分段流合计（10+30+35+25+15+5=120），未经卷面核实。'
  ),
  totalQuestionCount: sourced(
    null,
    '待核实',
    '网友回忆版题号只数到 Q123，总题量与各板块题数均未核完；不填 123 这类半程数字。'
  ),
  sections: [
    {
      id: 'politics',
      label: '政治理论',
      order: 1,
      questionCount: sourced(
        12,
        '回忆版已核',
        '2026 安徽《行测》网友回忆版 p.2–4：Q1–Q12 连续 12 道；其余板块分界未核，不能据此反推。'
      ),
      officialMinutes: sourced(null, '待核实', SECTION_UNVERIFIED_EVIDENCE),
      suggestedMinutes: sourced(
        10,
        '经验值',
        '沿用常识 10 分钟（v0.0.6）；12 道组合判断题约每题 50 秒，无独立依据 → hardPreset=false。'
      ),
      hardPreset: false,
      available: false,
      tip: '12 道组合判断题，先做会做的',
    },
    {
      id: 'common',
      label: '常识判断',
      order: 2,
      questionCount: sourced(null, '待核实', QUESTION_UNVERIFIED_EVIDENCE),
      officialMinutes: sourced(null, '待核实', SECTION_UNVERIFIED_EVIDENCE),
      suggestedMinutes: sourced(10, '经验值', '沿用 v0.0.6 分段流 10 分钟，未经卷面核实。'),
      hardPreset: false,
      available: true,
      tip: '果断不纠结，会即选',
    },
    {
      id: 'verbal',
      label: '言语理解',
      order: 3,
      questionCount: sourced(null, '待核实', QUESTION_UNVERIFIED_EVIDENCE),
      officialMinutes: sourced(null, '待核实', SECTION_UNVERIFIED_EVIDENCE),
      suggestedMinutes: sourced(
        30,
        '经验值',
        '沿用 v0.0.6 分段流 30 分钟；教研明确只给建议、不设硬预设。'
      ),
      hardPreset: false,
      available: true,
      tip: '抓中心句与转折词',
    },
    {
      id: 'judgment',
      label: '判断推理',
      order: 4,
      questionCount: sourced(null, '待核实', QUESTION_UNVERIFIED_EVIDENCE),
      officialMinutes: sourced(null, '待核实', SECTION_UNVERIFIED_EVIDENCE),
      suggestedMinutes: sourced(
        32,
        '经验值',
        '陈陈给出 30~35 分钟，取中 32（区间取中，属经验值而非卷面）；v0.0.6 分段流为 35。'
      ),
      hardPreset: true,
      available: true,
      tip: '图推30秒不出先跳过',
    },
    {
      id: 'data',
      label: '资料分析',
      order: 5,
      questionCount: sourced(null, '待核实', QUESTION_UNVERIFIED_EVIDENCE),
      officialMinutes: sourced(null, '待核实', SECTION_UNVERIFIED_EVIDENCE),
      suggestedMinutes: sourced(
        24,
        '经验值',
        '陈陈明确给定 24 分钟；v0.0.6 分段流为 25、预设为 20 —— 这 5 分钟差就是本轮要治的病灶。'
      ),
      hardPreset: true,
      available: true,
      tip: '高性价比核心，稳拿90%+',
    },
    {
      id: 'quant',
      label: '数量关系',
      order: 6,
      questionCount: sourced(null, '待核实', QUESTION_UNVERIFIED_EVIDENCE),
      officialMinutes: sourced(null, '待核实', SECTION_UNVERIFIED_EVIDENCE),
      suggestedMinutes: sourced(15, '经验值', '沿用 v0.0.6 分段流 15 分钟，未经卷面核实。'),
      hardPreset: false,
      available: true,
      tip: '挑工程/行程/容斥等熟题',
    },
    {
      id: 'sheet',
      label: '涂卡检查',
      order: 7,
      // 涂卡检查不是题型，没有题量概念；保持 null 而不是编一个 0。
      questionCount: sourced(null, '待核实', '涂卡检查不是题型，无题量可言。'),
      officialMinutes: sourced(null, '待核实', SECTION_UNVERIFIED_EVIDENCE),
      suggestedMinutes: sourced(5, '经验值', '沿用 v0.0.6 分段流 5 分钟（涂卡检查）。'),
      hardPreset: false,
      available: true,
      tip: '核对题号填涂无错位',
    },
  ],
  evidence:
    '仅政治理论 Q1–Q12 经卷面核对（网友回忆版，p.2–4）；其余板块题量、总题量待核实。' +
    '各板块建议用时全部为经验值，120 分钟亦未经卷面核实。',
};

export const DEFAULT_EXAM_PROFILE_ID = ANHUI_2026_EXAM_PROFILE.id;

export const EXAM_PROFILES: ExamProfile[] = [ANHUI_2026_EXAM_PROFILE];

export function getExamProfile(examId: string = DEFAULT_EXAM_PROFILE_ID): ExamProfile {
  const found = EXAM_PROFILES.find((p) => p.id === examId);
  if (!found) {
    throw new Error(
      `未知考试 id：${examId}（已登记：${EXAM_PROFILES.map((p) => p.id).join(' / ') || '无'}）`
    );
  }
  return found;
}

export function getSectionProfile(
  examId: string,
  sectionId: SectionId
): ExamSectionProfile | null {
  return getExamProfile(examId).sections.find((s) => s.id === sectionId) ?? null;
}

export interface TotalMinutesOptions {
  /** true = 把 available === false 的板块也算进去（仅用于展示对比，计划本身不用）。 */
  includeUnavailable?: boolean;
}

/**
 * 参数表侧的「合计分钟数」：只累加非 null 且 available 的板块。
 * 待核实的板块不会被当成 0，也不会被跳过以外的任何方式补偿。
 */
export function getTotalMinutes(
  profile: ExamProfile = ANHUI_2026_EXAM_PROFILE,
  options: TotalMinutesOptions = {}
): number {
  return profile.sections.reduce((sum, section) => {
    if (options.includeUnavailable !== true && !section.available) return sum;
    const value = section.suggestedMinutes.value;
    return value === null ? sum : sum + value;
  }, 0);
}

/**
 * 分段流侧的「合计分钟数」，与 `getTotalMinutes` 是两条独立的遍历路径。
 * 老数据没有 `available` 字段 → 视为可用。
 */
export function sumStageMinutes(
  stages: readonly ExamStageItem[],
  options: TotalMinutesOptions = {}
): number {
  return stages.reduce((sum, stage) => {
    if (options.includeUnavailable !== true && stage.available === false) return sum;
    return sum + stage.minutes;
  }, 0);
}

function requireMinutes(section: ExamSectionProfile, where: string): number {
  const value = section.suggestedMinutes.value;
  if (value === null) {
    throw new Error(
      `${where} 缺 ${section.id} 的建议用时：待核实的板块不能进入计时（绝不填默认值）。`
    );
  }
  return value;
}

function requireExamMinutes(profile: ExamProfile, where: string): number {
  const value = profile.officialMinutes.value;
  if (value === null) {
    throw new Error(`${where} 缺整卷总时长：待核实的原则上不生成预设（绝不填默认值）。`);
  }
  return value;
}

/**
 * 由参数表生成分段流。默认跳过 `available: false` 的板块
 * （政治理论建议用时没有独立依据，等前端「跳过本段」落地后再显式开启）。
 */
export function buildExamTimeline(
  profile: ExamProfile = ANHUI_2026_EXAM_PROFILE,
  options: { includeUnavailable?: boolean } = {}
): ExamStageItem[] {
  return profile.sections
    .filter((section) => options.includeUnavailable === true || section.available)
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((section) => ({
      id: section.id,
      label: section.label,
      minutes: requireMinutes(section, '分段流'),
      tip: section.tip,
      available: section.available,
    }));
}

interface PresetSpec {
  id: string;
  sectionId: SectionId | null;
  label: string;
  tag: string;
  /** 仅 sectionId 为 null 的自由预设需要 */
  minutes?: number;
}

const PRESET_SPECS: PresetSpec[] = [
  { id: 'data_20', sectionId: 'data', label: '资料分析考场计时', tag: '建议 20 题' },
  { id: 'logic_35', sectionId: 'judgment', label: '判断推理考场计时', tag: '建议 35~40 题' },
  { id: 'verbal_30', sectionId: 'verbal', label: '言语理解考场计时', tag: '建议 35~40 题' },
  { id: 'quant_15', sectionId: 'quant', label: '数量关系专项限时', tag: '建议 10~15 题' },
  { id: 'common_10', sectionId: 'common', label: '常识判断速刷计时', tag: '建议 20 题' },
  { id: 'pomodoro_25', sectionId: null, label: '番茄深度专注', tag: '自由复盘/刷题', minutes: 25 },
  { id: 'mock_120', sectionId: null, label: '行测全真模考', tag: '120 分钟全程' },
];

/**
 * 由参数表生成专注预设。板块预设的 `minutes` 直接取该板块的 suggestedMinutes，
 * `questionCount` / `hardPreset` 同源派生 —— 预设与分段流不会再各说各话。
 * 番茄钟固定 25 分钟；全真模考取整卷总时长（真卷基准 120）。
 */
export function buildFocusPresets(
  profile: ExamProfile = ANHUI_2026_EXAM_PROFILE
): FocusPreset[] {
  return PRESET_SPECS.map((spec) => {
    if (spec.sectionId === null) {
      const minutes =
        spec.id === 'mock_120'
          ? requireExamMinutes(profile, `预设 ${spec.id}`)
          : spec.minutes;
      if (minutes === undefined) {
        throw new Error(`预设 ${spec.id} 缺少分钟数（自由预设必须显式给出）。`);
      }
      return {
        id: spec.id,
        sectionId: null,
        label: spec.label,
        minutes,
        questionCount: null,
        hardPreset: false,
        tag: spec.tag,
      };
    }

    const section = getSectionProfile(profile.id, spec.sectionId);
    if (!section) {
      throw new Error(`预设 ${spec.id} 指向不存在的板块 ${spec.sectionId}。`);
    }
    return {
      id: spec.id,
      sectionId: section.id,
      label: spec.label,
      minutes: requireMinutes(section, `预设 ${spec.id}`),
      questionCount: section.questionCount.value,
      hardPreset: section.hardPreset,
      tag: spec.tag,
    };
  });
}
