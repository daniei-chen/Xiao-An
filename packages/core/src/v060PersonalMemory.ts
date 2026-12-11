import { CustomMemoryCard, PracticeRecord } from './types.js';

export type SubjectQuadrantId = 'slow_wrong' | 'slow_right' | 'fast_wrong' | 'fast_right';

export type SubjectTargetRouteHint =
  | 'verbal_micro'
  | 'judgment_micro'
  | 'data_analysis'
  | 'basic_calc'
  | 'common_sense'
  | 'shenlun'
  | 'cognitive_radar';

export interface SubjectSpeedAccuracyItem {
  subjectKey: string;
  label: string;
  attempts: number;
  correctCount: number;
  accuracy: number;
  avgSec: number;
  quadrant: SubjectQuadrantId;
  quadrantLabel: string;
  suggestion: string;
  routeHint: SubjectTargetRouteHint;
}

const BULK_HEADER_FRONTS = new Set(['front', 'question', 'q', '正面', '题面', '问题', '关键词']);
const BULK_HEADER_BACKS = new Set(['back', 'answer', 'a', '背面', '答案', '解析', '释义']);

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function stableCardId(front: string, back: string, idx: number, nowMs: number): string {
  let hash = 2166136261;
  const seed = `${front}\u0000${back}`;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `mc_${(hash >>> 0).toString(36)}_${nowMs.toString(36)}_${idx}`;
}

function splitCsvFields(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

function parseSingleBulkLine(line: string): { front: string; back: string; tag?: string } | null {
  const clean = line.replace(/^\s*(?:[-*]|\d+[.)、])\s+/, '').trim();
  if (!clean) return null;

  if (clean.includes('::')) {
    const parts = clean.split('::').map((p) => p.trim());
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return { front: parts[0], back: parts[1], tag: parts[2] || undefined };
    }
  }

  if (clean.includes('|')) {
    const rawParts = clean.split('|').map((p) => p.trim());
    const parts = rawParts.filter((p, idx) => !(idx === 0 || idx === rawParts.length - 1 ? p === '' : false));
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return { front: parts[0], back: parts[1], tag: parts[2] || undefined };
    }
  }

  if (clean.includes('\t')) {
    const parts = clean.split('\t').map((p) => p.trim());
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return { front: parts[0], back: parts[1], tag: parts[2] || undefined };
    }
  }

  if (clean.includes(',') || clean.includes('，')) {
    const normalized = clean.includes(',') ? clean : clean.replace(/，/g, ',');
    const parts = splitCsvFields(normalized);
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return { front: parts[0], back: parts[1], tag: parts[2] || undefined };
    }
  }

  return null;
}

/**
 * 零依赖批量解析私人记忆卡：支持 `正面 :: 背面[::标签]`、`正面 | 背面 | 标签`、TSV 与 CSV，
 * 自动跳过表头（如 `front,back` / `正面,背面`）、空行及重复杂项。
 */
export function parseBulkMemoryCards(
  rawText: string,
  defaultTag = '自建笔记',
  nowMs = Date.now()
): CustomMemoryCard[] {
  const cleanDefaultTag = String(defaultTag || '自建笔记').trim().slice(0, 32) || '自建笔记';
  const lines = stripBom(String(rawText ?? '')).split(/\r?\n/);
  const cards: CustomMemoryCard[] = [];
  const seenFronts = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine || rawLine.startsWith('#') || rawLine.startsWith('>') || /^[-|:=\s]+$/.test(rawLine)) continue;
    const parsed = parseSingleBulkLine(rawLine);
    if (!parsed) continue;

    const frontLower = parsed.front.toLowerCase();
    const backLower = parsed.back.toLowerCase();
    if (BULK_HEADER_FRONTS.has(frontLower) && BULK_HEADER_BACKS.has(backLower)) {
      continue;
    }

    const front = parsed.front.slice(0, 240);
    const back = parsed.back.slice(0, 600);
    const tag = (parsed.tag || cleanDefaultTag).trim().slice(0, 32) || cleanDefaultTag;
    const dedupKey = `${front.toLowerCase()}__${back.toLowerCase()}`;
    if (seenFronts.has(dedupKey)) continue;
    seenFronts.add(dedupKey);

    cards.push({
      id: stableCardId(front, back, cards.length, nowMs),
      front,
      back,
      tag,
      source: 'bulk_import',
      createdAt: nowMs,
      updatedAt: nowMs,
    });
    if (cards.length >= 200) break;
  }

  return cards;
}

