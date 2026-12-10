/* ============================================================================
 * v0.2.0 Wave 6 · 复盘周报计算器 + Markdown 周报 + UTF-8 BOM CSV 导出
 * ========================================================================== */
import type { MistakeItem, SyncPayload } from './types.js';

export interface WeeklyDailyBucket {
  dateIso: string;
  label: string;
  questions: number;
  correct: number;
  focusMinutes: number;
}

export interface WeeklyWeakTarget {
  subTypeLabel: string;
  category: string;
  total: number;
  accuracyPct: number;
}

export interface WeeklyStudyReport {
  windowDays: number;
  generatedAt: number;
  activeDays: number;
  totalQuestions: number;
  correctQuestions: number;
  accuracyPct: number;
  focusMinutes: number;
  focusSessionsCount: number;
  newMistakes: number;
  masteredMistakes: number;
  uncertainMistakes: number;
  dailyBuckets: WeeklyDailyBucket[];
  weakTop3: WeeklyWeakTarget[];
}

function toLocalDateIso(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeWeeklyStudyReport(
  payload: Pick<SyncPayload, 'records' | 'mistakes' | 'focusSessions'>,
  nowMs = Date.now(),
): WeeklyStudyReport {
  const dayMs = 86_400_000;
  const startDay = new Date(nowMs - 6 * dayMs);
  startDay.setHours(0, 0, 0, 0);
  const windowStart = startDay.getTime();

  const bucketsMap = new Map<string, WeeklyDailyBucket>();
  const dailyBuckets: WeeklyDailyBucket[] = [];
  for (let i = 0; i < 7; i++) {
    const t = windowStart + i * dayMs;
    const iso = toLocalDateIso(t);
    const label = `${iso.slice(5, 7)}/${iso.slice(8, 10)}`;
    const bucket: WeeklyDailyBucket = { dateIso: iso, label, questions: 0, correct: 0, focusMinutes: 0 };
    bucketsMap.set(iso, bucket);
    dailyBuckets.push(bucket);
  }

  let totalQuestions = 0;
  let correctQuestions = 0;
  const subTypeStats = new Map<string, { category: string; subTypeLabel: string; total: number; correct: number }>();

  for (const r of payload.records ?? []) {
    if (r.timestamp < windowStart || r.timestamp > nowMs) continue;
    const isObjective = r.evaluationKind !== 'self_rated';
    if (isObjective) {
      totalQuestions += r.totalCount;
      correctQuestions += r.correctCount;
      const cur = subTypeStats.get(r.subTypeLabel) ?? {
        category: r.category,
        subTypeLabel: r.subTypeLabel,
        total: 0,
        correct: 0,
      };
      cur.total += r.totalCount;
      cur.correct += r.correctCount;
      subTypeStats.set(r.subTypeLabel, cur);
    }
    const iso = toLocalDateIso(r.timestamp);
    const bucket = bucketsMap.get(iso);
    if (bucket && isObjective) {
      bucket.questions += r.totalCount;
      bucket.correct += r.correctCount;
    }
  }

  let focusSeconds = 0;
  let focusSessionsCount = 0;
  for (const f of payload.focusSessions ?? []) {
    if (f.timestamp < windowStart || f.timestamp > nowMs) continue;
    focusSeconds += Math.max(0, f.actualSeconds || 0);
    focusSessionsCount += 1;
    const iso = toLocalDateIso(f.timestamp);
    const bucket = bucketsMap.get(iso);
    if (bucket) {
      bucket.focusMinutes += Math.round((f.actualSeconds || 0) / 60);
    }
  }

  let newMistakes = 0;
  let masteredMistakes = 0;
  let uncertainMistakes = 0;
  for (const m of payload.mistakes ?? []) {
    if (m.timestamp >= windowStart && m.timestamp <= nowMs) newMistakes += 1;
    if (m.mastered && (m.reviewUpdatedAt ?? 0) >= windowStart) masteredMistakes += 1;
    if (!m.mastered && m.uncertain) uncertainMistakes += 1;
  }

  const activeDays = dailyBuckets.filter((b) => b.questions > 0 || b.focusMinutes > 0).length;
  const accuracyPct = totalQuestions > 0 ? Math.round((correctQuestions / totalQuestions) * 100) : 0;
  const focusMinutes = Math.round(focusSeconds / 60);

  const weakTop3 = [...subTypeStats.values()]
    .filter((s) => s.total >= 3)
    .map((s) => ({
      subTypeLabel: s.subTypeLabel,
      category: s.category,
      total: s.total,
      accuracyPct: Math.round((s.correct / s.total) * 100),
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct || b.total - a.total)
    .slice(0, 3);

  return {
    windowDays: 7,
    generatedAt: nowMs,
    activeDays,
    totalQuestions,
    correctQuestions,
    accuracyPct,
    focusMinutes,
    focusSessionsCount,
    newMistakes,
    masteredMistakes,
    uncertainMistakes,
    dailyBuckets,
    weakTop3,
  };
}

export function formatWeeklyReportMarkdown(report: WeeklyStudyReport): string {
  const dateLabel = toLocalDateIso(report.generatedAt);
  const lines: string[] = [
    `# 小岸公考学习周报（${dateLabel}）`,
    '',
    `- 活跃天数：${report.activeDays} / ${report.windowDays} 天`,
    `- 客观刷题：${report.totalQuestions} 题（命中 ${report.correctQuestions} 题 · 正确率 ${report.accuracyPct}%）`,
    `- 专注投入：${report.focusMinutes} 分钟（共 ${report.focusSessionsCount} 段）`,
    `- 错题动态：新增 ${report.newMistakes} 题 / 本周掌握 ${report.masteredMistakes} 题 / 待巩固 ${report.uncertainMistakes} 题`,
    '',
    '## 每日分布',
    '| 日期 | 刷题数 | 专注(分钟) |',
    '|---|---:|---:|',
    ...report.dailyBuckets.map((b) => `| ${b.label} | ${b.questions} | ${b.focusMinutes} |`),
  ];
  if (report.weakTop3.length > 0) {
    lines.push('', '## 下周优先突破薄弱项');
    report.weakTop3.forEach((w, idx) => {
      lines.push(`${idx + 1}. **${w.subTypeLabel}**（${w.total} 题 · 正确率 ${w.accuracyPct}%）`);
    });
  }
  return `${lines.join('\n')}\n`;
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r\n/g, '\n');
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function formatMistakesCsv(mistakes: MistakeItem[]): string {
  const header = ['错题ID', '科目', '专项', '错因标签', '待巩固', '已掌握', '题干', '你的作答', '参考答案', '解析'];
  const rows = mistakes.map((m) => [
    m.id,
    m.category,
    m.subTypeLabel,
    m.causeTag ?? '',
    m.uncertain ? '是' : '否',
    m.mastered ? '是' : '否',
    m.prompt,
    m.userAnswer,
    m.expectedAnswer,
    m.explanation,
  ]);
  const body = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  return `\uFEFF${body}\r\n`;
}
