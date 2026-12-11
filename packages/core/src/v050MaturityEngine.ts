import type { SyncPayload } from './types.js';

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
    weakLectureCount: number;
    dueFsrsCount: number;
  };
}

/**
 * 汇总未掌握错题、个人自录词条、讲义薄弱标记与到期 FSRS 记忆点，生成可离线保存/打印的考前速览手册。
 */
export function buildPreExamCheatbookMarkdown(
  payload: SyncPayload,
  options?: { examName?: string; maxMistakes?: number; maxCustomWords?: number; now?: number }
): PreExamCheatbookResult {
  const now = options?.now ?? Date.now();
  const examName = String(options?.examName ?? payload.preferences.targetExamName ?? '国省考冲刺').trim() || '国省考冲刺';
  const maxMistakes = options?.maxMistakes ?? 40;
  const maxCustomWords = options?.maxCustomWords ?? 50;

  const activeMistakes = (payload.mistakes ?? []).filter((m) => !m.mastered);
  const sortedMistakes = [...activeMistakes]
    .sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0))
    .slice(0, Math.max(0, maxMistakes));

  const customWords = [...(payload.customIdioms ?? [])].slice(0, Math.max(0, maxCustomWords));
  const weakLectures = payload.auxiliaryState?.lectureWeakIds ?? [];
  const dueFsrs = Object.values(payload.fsrsStates ?? {}).filter((s) => s.dueAt <= now);

  const lines: string[] = [
    `# 小岸 · 考前 7 天专属易错手册（${examName}）`,
    '',
    `> 生成时间：${new Date(now).toISOString().slice(0, 10)} · 未斩错题 ${activeMistakes.length} 题 · 自录词条 ${payload.customIdioms?.length ?? 0} 条 · 讲义薄弱 ${weakLectures.length} 节 · 到期 FSRS ${dueFsrs.length} 项`,
    '',
  ];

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

  lines.push('## 二、个人专属词条 / 摘录本');
  if (customWords.length === 0) {
    lines.push('- 暂无个人增补词条。');
  } else {
    customWords.forEach((w, idx) => {
      lines.push(`${idx + 1}. **${w.word}** — ${w.explanation || '个人摘录词条'}${w.examTip ? `（${w.examTip}）` : ''}`);
    });
  }
  lines.push('');

  lines.push('## 三、讲义薄弱专题清单');
  if (weakLectures.length === 0) {
    lines.push('- 暂无标注薄弱讲义专题。');
  } else {
    lines.push(`- 待巩固讲义专题编号：${weakLectures.join('、')}`);
  }
  lines.push('');

  return {
    markdown: lines.join('\n'),
    stats: {
      mistakeCount: activeMistakes.length,
      customWordCount: payload.customIdioms?.length ?? 0,
      weakLectureCount: weakLectures.length,
      dueFsrsCount: dueFsrs.length,
    },
  };
}
