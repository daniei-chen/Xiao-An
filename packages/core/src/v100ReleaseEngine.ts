import type { MistakeCauseTag, SyncPayload } from './types.js';

export interface StructuredOptionAudit {
  index: number;
  label: string;
  option: string;
  isAnswer: boolean;
  reason: string;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function normalizeSnippet(text: string): string {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/^[：:，,、；;\s]+/, '')
    .replace(/[；;\s]+$/, '')
    .trim();
}

/**
 * 确定性提取结构化「逐项解析」判据：
 * 1. 若题目已携带结构化 `optionAudit`（如数组或字典），直接规范化输出；
 * 2. 否则从既有解析文本中按 `「选项」...`、`A项/B项...` 或 `A. ...` 确定性切分；
 * 3. 若无法可靠拆出至少 2 项有效判据，返回 `null`（绝不编造理由，由 UI 平滑回退完整原解析）。
 */
export function extractOptionAudits(
  options: readonly string[],
  answerIndex: number,
  analysis?: string,
  existingAudit?: unknown
): StructuredOptionAudit[] | null {
  if (!Array.isArray(options) || options.length < 2) return null;

  const cleanOptions = options.map((o) => String(o || '').trim());
  const byIndex = new Map<number, string>();

  // 1) 结构化 existingAudit
  if (Array.isArray(existingAudit)) {
    existingAudit.forEach((entry, idx) => {
      if (typeof entry === 'string' && idx < cleanOptions.length && entry.trim()) {
        byIndex.set(idx, normalizeSnippet(entry));
        return;
      }
      if (!entry || typeof entry !== 'object') return;
      const obj = entry as Record<string, unknown>;
      const reason = String(obj.reason ?? obj.detail ?? obj.note ?? obj.verdict ?? '').trim();
      if (!reason) return;
      const optStr = typeof obj.option === 'string' ? obj.option.trim() : '';
      const matchedIdx = optStr
        ? cleanOptions.findIndex((o) => o === optStr || o.includes(optStr) || optStr.includes(o))
        : idx;
      const targetIdx = matchedIdx >= 0 && matchedIdx < cleanOptions.length ? matchedIdx : idx;
      if (!byIndex.has(targetIdx)) byIndex.set(targetIdx, normalizeSnippet(reason));
    });
  } else if (existingAudit && typeof existingAudit === 'object') {
    for (const [k, v] of Object.entries(existingAudit as Record<string, unknown>)) {
      const reason = typeof v === 'string' ? v.trim() : '';
      if (!reason) continue;
      const key = k.trim();
      const letterIdx = LETTERS.indexOf(key.toUpperCase());
      const targetIdx =
        letterIdx >= 0 && letterIdx < cleanOptions.length
          ? letterIdx
          : cleanOptions.findIndex((o) => o === key || o.includes(key) || key.includes(o));
      if (targetIdx >= 0 && !byIndex.has(targetIdx)) {
        byIndex.set(targetIdx, normalizeSnippet(reason));
      }
    }
  }

  // 2) 从已核验解析文本确定性切分
  const rawAnalysis = String(analysis || '').trim();
  if (byIndex.size < cleanOptions.length && rawAnalysis.length > 10) {
    // 模式 A：匹配「选项全文或核心词」：说明
    const quotedRegex = /「([^」]{1,80})」[：:，,\s]*([\s\S]*?)(?=(?:「[^」]{1,80}」)|(?:故正确答案为|因此，?选择|参考答案为|综上所述|$))/g;
    let m: RegExpExecArray | null;
    while ((m = quotedRegex.exec(rawAnalysis)) !== null) {
      const token = m[1].trim();
      const reason = normalizeSnippet(m[2]);
      if (!reason) continue;
      const targetIdx = cleanOptions.findIndex(
        (o) => o === token || o.startsWith(token) || token.startsWith(o) || o.includes(token)
      );
      if (targetIdx >= 0 && !byIndex.has(targetIdx)) {
        byIndex.set(targetIdx, reason);
      }
    }

    // 模式 B：匹配 A项/B项/C项/D项 或 A、/B、 或 A./B.
    if (byIndex.size < 2) {
      const letterRegex =
        /(?:^|[\n；;。])\s*(?:选项\s*)?([A-F])(?:项|[\.\、：:])\s*([\s\S]*?)(?=(?:[\n；;。]\s*(?:选项\s*)?[A-F](?:项|[\.\、：:]))|(?:故正确|因此选|正确答案|参考答案|$))/g;
      while ((m = letterRegex.exec(rawAnalysis)) !== null) {
        const idx = LETTERS.indexOf(m[1]);
        const reason = normalizeSnippet(m[2]);
        if (idx >= 0 && idx < cleanOptions.length && reason && !byIndex.has(idx)) {
          byIndex.set(idx, reason);
        }
      }
    }
  }

  // 至少命中 min(3, options.length) 或在 2~3 选项题里至少命中 2 项才输出结构化卡片
  const minMatched = cleanOptions.length <= 3 ? 2 : 3;
  if (byIndex.size < minMatched) return null;

  return cleanOptions.map((opt, index) => ({
    index,
    label: LETTERS[index] ?? String(index + 1),
    option: opt,
    isAnswer: index === answerIndex,
    reason: byIndex.get(index) || (index === answerIndex ? '符合题意（见完整解析）' : '不符合题意（见完整解析）'),
  }));
}

