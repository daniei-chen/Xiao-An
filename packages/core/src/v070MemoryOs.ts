import type {
  CustomMemoryCard,
  FocusSession,
  MistakeItem,
  ModuleCategory,
  PracticeRecord,
  SyncPayload,
} from './types.js';
import { parseBulkMemoryCards } from './v060PersonalMemory.js';

export interface ClozeSegment {
  text: string;
  isCloze: boolean;
  clozeIndex: number;
}

const CLOZE_TOKEN_RE = /(\{\{[^{}\n]+\}\}|\*\*[^*\n]+\*\*|==[^=\n]+==|【[^【】\n]{1,36}】)/g;

/**
 * Parse inline cloze markers (`{{...}}`, `**...**`, `==...==`, `【...】`) into segments
 * for interactive one-tap reveal inside 3D flashcards and A4 foldable sheets.
 */
export function parseClozeSegments(rawText: string): ClozeSegment[] {
  const source = String(rawText ?? '');
  if (!source) return [];

  const segments: ClozeSegment[] = [];
  let lastIndex = 0;
  let clozeIndex = 0;
  CLOZE_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = CLOZE_TOKEN_RE.exec(source)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: source.slice(lastIndex, match.index),
        isCloze: false,
        clozeIndex: -1,
      });
    }
    const token = match[0];
    let inner = token;
    if (token.startsWith('{{') && token.endsWith('}}')) {
      inner = token.slice(2, -2).trim();
    } else if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('==') && token.endsWith('=='))) {
      inner = token.slice(2, -2).trim();
    } else if (token.startsWith('【') && token.endsWith('】')) {
      inner = token.slice(1, -1).trim();
    }
    if (inner) {
      segments.push({
        text: inner,
        isCloze: true,
        clozeIndex: clozeIndex++,
      });
    } else {
      segments.push({
        text: token,
        isCloze: false,
        clozeIndex: -1,
      });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < source.length) {
    segments.push({
      text: source.slice(lastIndex),
      isCloze: false,
      clozeIndex: -1,
    });
  }
  return segments;
}

export interface CustomReviewFilter {
  category?: ModuleCategory | 'all';
  causeTag?: string;
  onlyUncertain?: boolean;
  onlyUnreviewed?: boolean;
  includeMastered?: boolean;
  limit?: number;
}

/**
 * Build a targeted review batch from existing mistakes using cause tags, uncertain flags,
 * zero-review status, and subject filters. Prioritizes unmastered and uncertain items.
 */
export function buildCustomReviewBatchFromMistakes(
  mistakes: MistakeItem[],
  filter: CustomReviewFilter = {}
): MistakeItem[] {
  const {
    category = 'all',
    causeTag,
    onlyUncertain = false,
    onlyUnreviewed = false,
    includeMastered = false,
    limit = 15,
  } = filter;

  const filtered = mistakes.filter((item) => {
    if (!includeMastered && item.mastered && !(onlyUncertain && item.uncertain)) return false;
    if (category !== 'all' && item.category !== category) return false;
    if (causeTag && item.causeTag !== causeTag) return false;
    if (onlyUncertain && !item.uncertain) return false;
    if (onlyUnreviewed && (item.reviewCount ?? 0) > 0) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const uDiff = Number(Boolean(b.uncertain)) - Number(Boolean(a.uncertain));
    if (uDiff !== 0) return uDiff;
    const revDiff = (a.reviewCount ?? 0) - (b.reviewCount ?? 0);
    if (revDiff !== 0) return revDiff;
    return (b.timestamp ?? 0) - (a.timestamp ?? 0);
  });

  return sorted.slice(0, Math.max(1, limit));
}

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderHtmlCloze(text: string): string {
  const segs = parseClozeSegments(text);
  if (segs.length === 0) return '';
  return segs
    .map((s) => (s.isCloze ? `<span class="cloze-blank" title="${escapeHtml(s.text)}">______</span>` : escapeHtml(s.text)))
    .join('');
}

