import type { PlanTodoItem, PracticeRecord, SyncPayload } from './types.js';

export interface DailyGoalProgress {
  todayDone: number;
  goal: number;
  pct: number;
  remaining: number;
  achieved: boolean;
}

/**
 * 计算按本地自然日统计的每日刷题目标进度（默认 20 题，范围 [5, 100]）。
 */
export function computeDailyGoalProgress(
  records: readonly PracticeRecord[],
  dailyGoalQuestions?: number,
  now = Date.now()
): DailyGoalProgress {
  const goal = Number.isInteger(dailyGoalQuestions)
    ? Math.min(100, Math.max(5, dailyGoalQuestions as number))
    : 20;
  const targetDay = new Date(now);
  const y = targetDay.getFullYear();
  const m = targetDay.getMonth();
  const d = targetDay.getDate();

  let todayDone = 0;
  for (const r of records) {
    if (!r || typeof r.timestamp !== 'number' || !Number.isFinite(r.timestamp)) continue;
    const dt = new Date(r.timestamp);
    if (dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d) {
      todayDone += Math.max(0, Math.floor(r.totalCount || 0));
    }
  }

  return {
    todayDone,
    goal,
    pct: Math.min(100, Math.round((todayDone / goal) * 100)),
    remaining: Math.max(0, goal - todayDone),
    achieved: todayDone >= goal,
  };
}

export interface PrioritizedDrillBatch<T extends { id: string }> {
  batch: T[];
  unseenCount: number;
  seenInPool: number;
  totalPool: number;
}

/**
 * 优先抽取未刷过的微专练题目；未刷不足时由已刷题目顺序补足，不污染原题库数组。
 */
export function prioritizeUnseenDrills<T extends { id: string }>(
  items: readonly T[],
  seenIds: readonly string[] | undefined,
  count: number
): PrioritizedDrillBatch<T> {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError('count 必须是非负整数');
  }
  const seenSet = new Set((seenIds ?? []).map((id) => String(id).trim()).filter(Boolean));
  const unseen: T[] = [];
  const seen: T[] = [];
  for (const item of items) {
    if (seenSet.has(item.id)) {
      seen.push(item);
    } else {
      unseen.push(item);
    }
  }
  const ordered = [...unseen, ...seen];
  return {
    batch: ordered.slice(0, Math.min(count, ordered.length)),
    unseenCount: unseen.length,
    seenInPool: seen.length,
    totalPool: items.length,
  };
}

/**
 * 在 prioritizeUnseenDrills 基础上对每题选项做无偏置洗牌，并同步重排 optionAudit（不修改原数组）。
 */
export function prioritizeAndShuffleDrills<
  T extends {
    id: string;
    options: readonly string[];
    answerIndex: number;
    optionAudit?: readonly string[];
  },
>(items: readonly T[], seenIds: readonly string[] | undefined, count: number): PrioritizedDrillBatch<T> {
  const picked = prioritizeUnseenDrills(items, seenIds, count);
  const shuffledBatch = picked.batch.map((item) => {
    if (!Array.isArray(item.options) || item.options.length < 2) {
      return item;
    }
    const hasAudit = Array.isArray(item.optionAudit) && item.optionAudit.length === item.options.length;
    const tagged = item.options.map((text, idx) => ({
      text,
      isCorrect: idx === item.answerIndex,
      audit: hasAudit ? item.optionAudit![idx] : undefined,
    }));
    for (let i = tagged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
    }
    const nextAns = tagged.findIndex((t) => t.isCorrect);
    return {
      ...item,
      options: tagged.map((t) => t.text),
      answerIndex: nextAns >= 0 ? nextAns : item.answerIndex,
      ...(hasAudit ? { optionAudit: tagged.map((t) => t.audit ?? '') } : {}),
    };
  });
  return {
    ...picked,
    batch: shuffledBatch,
  };
}

export interface QuestionErrataInput {
  questionId: string;
  moduleTitle: string;
  prompt: string;
  reasonTag: string;
  userNote?: string;
  appVersion: string;
}

/**
 * 构造单题直达后台的规范勘误载荷。
 */
