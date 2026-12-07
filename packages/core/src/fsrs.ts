import { getAllIdioms } from './idioms.js';
import { POLITICAL_THEORY_CARDS } from './theory.js';
import {
  FocusSession,
  FsrsCardState,
  FsrsRating,
  IdiomMemoryState,
  MistakeItem,
  MockExamEntry,
  PracticeRecord,
  TheoryMemoryState,
} from './types.js';

/* ============================================================================
 * 战区五：FSRS-5 记忆调度算法 + 90 秒遗忘抢救队列 + 24h 生物节律 + 考场分数预测
 * ========================================================================== */

export const FSRS_DEFAULT_WEIGHTS = {
  initialStability: [0.4, 1.2, 3.2, 7.5] as const, // Again / Hard / Good / Easy
  initialDifficulty: [6.8, 5.6, 4.4, 3.2] as const,
  decay: -0.5,
  factor: 19 / 81, // ≈ 0.2345679, ensures R(S, S) ≈ 0.9
} as const;

export function computeFsrsRetrievability(elapsedDays: number, stability: number): number {
  const safeS = Math.max(0.1, stability);
  const safeT = Math.max(0, elapsedDays);
  const r = Math.pow(
    1 + FSRS_DEFAULT_WEIGHTS.factor * (safeT / safeS),
    FSRS_DEFAULT_WEIGHTS.decay
  );
  return Math.max(0, Math.min(1, Math.round(r * 1000) / 1000));
}

export function scheduleFsrsCard(
  prev: FsrsCardState | null | undefined,
  rating: FsrsRating,
  nowMs = Date.now(),
  cardId = prev?.cardId ?? 'card'
): FsrsCardState {
  const dayMs = 86400_000;
  if (!prev || prev.reps <= 0) {
    const idx = rating - 1;
    const initS = FSRS_DEFAULT_WEIGHTS.initialStability[idx];
    const initD = FSRS_DEFAULT_WEIGHTS.initialDifficulty[idx];
    const intervalDays = rating === 1 ? 0.08 : Math.max(1, Math.round(initS));
    return {
      cardId,
      stability: initS,
      difficulty: initD,
      reps: 1,
      lapses: rating === 1 ? 1 : 0,
      lastReviewAt: nowMs,
      dueAt: nowMs + Math.round(intervalDays * dayMs),
    };
  }

  const elapsedDays = Math.max(0, (nowMs - prev.lastReviewAt) / dayMs);
  const r = computeFsrsRetrievability(elapsedDays, prev.stability);
  const deltaD = (3 - rating) * 0.45;
  const nextDifficulty = Math.max(1, Math.min(10, Math.round((prev.difficulty + deltaD) * 100) / 100));

  let nextStability: number;
  let nextLapses = prev.lapses;
  if (rating === 1) {
    nextLapses += 1;
    nextStability = Math.max(0.3, Math.round(prev.stability * 0.35 * 100) / 100);
  } else {
    const hardPenalty = rating === 2 ? 0.72 : 1;
    const easyBonus = rating === 4 ? 1.45 : 1;
    const gain =
      1 +
      0.55 *
        Math.max(0.2, (11 - nextDifficulty) / 10) *
        (1 + (1 - r) * 1.4) *
        hardPenalty *
        easyBonus;
    nextStability = Math.min(180, Math.round(prev.stability * gain * 100) / 100);
  }

  const intervalDays = rating === 1 ? 0.08 : Math.max(1, Math.round(nextStability));
  return {
    cardId,
    stability: nextStability,
    difficulty: nextDifficulty,
    reps: prev.reps + 1,
    lapses: nextLapses,
    lastReviewAt: nowMs,
    dueAt: nowMs + Math.round(intervalDays * dayMs),
  };
}

export interface RescueQueueCard {
  id: string;
  kind: 'mistake' | 'idiom' | 'theory';
  kindLabel: string;
  title: string;
  subtitle: string;
  answer: string;
  retrievability: number;
  dueLabel: string;
}