export interface LearningMilestoneItem {
  id: string;
  title: string;
  desc: string;
  current: number;
  target: number;
  unlocked: boolean;
}

export interface LearningMilestonesReport {
  unlockedCount: number;
  totalCount: number;
  nextTarget: LearningMilestoneItem | null;
  items: LearningMilestoneItem[];
}

export function computeLearningMilestones(data: SyncPayload): LearningMilestonesReport {
  const records = data.records ?? [];
  const mistakes = data.mistakes ?? [];
  const totalQuestions = records.reduce((sum, r) => sum + (Number.isFinite(r.totalCount) ? r.totalCount : 0), 0);
  const streakDays = data.dailyCheckIn?.streakDays ?? 0;
  const masteredMistakes = mistakes.filter((m) => Boolean(m.mastered)).length;
  const cardCount =
    (data.auxiliaryState?.customMemoryCards?.length ?? 0) +
    (data.customClozeNotes?.length ?? 0) +
    (data.customIdioms?.length ?? 0);
  const distinctSubjects = new Set<string>();
  for (const r of records) {
    if (r.category) distinctSubjects.add(r.category);
  }
  for (const m of mistakes) {
    if (m.category) distinctSubjects.add(m.category);
  }

  const defs: Array<Omit<LearningMilestoneItem, 'unlocked'>> = [
    { id: 'first_step', title: '初次破冰', desc: '完成首道题目训练', current: totalQuestions, target: 1 },
    { id: 'streak_7', title: '七日稳步', desc: '累计学习打卡 7 天', current: streakDays, target: 7 },
    { id: 'streak_21', title: '三周定型', desc: '累计学习打卡 21 天', current: streakDays, target: 21 },
    { id: 'streak_30', title: '满月常青', desc: '累计学习打卡 30 天', current: streakDays, target: 30 },
    { id: 'drill_100', title: '百题试锋', desc: '累计刷题 100 题', current: totalQuestions, target: 100 },
    { id: 'drill_500', title: '五百精进', desc: '累计刷题 500 题', current: totalQuestions, target: 500 },
    { id: 'drill_1000', title: '千题破壁', desc: '累计刷题 1000 题', current: totalQuestions, target: 1000 },
    { id: 'master_10', title: '错题初消', desc: '累计脱敏/掌握 10 道错题', current: masteredMistakes, target: 10 },
    { id: 'master_50', title: '错题清零', desc: '累计脱敏/掌握 50 道错题', current: masteredMistakes, target: 50 },
    { id: 'cards_20', title: '笔记筑基', desc: '沉淀 20 张私人记忆卡/词条', current: cardCount, target: 20 },
    { id: 'cards_100', title: '百卡归库', desc: '沉淀 100 张私人记忆卡/词条', current: cardCount, target: 100 },
    { id: 'all_subjects', title: '全科足迹', desc: '覆盖至少 6 个核心科目模块', current: distinctSubjects.size, target: 6 },
  ];

  const items: LearningMilestoneItem[] = defs.map((d) => ({
    ...d,
    unlocked: d.current >= d.target,
  }));
  const unlockedCount = items.filter((i) => i.unlocked).length;
  const nextTarget = items.find((i) => !i.unlocked) ?? null;

  return {
    unlockedCount,
    totalCount: items.length,
    nextTarget,
    items,
  };
}