export function buildQuestionErrataPayload(input: QuestionErrataInput): {
  kind: 'errata';
  message: string;
} {
  const clean = (s: string | undefined, max: number): string =>
    String(s ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max);

  const ver = clean(input.appVersion, 24) || '0.0.0';
  const mod = clean(input.moduleTitle, 40) || '未标注专项';
  const qid = clean(input.questionId, 48) || 'unknown';
  const reason = clean(input.reasonTag, 32) || '内容勘误';
  const prompt = clean(input.prompt, 120);
  const note = clean(input.userNote, 180);

  const parts = [`[v${ver}][${mod}][${qid}] ${reason}`, prompt ? `题干：${prompt}` : '', note ? `补充：${note}` : ''].filter(
    Boolean
  );
  return {
    kind: 'errata',
    message: parts.join('｜').slice(0, 600),
  };
}

export interface PreExamCheatbookResult {
  markdown: string;
  stats: {
    mistakeCount: number;
    customWordCount: number;
    personalCardCount?: number;
    weakIdiomCount: number;
    weakLectureCount: number;
    dueFsrsCount: number;
  };
}

/**
 * 筛选过去 lookbackDays 天内（不含今天及未来）未删除、未完成的逾期计划，按日期倒序返回（不修改原数组）。
 */
export function findOverdueTodos(
  todos: readonly PlanTodoItem[],
  todayIso: string,
  lookbackDays = 7
): PlanTodoItem[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) return [];
  const days = Math.max(1, Math.floor(lookbackDays));
  const [y, m, d] = todayIso.split('-').map(Number);
  const minDt = new Date(y, (m || 1) - 1, (d || 1) - days);
  const p = (n: number) => String(n).padStart(2, '0');
  const earliestIso = `${minDt.getFullYear()}-${p(minDt.getMonth() + 1)}-${p(minDt.getDate())}`;

  return todos
    .filter(
      (t) =>
        !t.deleted &&
        !t.done &&
        typeof t.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(t.date) &&
        t.date < todayIso &&
        t.date >= earliestIso
    )
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * 汇总未掌握错题（含错因 Top 诊断）、个人自录词条、薄弱高频词、讲义薄弱专题与到期 FSRS 记忆点，生成可离线保存/打印的考前速览手册。
 */