export function computeUrgentRescueQueue(
  idiomProgress: Record<string, IdiomMemoryState> = {},
  mistakes: MistakeItem[] = [],
  theoryProgress: Record<string, TheoryMemoryState> = {},
  fsrsStates: Record<string, FsrsCardState> = {},
  nowMs = Date.now(),
  limit = 8
): RescueQueueCard[] {
  const candidates: RescueQueueCard[] = [];
  const dayMs = 86400_000;

  // 1. Active mistakes due or low retrievability
  for (const m of mistakes) {
    if (m.mastered) continue;
    const cardId = `mistake:${m.id}`;
    const fs = fsrsStates[cardId];
    const lastAt = fs?.lastReviewAt ?? m.timestamp;
    const stab = fs?.stability ?? Math.max(0.8, 1 + (m.reviewCount ?? 0) * 1.6);
    const r = computeFsrsRetrievability((nowMs - lastAt) / dayMs, stab);
    const dueAt = fs?.dueAt ?? m.nextReviewAt ?? m.timestamp;
    candidates.push({
      id: cardId,
      kind: 'mistake',
      kindLabel: '错题巩固',
      title: m.prompt,
      subtitle: `${m.subTypeLabel} · 原误答「${m.userAnswer}」`,
      answer: `${m.expectedAnswer}${m.explanation ? `｜${m.explanation}` : ''}`,
      retrievability: r,
      dueLabel: dueAt <= nowMs ? '已到临界线' : `${Math.max(1, Math.ceil((dueAt - nowMs) / dayMs))}天后到期`,
    });
  }

  // 2. Idioms already seen or sample unseen starter if user hasn't accumulated any yet
  const allIdioms = getAllIdioms();
  const idiomById = new Map(allIdioms.map((e) => [e.id, e]));
  for (const [id, st] of Object.entries(idiomProgress)) {
    const entry = idiomById.get(id);
    if (!entry) continue;
    const cardId = `idiom:${id}`;
    const fs = fsrsStates[cardId];
    const lastAt = fs?.lastReviewAt ?? st.lastSeenAt;
    const stab = fs?.stability ?? Math.max(0.6, (st.level + 1) * 1.25);
    const r = computeFsrsRetrievability((nowMs - lastAt) / dayMs, stab);
    const dueAt = fs?.dueAt ?? st.nextReviewAt;
    candidates.push({
      id: cardId,
      kind: 'idiom',
      kindLabel: '高频成语',
      title: entry.word,
      subtitle: `${entry.groupTitle} · 易混高频词`,
      answer: `${entry.explanation}${entry.collocation ? `｜搭配：${entry.collocation}` : ''}`,
      retrievability: r,
      dueLabel: dueAt <= nowMs ? '已到临界线' : `${Math.max(1, Math.ceil((dueAt - nowMs) / dayMs))}天后到期`,
    });
  }

  // 3. Theory cards studied
  const theoryById = new Map(POLITICAL_THEORY_CARDS.map((c) => [c.id, c]));
  for (const [id, st] of Object.entries(theoryProgress)) {
    const card = theoryById.get(id);
    if (!card) continue;
    const cardId = `theory:${id}`;
    const fs = fsrsStates[cardId];
    const lastAt = fs?.lastReviewAt ?? st.lastReadAt;
    const stab = fs?.stability ?? (st.quizPassed ? 3.5 : 1.4);
    const r = computeFsrsRetrievability((nowMs - lastAt) / dayMs, stab);
    candidates.push({
      id: cardId,
      kind: 'theory',
      kindLabel: '政治理论',
      title: card.title,
      subtitle: `${card.scope} · ${card.keyDistinction.title}`,
      answer: card.plainExplain,
      retrievability: r,
      dueLabel: r < 0.88 ? '记忆衰减中' : '巩固期',
    });
  }

  // Fallback starter rescue pack if brand-new user has < limit cards
  if (candidates.length < limit) {
    const existingIds = new Set(candidates.map((c) => c.id));
    for (const entry of allIdioms.slice(0, limit * 2)) {
      const cardId = `idiom:${entry.id}`;
      if (existingIds.has(cardId)) continue;
      const fs = fsrsStates[cardId];
      const r = fs ? computeFsrsRetrievability((nowMs - fs.lastReviewAt) / dayMs, fs.stability) : 0.72;
      candidates.push({
        id: cardId,
        kind: 'idiom',
        kindLabel: '首发抢救词',
        title: entry.word,
        subtitle: entry.groupTitle,
        answer: entry.explanation,
        retrievability: r,
        dueLabel: fs && fs.dueAt > nowMs ? '已调度' : '待首次巩固',
      });
      if (candidates.length >= limit) break;
    }
  }

  return candidates
    .sort((a, b) => a.retrievability - b.retrievability)
    .slice(0, Math.max(1, limit));
}