/** 导出私人记忆卡为可直接二次导入的 Markdown (`正面 :: 背面 :: 标签`) 清单。 */
export function exportMemoryCardsToMarkdown(
  cards: readonly CustomMemoryCard[],
  nowMs = Date.now()
): string {
  const dateStr = new Date(nowMs).toISOString().slice(0, 10);
  const header = [
    `# 小岸 · 私人记忆卡备份（${dateStr}）`,
    '',
    `> 共 ${cards.length} 张记忆卡；每行采用 \`正面 :: 背面 :: 标签\` 格式，可直接粘贴回导入框恢复。`,
    '',
  ];
  const rows = cards.map((c) => {
    const f = String(c.front || '').replace(/\r?\n+/g, ' ').replace(/::/g, '：').trim();
    const b = String(c.back || '').replace(/\r?\n+/g, ' ').replace(/::/g, '：').trim();
    const t = String(c.tag || '自建笔记').replace(/\r?\n+/g, ' ').replace(/::/g, '：').trim();
    return `${f} :: ${b} :: ${t}`;
  });
  return [...header, ...rows, ''].join('\n');
}

interface SubjectBucketSpec {
  key: string;
  label: string;
  targetSec: number;
  routeHint: SubjectTargetRouteHint;
  suggestionSlowWrong: string;
  suggestionSlowRight: string;
  suggestionFastWrong: string;
  suggestionFastRight: string;
}

const SUBJECT_SPECS: Record<string, SubjectBucketSpec> = {
  verbal: {
    key: 'verbal',
    label: '言语理解',
    targetSec: 28,
    routeHint: 'verbal_micro',
    suggestionSlowWrong: '建议优先刷「言语双词微差 / 排序捆绑」，抓对应线索减少纠结',
    suggestionSlowRight: '正确率过关但偏慢，开启「450ms 极速流 + 10s 定时」压缩单题犹豫',
    suggestionFastWrong: '作答过快易掉语境坑，先划排除线再锁关键词',
    suggestionFastRight: '言语语感与配速双稳，按 FSRS 到期周期巩固即可',
  },
  judgment: {
    key: 'judgment',
    label: '判断推理',
    targetSec: 32,
    routeHint: 'judgment_micro',
    suggestionSlowWrong: '建议切换「特征图 3 秒反应 / 朴素逻辑突破口」，先锁定口诀再做题',
    suggestionSlowRight: '准确率达标但耗时较长，用翻译推理 3 秒换算提速反射',
    suggestionFastWrong: '警惕必要条件逆否偷换与削弱/加强方向反选',
    suggestionFastRight: '逻辑判断反应稳健，继续保持秒锁节奏',
  },
  data: {
    key: 'data',
    label: '资料分析',
    targetSec: 35,
    routeHint: 'data_analysis',
    suggestionSlowWrong: '先练「5 秒公式瞬识 + 截位直除」，避免公式误判和硬算卡顿',
    suggestionSlowRight: '正确率高但算得偏慢，加练百化分与 10 秒不动笔估算',
    suggestionFastWrong: '注意时间段、单位与同比环比陷阱，先排坑再下手',
    suggestionFastRight: '公式识别与估算配速俱佳，堪称拿分基本盘',
  },
  quant: {
    key: 'quant',
    label: '数理 / 速算',
    targetSec: 22,
    routeHint: 'basic_calc',
    suggestionSlowWrong: '回归速算三维诊断与数量秒杀 5 法，优先拿下必拿基础题',
    suggestionSlowRight: '能算对但耗时长，用自适应配速 10 题压缩心算步数',
    suggestionFastWrong: '口算尾数/进位易跳步，稳住两位数加减与除数取前两位',
    suggestionFastRight: '数感与速算手感在线，保持每天 3 分钟热身即可',
  },
  humanities: {
    key: 'humanities',
    label: '常识 / 政治',
    targetSec: 18,
    routeHint: 'common_sense',
    suggestionSlowWrong: '改用「红蓝秒判 / 一字之差」单手闪卡强化高频原话',
    suggestionSlowRight: '耗时偏久说明提取不够自动化，早晚用磨耳朵电台强化记忆',
    suggestionFastWrong: '重点盯防时间线张冠李戴与政策主谓宾偷换',
    suggestionFastRight: '常识政治直觉灵敏，注意定期用 FSRS 防遗忘',
  },
  shenlun: {
    key: 'shenlun',
    label: '申论小题',
    targetSec: 35,
    routeHint: 'shenlun',
    suggestionSlowWrong: '加练「公文找茬 / 材料提炼小标题 / 规范词转译」建立采分框架',
    suggestionSlowRight: '采分准度稳但构思偏慢，直接复盘高分规范动词库',
    suggestionFastWrong: '避免脱离材料空泛拔高，紧扣材料原词二次概括',
    suggestionFastRight: '申论材料提炼与规范表达已成体系',
  },
};