export function buildPreExamCheatbookMarkdown(
  payload: SyncPayload,
  options?: {
    examName?: string;
    maxMistakes?: number;
    maxCustomWords?: number;
    now?: number;
    lectureTitleMap?: Record<string, string>;
    idiomWordMap?: Record<string, { word: string; explanation?: string }>;
  }
): PreExamCheatbookResult {
  const now = options?.now ?? Date.now();
  const examName = String(options?.examName ?? payload.preferences.targetExamName ?? '国省考冲刺').trim() || '国省考冲刺';
  const maxMistakes = options?.maxMistakes ?? 40;
  const maxCustomWords = options?.maxCustomWords ?? 50;

  const activeMistakes = (payload.mistakes ?? []).filter((m) => !m.mastered);
  const sortedMistakes = [...activeMistakes]
    .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0))
    .slice(0, Math.max(0, maxMistakes));

  const causeCounts = new Map<string, number>();
  for (const m of activeMistakes) {
    if (m.causeTag) {
      causeCounts.set(m.causeTag, (causeCounts.get(m.causeTag) ?? 0) + 1);
    }
  }
  const topCauses = Array.from(causeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const customWords = [...(payload.customIdioms ?? [])].slice(0, Math.max(0, maxCustomWords));
  const weakIdiomIds = Object.values(payload.idiomProgress ?? {})
    .filter((st) => !st.slashed && st.level < 5 && (st.wrongCount > 0 || st.level <= 2))
    .sort((a, b) => (b.wrongCount - a.wrongCount) || (a.level - b.level))
    .map((st) => st.idiomId);
  const weakIdiomRows = weakIdiomIds
    .slice(0, Math.max(0, maxCustomWords))
    .map((id) => options?.idiomWordMap?.[id] ?? { word: id, explanation: '待复习巩固成语' });

  const weakLectures = payload.auxiliaryState?.lectureWeakIds ?? [];
  const personalCards = [...(payload.auxiliaryState?.customMemoryCards ?? [])].slice(0, 30);
  const dueFsrs = Object.values(payload.fsrsStates ?? {}).filter((s) => s.dueAt <= now);

  const lines: string[] = [
    `# 小岸 · 考前 7 天专属易错手册（${examName}）`,
    '',
    `> 生成时间：${new Date(now).toISOString().slice(0, 10)} · 未斩错题 ${activeMistakes.length} 题 · 薄弱高频词 ${weakIdiomIds.length} 个 · 自录词条 ${payload.customIdioms?.length ?? 0} 条 · 私人记忆卡 ${payload.auxiliaryState?.customMemoryCards?.length ?? 0} 张 · 讲义薄弱 ${weakLectures.length} 节 · 到期 FSRS ${dueFsrs.length} 项`,
    '',
  ];

  if (topCauses.length > 0) {
    lines.push('## 错因频次 Top 诊断');
    lines.push(topCauses.map(([tag, cnt]) => `- **${tag}**：${cnt} 题`).join('\n'));
    lines.push('');
  }

  lines.push('## 一、高频未斩错题速览');
  if (sortedMistakes.length === 0) {
    lines.push('- 当前暂无未掌握错题，保持每日 3 分钟热身即可。');
  } else {
    sortedMistakes.forEach((m, idx) => {
      const rootTag = m.causeTag ? ` [${m.causeTag}]` : '';
      const qText = String(m.prompt || '').replace(/\s+/g, ' ').trim();
      lines.push(`### ${idx + 1}. ${m.subTypeLabel || m.subType || m.category}${rootTag}`);
      if (qText) lines.push(`- 题干：${qText}`);
      lines.push(`- 误选：\`${m.userAnswer || '未作答'}\` → 正解：**${m.expectedAnswer}**`);
      if (m.explanation) {
        lines.push(`- 解析：${String(m.explanation).replace(/\s+/g, ' ').trim().slice(0, 220)}`);
      }
      lines.push('');
    });
  }

  lines.push('## 二、薄弱高频词 & 个人专属词条');
  if (weakIdiomRows.length === 0 && customWords.length === 0) {
    lines.push('- 暂无标注薄弱的高频成语或个人增补词条。');
  } else {
    if (weakIdiomRows.length > 0) {
      lines.push('### 薄弱高频成语');
      weakIdiomRows.forEach((item, idx) => {
        lines.push(`${idx + 1}. **${item.word}**${item.explanation ? ` — ${String(item.explanation).replace(/\s+/g, ' ').trim().slice(0, 100)}` : ''}`);
      });
      lines.push('');
    }
    if (customWords.length > 0) {
      lines.push('### 个人专属摘录本');
      customWords.forEach((w, idx) => {
        lines.push(`${idx + 1}. **${w.word}** — ${w.explanation || '个人摘录词条'}${w.examTip ? `（${w.examTip}）` : ''}`);
      });
    }
  }
  lines.push('');

  lines.push('## 三、讲义薄弱专题清单');
  if (weakLectures.length === 0) {
    lines.push('- 暂无标注薄弱讲义专题。');
  } else {
    weakLectures.forEach((id) => {
      const title = options?.lectureTitleMap?.[id];
      lines.push(title ? `- ${title}（\`${id}\`）` : `- 专题 \`${id}\``);
    });
  }
  lines.push('');

  lines.push('## 四、私人记忆卡精华');
  if (personalCards.length === 0) {
    lines.push('- 暂无私人自建记忆卡，刷题时遇到易混陷阱可一键收进记忆卡。');
  } else {
    personalCards.forEach((c, idx) => {
      lines.push(`${idx + 1}. **[${c.tag || '自建笔记'}] ${c.front}** → ${c.back}`);
    });
  }
  lines.push('');

  return {
    markdown: lines.join('\n'),
    stats: {
      mistakeCount: activeMistakes.length,
      customWordCount: payload.customIdioms?.length ?? 0,
      personalCardCount: payload.auxiliaryState?.customMemoryCards?.length ?? 0,
      weakIdiomCount: weakIdiomIds.length,
      weakLectureCount: weakLectures.length,
      dueFsrsCount: dueFsrs.length,
    },
  };
}