export interface CircadianSlot {
  id: string;
  label: string;
  hoursHint: string;
  questions: number;
  accuracy: number;
  avgSec: number;
  focusMinutes: number;
}

export interface CircadianReport {
  slots: CircadianSlot[];
  goldenStudyLabel: string;
  goldenMemoryLabel: string;
  advice: string;
}

export function computeCircadianRhythm(
  records: PracticeRecord[] = [],
  focusSessions: FocusSession[] = []
): CircadianReport {
  const defs = [
    { id: 'dawn', label: '清晨', hoursHint: '05–08时', test: (h: number) => h >= 5 && h < 8 },
    { id: 'morning', label: '上午', hoursHint: '08–12时', test: (h: number) => h >= 8 && h < 12 },
    { id: 'noon', label: '午间', hoursHint: '12–14时', test: (h: number) => h >= 12 && h < 14 },
    { id: 'afternoon', label: '下午', hoursHint: '14–18时', test: (h: number) => h >= 14 && h < 18 },
    { id: 'evening', label: '晚间', hoursHint: '18–22时', test: (h: number) => h >= 18 && h < 22 },
    { id: 'night', label: '深夜', hoursHint: '22–05时', test: (h: number) => h >= 22 || h < 5 },
  ];

  const slots: CircadianSlot[] = defs.map((d) => {
    const matched = records.filter((r) => d.test(new Date(r.timestamp).getHours()));
    const q = matched.reduce((s, r) => s + r.totalCount, 0);
    const c = matched.reduce((s, r) => s + r.correctCount, 0);
    const ms = matched.reduce((s, r) => s + r.durationMs, 0);
    const focusSec = focusSessions
      .filter((f) => d.test(new Date(f.timestamp).getHours()))
      .reduce((s, f) => s + f.actualSeconds, 0);
    return {
      id: d.id,
      label: d.label,
      hoursHint: d.hoursHint,
      questions: q,
      accuracy: q > 0 ? Math.round((c / q) * 100) : 0,
      avgSec: q > 0 ? Math.round((ms / 1000 / q) * 10) / 10 : 0,
      focusMinutes: Math.round(focusSec / 60),
    };
  });

  const active = slots.filter((s) => s.questions >= 5);
  const bestAcc = active.slice().sort((a, b) => b.accuracy - a.accuracy || b.questions - a.questions)[0];
  const bestVolume = slots.slice().sort((a, b) => b.focusMinutes + b.questions - (a.focusMinutes + a.questions))[0];

  if (!bestAcc) {
    return {
      slots,
      goldenStudyLabel: '上午（建议 09:00–11:00）',
      goldenMemoryLabel: '清晨 / 睡前 15 分钟',
      advice: '样本积累中：完成 2 组以上分时段练习后，将自动为你画出真实黄金提分时段。',
    };
  }

  return {
    slots,
    goldenStudyLabel: `${bestAcc.label}（${bestAcc.hoursHint} · 正确率 ${bestAcc.accuracy}%）`,
    goldenMemoryLabel: `${bestVolume.label}（${bestVolume.hoursHint}）`,
    advice: `你的高精度黄金段落在「${bestAcc.label}」（${bestAcc.accuracy}%，均值 ${bestAcc.avgSec}s/题），适合安排资料分析与判断推理整组冲刺；其余碎片时段适合 90 秒 FSRS 抢救记忆。`,
  };
}

export interface ScoreAxis {
  id: 'data' | 'verbal' | 'judgment' | 'quant' | 'common' | 'shenlun';
  label: string;
  score: number; // 0..100
  sampleCount: number;
}

export interface RoiTarget {
  axisId: ScoreAxis['id'];
  label: string;
  currentAcc: number;
  potentialGain: number;
  reason: string;
}

export interface ScorePredictionReport {
  axes: ScoreAxis[];
  estimatedScore: number; // out of 100
  targetScore: number;
  gapPoints: number;
  topRoiTargets: RoiTarget[];
  weeklyPrescription: string[];
}