export interface PocketFoldableOptions {
  cards: CustomMemoryCard[];
  mistakes: MistakeItem[];
  examName?: string;
  targetDate?: string;
  maxCards?: number;
  maxMistakes?: number;
}

/**
 * Generate a clean, self-contained A4 two-column foldable revision sheet in HTML
 * (left column: prompts/clozes; right column: answers & user mnemonics).
 */
export function buildPocketFoldableHtml(options: PocketFoldableOptions): string {
  const {
    cards,
    mistakes,
    examName = '公考冲刺',
    targetDate,
    maxCards = 30,
    maxMistakes = 25,
  } = options;

  const sortedCards = [...cards]
    .sort((a, b) => Number(Boolean(b.starred)) - Number(Boolean(a.starred)) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, maxCards);

  const pendingMistakes = mistakes
    .filter((m) => !m.mastered || m.uncertain)
    .slice(0, maxMistakes);

  const cardRows = sortedCards
    .map((card, idx) => {
      const tagBadge = escapeHtml(card.deck || card.tag || '笔记');
      const frontHtml = renderHtmlCloze(card.front);
      const backText = escapeHtml(card.back);
      const mnemonicLine = card.mnemonic
        ? `<div class="mnemonic">口诀：${escapeHtml(card.mnemonic)}</div>`
        : '';
      return `<tr>
        <td class="col-q"><span class="idx">${idx + 1}.</span> <span class="badge">${tagBadge}</span> ${frontHtml}</td>
        <td class="col-a"><strong>${backText}</strong>${mnemonicLine}</td>
      </tr>`;
    })
    .join('\n');

  const mistakeRows = pendingMistakes
    .map((m, idx) => {
      const label = escapeHtml(m.subTypeLabel || m.category);
      const promptShort = escapeHtml(m.prompt.replace(/\s+/g, ' ').slice(0, 96));
      const ans = escapeHtml(m.expectedAnswer);
      const cause = m.causeTag ? `<span class="cause">[${escapeHtml(m.causeTag)}]</span> ` : '';
      const mnemonic = m.userMnemonic ? `<div class="mnemonic">口诀：${escapeHtml(m.userMnemonic)}</div>` : '';
      const hint = escapeHtml((m.formula || m.explanation || '').replace(/\s+/g, ' ').slice(0, 100));
      return `<tr>
        <td class="col-q"><span class="idx">M${idx + 1}.</span> <span class="badge">${label}</span>${cause}${promptShort}</td>
        <td class="col-a"><strong>${ans}</strong>${mnemonic}${hint ? `<div class="note">${hint}</div>` : ''}</td>
      </tr>`;
    })
    .join('\n');

  const subtitle = targetDate ? `${escapeHtml(examName)} · 目标 ${escapeHtml(targetDate)}` : escapeHtml(examName);

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>小岸 · 考前口袋双栏挖空折页</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; color: #111827; margin: 0; padding: 16px; background: #f8fafc; font-size: 12px; line-height: 1.5; }
  .sheet { max-width: 960px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 18px 20px; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #0070e0; padding-bottom: 8px; margin-bottom: 12px; }
  h1 { font-size: 17px; margin: 0; color: #0f172a; }
  .meta { color: #475569; font-size: 11px; }
  .tip { background: #eff6ff; color: #1e40af; padding: 6px 10px; border-radius: 6px; margin-bottom: 12px; font-size: 11px; }
  h2 { font-size: 13px; margin: 14px 0 6px; color: #1d4ed8; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; word-break: break-word; }
  th { background: #f1f5f9; font-weight: 700; text-align: left; }
  .col-q { width: 52%; border-right: 2px dashed #64748b; }
  .col-a { width: 48%; }
  .idx { font-weight: 700; color: #0070e0; }
  .badge { display: inline-block; background: #e2e8f0; color: #334155; border-radius: 4px; padding: 0 5px; font-size: 10px; margin-right: 4px; }
  .cause { color: #b45309; font-weight: 600; font-size: 11px; }
  .cloze-blank { display: inline-block; min-width: 44px; border-bottom: 1px solid #1e293b; text-align: center; color: #64748b; }
  .mnemonic { margin-top: 3px; color: #7c3aed; font-weight: 600; }
  .note { margin-top: 2px; color: #475569; font-size: 11px; }
  .actions { margin-bottom: 10px; display: flex; gap: 8px; }
  .btn { border: 1px solid #cbd5e1; background: #ffffff; border-radius: 6px; padding: 6px 12px; cursor: pointer; font-size: 12px; }
  .btn-primary { background: #0070e0; color: #ffffff; border-color: #0070e0; }
  @media print {
    body { background: #ffffff; padding: 0; }
    .sheet { border: none; padding: 0; max-width: none; }
    .no-print { display: none !important; }
    tr { break-inside: avoid; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="actions no-print">
      <button class="btn btn-primary" onclick="window.print()">打印 A4 折页</button>
    </div>
    <header>
      <h1>小岸 · 考前口袋双栏挖空折页</h1>
      <span class="meta">${subtitle} · 记忆卡 ${sortedCards.length} 条 + 错题 ${pendingMistakes.length} 条</span>
    </header>
    <div class="tip">使用说明：沿中间虚线对折即可左手看题干遮挡自测，翻面核对右栏答案与个人防坑口诀。</div>
    ${sortedCards.length > 0 ? `<h2>一、私人高频记忆卡（共 ${sortedCards.length} 条）</h2>
    <table><thead><tr><th class="col-q">左栏 · 题面 / 挖空自测</th><th class="col-a">右栏 · 答案 / 防坑口诀</th></tr></thead><tbody>${cardRows}</tbody></table>` : ''}
    ${pendingMistakes.length > 0 ? `<h2>二、未攻克 / 犹豫错题口袋卡（共 ${pendingMistakes.length} 条）</h2>
    <table><thead><tr><th class="col-q">左栏 · 易错题干</th><th class="col-a">右栏 · 正解与口诀</th></tr></thead><tbody>${mistakeRows}</tbody></table>` : ''}
  </div>
</body>
</html>`;
}

export interface SyncDiffItem {
  key: 'records' | 'mistakes' | 'customMemoryCards' | 'todos' | 'idiomProgress' | 'focusSessions';
  label: string;
  localCount: number;
  remoteCount: number;
  delta: number;
}

export interface SyncDiffSummary {
  items: SyncDiffItem[];
  localUpdatedAt: number;
  remoteUpdatedAt: number;
  hasMajorDelta: boolean;
  summaryText: string;
}

/**
 * Compare local and remote SyncPayload item counts so the user can review
 * major differences before applying a cloud restore or pull.
 */
export function computeSyncDiffSummary(local: SyncPayload, remote: SyncPayload): SyncDiffSummary {
  const items: SyncDiffItem[] = [
    {
      key: 'records',
      label: '练习记录',
      localCount: local.records?.length ?? 0,
      remoteCount: remote.records?.length ?? 0,
      delta: (remote.records?.length ?? 0) - (local.records?.length ?? 0),
    },
    {
      key: 'mistakes',
      label: '错题本',
      localCount: local.mistakes?.length ?? 0,
      remoteCount: remote.mistakes?.length ?? 0,
      delta: (remote.mistakes?.length ?? 0) - (local.mistakes?.length ?? 0),
    },
    {
      key: 'customMemoryCards',
      label: '私人记忆卡',
      localCount: local.auxiliaryState?.customMemoryCards?.length ?? 0,
      remoteCount: remote.auxiliaryState?.customMemoryCards?.length ?? 0,
      delta: (remote.auxiliaryState?.customMemoryCards?.length ?? 0) - (local.auxiliaryState?.customMemoryCards?.length ?? 0),
    },
    {
      key: 'todos',
      label: '计划待办',
      localCount: (local.planTodos ?? []).filter((t) => !t.deleted).length,
      remoteCount: (remote.planTodos ?? []).filter((t) => !t.deleted).length,
      delta:
        (remote.planTodos ?? []).filter((t) => !t.deleted).length -
        (local.planTodos ?? []).filter((t) => !t.deleted).length,
    },
    {
      key: 'idiomProgress',
      label: '词条进度',
      localCount: Object.keys(local.idiomProgress ?? {}).length,
      remoteCount: Object.keys(remote.idiomProgress ?? {}).length,
      delta: Object.keys(remote.idiomProgress ?? {}).length - Object.keys(local.idiomProgress ?? {}).length,
    },
    {
      key: 'focusSessions',
      label: '专注计时',
      localCount: local.focusSessions?.length ?? 0,
      remoteCount: remote.focusSessions?.length ?? 0,
      delta: (remote.focusSessions?.length ?? 0) - (local.focusSessions?.length ?? 0),
    },
  ];

  const hasMajorDelta = items.some((it) => {
    const absDelta = Math.abs(it.delta);
    if (it.localCount > 0 && it.remoteCount === 0) return true;
    if (absDelta >= 15) return true;
    if (it.localCount >= 5 && absDelta / it.localCount >= 0.35) return true;
    return false;
  });

  const nonZero = items.filter((it) => it.delta !== 0);
  const summaryText =
    nonZero.length === 0
      ? '本地与云端核心计数一致'
      : nonZero.map((it) => `${it.label} ${it.localCount}→${it.remoteCount}`).join(' · ');

  return {
    items,
    localUpdatedAt: local.updatedAt ?? 0,
    remoteUpdatedAt: remote.updatedAt ?? 0,
    hasMajorDelta,
    summaryText,
  };
}

export interface WindowStats {
  questions: number;
  correct: number;
  accuracy: number;
  avgSec: number;
  focusMinutes: number;
  sessions: number;
}

export interface WeeklyComparisonSummary {
  thisWeek: WindowStats;
  lastWeek: WindowStats;
  deltaQuestions: number;
  deltaAccuracy: number;
  deltaAvgSec: number;
  deltaFocusMinutes: number;
  verdict: string;
}

const DAY_MS = 86_400_000;

function summarizeWindow(
  records: PracticeRecord[],
  focusSessions: FocusSession[],
  startMs: number,
  endMs: number
): WindowStats {
  let questions = 0;
  let correct = 0;
  let totalSec = 0;
  let sessions = 0;
  for (const r of records) {
    if (r.timestamp < startMs || r.timestamp >= endMs) continue;
    sessions++;
    questions += Math.max(0, r.totalCount);
    correct += Math.max(0, r.correctCount);
    totalSec += Math.max(0, r.durationMs) / 1000;
  }
  let focusSec = 0;
  for (const f of focusSessions) {
    if (f.timestamp < startMs || f.timestamp >= endMs) continue;
    focusSec += Math.max(0, f.actualSeconds);
  }
  const accuracy = questions > 0 ? Math.round((correct / questions) * 100) : 0;
  const avgSec = questions > 0 ? Math.round((totalSec / questions) * 10) / 10 : 0;
  return {
    questions,
    correct,
    accuracy,
    avgSec,
    focusMinutes: Math.round(focusSec / 60),
    sessions,
  };
}

/**
 * Compare rolling 7-day learning volume, accuracy, pace, and focus minutes against the prior 7 days.
 */
export function computeWeeklyComparison(
  records: PracticeRecord[],
  focusSessions: FocusSession[],
  nowMs = Date.now()
): WeeklyComparisonSummary {
  const thisStart = nowMs - 7 * DAY_MS;
  const lastStart = nowMs - 14 * DAY_MS;
  const thisWeek = summarizeWindow(records, focusSessions, thisStart, nowMs + 1);
  const lastWeek = summarizeWindow(records, focusSessions, lastStart, thisStart);

  const deltaQuestions = thisWeek.questions - lastWeek.questions;
  const deltaAccuracy = thisWeek.accuracy - lastWeek.accuracy;
  const deltaAvgSec = Math.round((thisWeek.avgSec - lastWeek.avgSec) * 10) / 10;
  const deltaFocusMinutes = thisWeek.focusMinutes - lastWeek.focusMinutes;

  let verdict = '本周刚起步，先刷一组 5 秒微专练建立手感。';
  if (thisWeek.questions > 0 && lastWeek.questions === 0) {
    verdict = `本周完成 ${thisWeek.questions} 题、正确率 ${thisWeek.accuracy}%，节奏已经稳步启动。`;
  } else if (deltaAccuracy > 0 && deltaAvgSec <= 0) {
    verdict = `提速又提准：正确率 +${deltaAccuracy}% 且单题耗时变化 ${deltaAvgSec}s。`;
  } else if (deltaAccuracy < -3) {
    verdict = `正确率小幅回落 ${deltaAccuracy}% ，建议优先刷一轮错题回炉与 FSRS 抢救。`;
  } else if (deltaQuestions >= 0) {
    verdict = `本周刷题 ${deltaQuestions >= 0 ? '+' : ''}${deltaQuestions} 题，继续保持每日 10 分钟微循环。`;
  }

  return {
    thisWeek,
    lastWeek,
    deltaQuestions,
    deltaAccuracy,
    deltaAvgSec,
    deltaFocusMinutes,
    verdict,
  };
}

export interface DailyGoldenStep {
  id: 'rescue' | 'reflex' | 'mistakes';
  stepNumber: 1 | 2 | 3;
  title: string;
  subtitle: string;
  targetCount: number;
  done: boolean;
  route:
    | { kind: 'rescue' }
    | { kind: 'fragment_mix' }
    | { kind: 'view'; view: string };
}

export interface DailyGoldenCombo {
  minutes: 5 | 10 | 15;
  steps: DailyGoldenStep[];
  progressText: string;
  completedSteps: number;
}

/**
 * Orchestrate a zero-decision daily 5/10/15-minute golden practice flow
 * aligned with FSRS due backlog, weakest subject, and sprint mode.
 */
export function buildDailyGoldenCombo(input: {
  minutes?: 5 | 10 | 15;
  rescueCount: number;
  weakSubject?: ModuleCategory;
  weakLabel?: string;
  sprintMode?: boolean;
  todayAnswered: number;
  dailyGoal: number;
  pendingMistakeCount: number;
}): DailyGoldenCombo {
  const minutes: 5 | 10 | 15 = input.minutes === 5 || input.minutes === 15 ? input.minutes : 10;
  const factor = minutes === 5 ? 0.6 : minutes === 15 ? 1.5 : 1;

  const rescueTarget = input.rescueCount > 0 ? Math.min(input.rescueCount, Math.round(10 * factor)) : 0;
  const reflexTarget = Math.max(5, Math.round(10 * factor));
  const mistakeTarget = input.pendingMistakeCount > 0 ? Math.min(input.pendingMistakeCount, Math.round(8 * factor)) : 5;

  const step1Done = rescueTarget === 0;
  const step2Done = input.todayAnswered >= Math.min(input.dailyGoal, reflexTarget);
  const step3Done = input.pendingMistakeCount === 0 || input.todayAnswered >= input.dailyGoal;

  const weakText = input.weakLabel ? `聚焦薄弱项：${input.weakLabel}` : '全科 5 秒条件反射混刷';
  const sprintHint = input.sprintMode ? '考前冲刺：高频法条/公式/干扰项排雷' : weakText;

  const steps: DailyGoldenStep[] = [
    {
      id: 'rescue',
      stepNumber: 1,
      title: step1Done ? 'FSRS 临界卡已清零' : `FSRS 临界抢救 · ${rescueTarget} 项`,
      subtitle: step1Done ? '当前没有到期卡，可直接进第 2 步' : '趁遗忘曲线临界点前先捞回记忆强度',
      targetCount: rescueTarget,
      done: step1Done,
      route: { kind: 'rescue' },
    },
    {
      id: 'reflex',
      stepNumber: 2,
      title: `5 秒条件反射 · ${reflexTarget} 题`,
      subtitle: sprintHint,
      targetCount: reflexTarget,
      done: step2Done,
      route: { kind: 'fragment_mix' },
    },
    {
      id: 'mistakes',
      stepNumber: 3,
      title: input.pendingMistakeCount > 0 ? `错题/犹豫回炉 · ${mistakeTarget} 题` : '错题本已清空 · 磨耳朵巩固',
      subtitle: input.pendingMistakeCount > 0 ? '重做未掌握或带「? 犹豫」标记的题' : '复盘区巩固一条防坑口诀即可收工',
      targetCount: mistakeTarget,
      done: step3Done,
      route: { kind: 'view', view: 'review' },
    },
  ];

  const completedSteps = steps.filter((s) => s.done).length;
  return {
    minutes,
    steps,
    completedSteps,
    progressText: `已完成 ${completedSteps}/3 步 · 今日 ${input.todayAnswered}/${input.dailyGoal} 题`,
  };
}

export interface SharedImportClassification {
  kind: 'bulk_cards' | 'single_card' | 'idiom_lookup' | 'shenlun_quote';
  title: string;
  cards: Array<{ front: string; back: string; tag: string; deck?: string }>;
}

/**
 * Smart classifier for incoming Android ACTION_SEND or clipboard shared text.
 */
export function classifySharedImportText(rawText: string, nowMs = Date.now()): SharedImportClassification {
  const clean = String(rawText ?? '').trim();
  if (!clean) {
    return { kind: 'single_card', title: '空文本', cards: [] };
  }

  const parsedBulk = parseBulkMemoryCards(clean, '分享导入', nowMs);
  if (parsedBulk.length >= 2) {
    return {
      kind: 'bulk_cards',
      title: `识别到 ${parsedBulk.length} 条可导入笔记`,
      cards: parsedBulk.map((c) => ({
        front: c.front,
        back: c.back,
        tag: c.tag,
        deck: '分享导入',
      })),
    };
  }

  const colonMatch = clean.match(/^([^\n：:]{2,28})[：:]\s*(.+)$/s);
  if (colonMatch) {
    return {
      kind: 'single_card',
      title: `词条/考点摘录：${colonMatch[1].trim()}`,
      cards: [
        {
          front: colonMatch[1].trim(),
          back: colonMatch[2].trim().slice(0, 500),
          tag: '分享摘录',
          deck: '分享导入',
        },
      ],
    };
  }

  const hasExplicitPairSep = /::|\||\t/.test(clean);
  if (parsedBulk.length === 1 && hasExplicitPairSep) {
    const one = parsedBulk[0];
    return {
      kind: 'single_card',
      title: '识别到 1 条问答记忆卡',
      cards: [{ front: one.front, back: one.back, tag: one.tag, deck: '分享导入' }],
    };
  }

  const compact = clean.replace(/\s+/g, '');
  if (compact.length <= 16 && !clean.includes('\n')) {
    return {
      kind: 'idiom_lookup',
      title: `短词速查与建卡：${clean}`,
      cards: [
        {
          front: clean,
          back: '来自系统分享（待补充用法或搭配）',
          tag: '生词速记',
          deck: '词库摘录',
        },
      ],
    };
  }

  const headline = clean.split(/[。！？\n]/)[0]?.trim().slice(0, 36) || '申论/时政金句';
  return {
    kind: 'shenlun_quote',
    title: `识别到规范/材料金句（${clean.length} 字）`,
    cards: [
      {
        front: headline,
        back: clean.slice(0, 560),
        tag: '申论金句',
        deck: '申论素材',
      },
    ],
  };
}