export interface BackupReminderState {
  shouldRemind: boolean;
  daysSinceBackup: number;
  message: string;
}

const BACKUP_REMINDER_INTERVAL_DAYS = 14;

export function computeBackupReminderState(data: SyncPayload, now = Date.now()): BackupReminderState {
  const records = data.records ?? [];
  const totalQuestions = records.reduce((s, r) => s + (r.totalCount ?? 0), 0);
  const mistakesCount = data.mistakes?.length ?? 0;
  const customCardsCount = data.auxiliaryState?.customMemoryCards?.length ?? 0;

  if (totalQuestions < 20 && mistakesCount + customCardsCount < 5) {
    return { shouldRemind: false, daysSinceBackup: 0, message: '' };
  }

  const lastAt = typeof data.lastBackupExportAt === 'number' && data.lastBackupExportAt > 0 ? data.lastBackupExportAt : 0;
  if (!lastAt) {
    return {
      shouldRemind: true,
      daysSinceBackup: BACKUP_REMINDER_INTERVAL_DAYS,
      message: '你已积累了不少练习与记忆资产，建议在「我的」导出一份 JSON/Anki 离线备份。',
    };
  }

  const days = Math.floor(Math.max(0, now - lastAt) / 86_400_000);
  if (days >= BACKUP_REMINDER_INTERVAL_DAYS) {
    return {
      shouldRemind: true,
      daysSinceBackup: days,
      message: `距离上次本地备份已过 ${days} 天，建议导出一份最新快照留存。`,
    };
  }

  return { shouldRemind: false, daysSinceBackup: days, message: '' };
}

const SUBJECT_CAUSE_TAGS: Record<string, readonly MistakeCauseTag[]> = {
  idioms: ['语境误判', '词义不清', '搭配对象', '程度轻重', '感情色彩', '漏看关联线索'],
  judgment: ['关系方向', '关系层级', '必要条件', '对应不完整', '漏看限定条件', '概念混淆'],
  common_sense: ['概念混淆', '时间节点', '条件遗漏', '原文表述', '粗心笔误'],
  theory: ['概念混淆', '原文表述', '时间节点', '条件遗漏', '漏看限定条件'],
  data_analysis: ['看错时间/单位', '公式记混', '估算偏差', '条件遗漏', '粗心笔误'],
  basic_calc: ['估算偏差', '公式记混', '粗心笔误'],
  number_series: ['关系方向', '公式记混', '条件遗漏', '粗心笔误'],
  shenlun: ['原文表述', '对应不完整', '条件遗漏', '概念混淆'],
};

const DEFAULT_CAUSE_TAGS: readonly MistakeCauseTag[] = ['概念混淆', '条件遗漏', '粗心笔误', '公式记混'];

export function getSubjectCauseTags(subject?: string): readonly MistakeCauseTag[] {
  if (!subject) return DEFAULT_CAUSE_TAGS;
  return SUBJECT_CAUSE_TAGS[subject] ?? DEFAULT_CAUSE_TAGS;
}

export function buildErrataQuestionKey(moduleKey: string, questionId: string): string {
  const m = String(moduleKey || '').trim();
  const q = String(questionId || '').trim();
  return m && q && !q.startsWith(`${m}:`) ? q : q || m;
}