function classifySubjectKey(record: PracticeRecord): string | null {
  const cat = String(record.category || '');
  const sub = String(record.subType || '');
  if (cat === 'idioms' || sub.includes('verbal') || sub.includes('idiom') || sub.includes('reading')) {
    return 'verbal';
  }
  if (cat === 'judgment' || sub.includes('logic') || sub.includes('analogy') || sub.includes('figure') || sub.includes('definition')) {
    return 'judgment';
  }
  if (cat === 'data_analysis' || sub.includes('data_') || sub.includes('chart')) {
    return 'data';
  }
  if (cat === 'basic_calc' || cat === 'number_series' || cat === 'quant_templates') {
    return 'quant';
  }
  if (cat === 'common_sense' || cat === 'theory' || sub.includes('politics') || sub.includes('history')) {
    return 'humanities';
  }
  if (cat === 'shenlun' || sub.includes('shenlun')) {
    return 'shenlun';
  }
  return null;
}

const QUADRANT_LABELS: Record<SubjectQuadrantId, string> = {
  slow_wrong: '又慢又错 · 优先抢救',
  slow_right: '对但偏慢 · 提速区',
  fast_wrong: '快而易错 · 审题区',
  fast_right: '又快又稳 · 巩固区',
};

/**
 * 统计近 N 天全科「速度 × 正确率」四象限诊断矩阵，为复盘 3.0 提供跨科精准加练导流。
 */
export function computeSubjectSpeedAccuracyMatrix(
  records: readonly PracticeRecord[],
  nowMs = Date.now(),
  lookbackDays = 30
): SubjectSpeedAccuracyItem[] {
  const cutoff = nowMs - Math.max(1, lookbackDays) * 86_400_000;
  const recent = records.filter((r) => (r.timestamp ?? 0) >= cutoff && r.totalCount > 0);
  const source = recent.length > 0 ? recent : records.filter((r) => r.totalCount > 0);

  const agg = new Map<string, { attempts: number; correct: number; ms: number }>();
  for (const r of source) {
    const key = classifySubjectKey(r);
    if (!key) continue;
    const prev = agg.get(key) ?? { attempts: 0, correct: 0, ms: 0 };
    prev.attempts += r.totalCount;
    prev.correct += r.correctCount;
    prev.ms += Math.max(0, r.durationMs || 0);
    agg.set(key, prev);
  }

  const items: SubjectSpeedAccuracyItem[] = [];
  for (const [key, stat] of agg.entries()) {
    const spec = SUBJECT_SPECS[key];
    if (!spec || stat.attempts <= 0) continue;
    const accuracy = Math.round((stat.correct / stat.attempts) * 100);
    const avgSec = Math.round((stat.ms / 1000 / stat.attempts) * 10) / 10;
    const isSlow = avgSec > spec.targetSec;
    const isLowAcc = accuracy < 75;
    let quadrant: SubjectQuadrantId = 'fast_right';
    let suggestion = spec.suggestionFastRight;
    if (isSlow && isLowAcc) {
      quadrant = 'slow_wrong';
      suggestion = spec.suggestionSlowWrong;
    } else if (isSlow && !isLowAcc) {
      quadrant = 'slow_right';
      suggestion = spec.suggestionSlowRight;
    } else if (!isSlow && isLowAcc) {
      quadrant = 'fast_wrong';
      suggestion = spec.suggestionFastWrong;
    }

    items.push({
      subjectKey: key,
      label: spec.label,
      attempts: stat.attempts,
      correctCount: stat.correct,
      accuracy,
      avgSec,
      quadrant,
      quadrantLabel: QUADRANT_LABELS[quadrant],
      suggestion,
      routeHint: spec.routeHint,
    });
  }

  const priority: Record<SubjectQuadrantId, number> = {
    slow_wrong: 0,
    fast_wrong: 1,
    slow_right: 2,
    fast_right: 3,
  };
  return items.sort(
    (a, b) => priority[a.quadrant] - priority[b.quadrant] || a.accuracy - b.accuracy || b.avgSec - a.avgSec
  );
}