export function computeScorePrediction(
  records: PracticeRecord[] = [],
  mistakes: MistakeItem[] = [],
  mockExams: MockExamEntry[] = []
): ScorePredictionReport {
  const calc = (cats: string[], weightDefault: number): { acc: number; n: number } => {
    const list = records.filter((r) => cats.includes(r.category));
    const n = list.reduce((s, r) => s + r.totalCount, 0);
    if (n === 0) return { acc: weightDefault, n: 0 };
    const c = list.reduce((s, r) => s + r.correctCount, 0);
    return { acc: Math.round((c / n) * 100), n };
  };

  const data = calc(['data_analysis', 'one_table'], 58);
  const verbal = calc(['idioms'], 62);
  const judgment = calc(['judgment'], 60);
  const quant = calc(['basic_calc', 'number_series'], 52);
  const common = calc(['common_sense', 'theory'], 55);
  const shenlun = calc(['shenlun'], 64);

  const axes: ScoreAxis[] = [
    { id: 'data', label: '资料分析', score: data.acc, sampleCount: data.n },
    { id: 'verbal', label: '言语理解', score: verbal.acc, sampleCount: verbal.n },
    { id: 'judgment', label: '判断推理', score: judgment.acc, sampleCount: judgment.n },
    { id: 'quant', label: '数量速算', score: quant.acc, sampleCount: quant.n },
    { id: 'common', label: '政治常识', score: common.acc, sampleCount: common.n },
    { id: 'shenlun', label: '申论规范', score: shenlun.acc, sampleCount: shenlun.n },
  ];

  // Weighted Xingce benchmark prediction
  let est =
    data.acc * 0.24 +
    verbal.acc * 0.25 +
    judgment.acc * 0.24 +
    quant.acc * 0.12 +
    common.acc * 0.15;
  if (mockExams.length > 0) {
    const latestMock = mockExams[0].totalScore;
    est = est * 0.6 + latestMock * 0.4;
  }
  const estimatedScore = Math.round(Math.max(35, Math.min(92, est)) * 10) / 10;
  const targetScore = 75;
  const gapPoints = Math.max(0, Math.round((targetScore - estimatedScore) * 10) / 10);

  const activeMistakes = mistakes.filter((m) => !m.mastered).length;
  const roiWeights: Record<ScoreAxis['id'], { maxCap: number; coef: number; reason: string }> = {
    data: { maxCap: 90, coef: 0.24, reason: '资料分析高权重且套路固定，提速稳准最易拿满' },
    judgment: { maxCap: 85, coef: 0.24, reason: '图推规律与逻辑推理提纯后稳定性极高' },
    verbal: { maxCap: 84, coef: 0.25, reason: '易混成语 + 行文 X 光结构定位能快速消歧' },
    common: { maxCap: 78, coef: 0.15, reason: '政治理论与新法情景快判性价比高' },
    quant: { maxCap: 75, coef: 0.12, reason: '1 分钟秒杀模板抢拿简单与中档题即可大幅甩开对手' },
    shenlun: { maxCap: 82, coef: 0.15, reason: '规范词转换与踩分要素提取直接决定材料题得分率' },
  };

  const topRoiTargets: RoiTarget[] = axes
    .map((ax) => {
      const cfg = roiWeights[ax.id];
      const headroom = Math.max(0, cfg.maxCap - ax.score);
      const gain = Math.round(headroom * cfg.coef * 10) / 10;
      return {
        axisId: ax.id,
        label: ax.label,
        currentAcc: ax.score,
        potentialGain: gain,
        reason: cfg.reason,
      };
    })
    .sort((a, b) => b.potentialGain - a.potentialGain)
    .slice(0, 3);

  const weeklyPrescription: string[] = [
    `优先攻坚「${topRoiTargets[0].label}」（当前估算掌握 ${topRoiTargets[0].currentAcc}%），预计可贡献 +${topRoiTargets[0].potentialGain} 分提升空间。`,
    activeMistakes > 0
      ? `当前错题本有 ${activeMistakes} 题待消化，建议每天用 90 秒 FSRS 抢救队列清掉 6–8 张临界记忆卡。`
      : '继续保持低错题堆积，可每周加做 1 次 60 题或 130 题全真模考校正考场配时。',
    `将「${topRoiTargets[1].label}」纳入未来 7 天核心排课，重点使用实验室中的秒杀模板与错因归类。`,
  ];

  return {
    axes,
    estimatedScore,
    targetScore,
    gapPoints,
    topRoiTargets,
    weeklyPrescription,
  };
}
