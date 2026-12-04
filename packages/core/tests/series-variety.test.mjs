import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateDataAnalysisQuestion,
  generateNumberSeriesQuestion,
} from '../dist/esm/index.js';

/* ============================================================================
 * 题库多样性 / 形态回归门禁
 * ----------------------------------------------------------------------------
 * 1. 机械划分（split）：旧实现 l = startL+2i、r = l+diff+i，拼成四位数后相邻差恒为
 *    201，整个题型退化成公差 201 的等差数列，与「多位数拆前后段」的题型名不符。
 *    现在要求前段等差、后段作差递增，相邻差逐项变化。
 * 2. 分数数列 independent：旧实现种子 1..4 / 3..7 且公差写死 +2/+4，2000 次采样只有
 *    17 种题面（最热 9.75%），用户反复刷同一道题。要求题面 ≥200 种、最热 <2%。
 *    最简分数（gcd = 1）与互异是此前专门修过的硬约束，这里逐项复核，防回退。
 * 3. 周期数列：三元组 [a,b,c] 中 a 与 c 有 1/8 概率相等，周期退化成 [x,y,x]，
 *    题面出现相邻重复（7，19，7，7，19，7）。要求两两不等。
 * 4. 增量比大小：旧实现只在 |g1-g2| < 8 时把 r₂ 加 6.5 重算一次且不复查，仍会出
 *    0.5% 级的擦边题。要求两项增量相对差 ≥5%，胜者判定与独立重算一致。
 * 5. 反向夹具：质数数列的交替差 / 奇偶分组二解修复不得被本次改动回退。
 *
 * 说明：split 只有 4 个可见项（blank=4），差值仅 3 个，「交替差」与「奇偶分组」
 * 在结构上无法成立，因此这里只校验形状与可解性，不需要为它写二解检测。
 * ========================================================================== */

const CF = ' ， '; // formatSeries 的分隔符
const BLANK = '(   )';
const DIFFICULTIES = ['easy', 'medium', 'hard'];

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/** 题面 -> 各项文本。 */
function termsOf(prompt) {
  return prompt.split(CF).map((part) => part.trim());
}

/** 题面 -> 可见项数字（去掉空位）。 */
function visibleOf(prompt) {
  return termsOf(prompt)
    .filter((part) => part !== BLANK)
    .map(Number);
}

/** 题面 -> 分数项；任一项不是 `a/b` 形式则返回 null。 */
function fractionTermsOf(prompt) {
  const parts = termsOf(prompt).filter((part) => part !== BLANK);
  const terms = parts.map((text) => {
    const m = /^(\d+)\/(\d+)$/.exec(text);
    if (!m) return null;
    return { text, n: Number(m[1]), d: Number(m[2]) };
  });
  if (terms.some((term) => term === null)) return null;
  return terms;
}

/** 递增差是否逐项恒定；返回公差或 null。 */
function constantStep(values) {
  if (values.length < 2) return null;
  const step = values[1] - values[0];
  for (let i = 2; i < values.length; i += 1) {
    if (values[i] - values[i - 1] !== step) return null;
  }
  return step;
}

/** 交替差读法（与生成器实现独立重算）：d0,d1,d0,d1 且 d0≠d1 时读作 v4+d0。 */
function altDiffNext(v) {
  if (v.length < 5) return null;
  const d0 = v[1] - v[0];
  const d1 = v[2] - v[1];
  if (v[3] - v[2] !== d0 || v[4] - v[3] !== d1) return null;
  if (d0 === d1) return null;
  return v[4] + d0;
}

/** 奇偶分组读法：奇位 v0,v2,v4 等差（且非恒等）时，按偶位公差外推下一项。 */
function parityNext(v) {
  if (v.length < 5) return null;
  if (v[2] - v[0] !== v[4] - v[2]) return null;
  if (v[2] === v[0]) return null;
  return v[3] + (v[3] - v[1]);
}

const isPrimeQuestion = (q) => q.subType === 'basic' && q.formula.includes('质数');

test('机械划分：3000 道都不是等差数列，前后段各自成规律且答案可由前 4 项推出', () => {
  const TOTAL = 3000;
  const diffSets = new Map();
  let count = 0;

  for (let i = 0; i < TOTAL; i += 1) {
    const q = generateNumberSeriesQuestion('split');
    assert.equal(q.subType, 'split', `split 题型标记不对：${q.prompt}`);
    count += 1;

    const parts = termsOf(q.prompt);
    assert.equal(parts.length, 5, `split 应为 5 个位置：${q.prompt}`);
    assert.equal(parts[4], BLANK, `空位必须在第 5 项：${q.prompt}`);

    const visible = visibleOf(q.prompt);
    assert.equal(visible.length, 4, `split 应有 4 个可见项：${q.prompt}`);
    assert.equal(new Set(visible).size, 4, `split 可见项重复：${q.prompt}`);

    // 每个数必须是四位数：前两位 = 前段，后两位 = 后段（两位各占 10..99）。
    const front = [];
    const back = [];
    for (const value of visible) {
      assert.ok(
        Number.isInteger(value) && value >= 1000 && value <= 9999,
        `split 每一项必须是四位数，实际 ${value}：${q.prompt}`
      );
      const f = Math.floor(value / 100);
      const b = value % 100;
      assert.ok(f >= 1 && f <= 99, `前段越界（${f}）：${q.prompt}`);
      assert.ok(b >= 1 && b <= 99, `后段越界（${b}）：${q.prompt}`);
      front.push(f);
      back.push(b);
    }

    // 相邻差必须逐项变化：至少有 2 种不同差值（等价于「不是等差数列」）。
    const diffs = visible.slice(1).map((value, idx) => value - visible[idx]);
    const distinctDiffs = new Set(diffs).size;
    assert.ok(
      distinctDiffs >= 2,
      `split 退化成等差数列（相邻差恒为 ${diffs[0]}）：${q.prompt}`
    );
    diffSets.set(distinctDiffs, (diffSets.get(distinctDiffs) ?? 0) + 1);

    // 前段：等差。
    const frontStep = front[1] - front[0];
    assert.equal(constantStep(front), frontStep, `前段不是等差数列：${q.prompt}`);
    // 后段：作差递增（二阶差恒定且非 0）——与前段的规律不同。
    const backDiffs = back.slice(1).map((value, idx) => value - back[idx]);
    const secondDiff = backDiffs[1] - backDiffs[0];
    assert.notEqual(secondDiff, 0, `后段作差没有递增：${q.prompt}`);
    assert.equal(constantStep(backDiffs), secondDiff, `后段不是「作差递增」：${q.prompt}`);

    // 答案必须能由前 4 项的两段规律推出：前段外推 + 后段二阶差外推。
    const nextFront = front[3] + frontStep;
    const nextBack = back[3] + backDiffs[2] + secondDiff;
    assert.equal(
      Number(q.expectedValue),
      nextFront * 100 + nextBack,
      `答案无法由前 4 项规律推出：${q.prompt}（应为 ${nextFront * 100 + nextBack}）`
    );
    assert.equal(q.tolerancePercent, 0);
  }

  assert.equal(count, TOTAL);
  // 形态覆盖：应同时出现「3 个差值互不相同」的题；不应有任何常数差题。
  assert.ok(diffSets.has(3), 'split 没有出现「相邻差逐项变化」的标准形态');
});

test('分数数列 independent：2000 道题面 ≥200 种、最热 <2%，且逐项最简互异', () => {
  const TOTAL = 2000;
  const promptCounts = new Map();
  let independentCount = 0;
  let badCount = 0;
  const badSamples = [];

  for (let i = 0; i < TOTAL; i += 1) {
    const q = generateNumberSeriesQuestion('fraction');
    assert.equal(q.subType, 'fraction');
    const terms = fractionTermsOf(q.prompt);
    if (terms === null || terms.length !== 4) continue;

    const stepN = constantStep(terms.map((term) => term.n));
    const stepD = constantStep(terms.map((term) => term.d));
    if (stepN === null || stepD === null) continue; // chain 模式：交叉递推，非独立公差

    independentCount += 1;
    promptCounts.set(q.prompt, (promptCounts.get(q.prompt) ?? 0) + 1);

    let bad = false;
    // 每一项都必须是最简分数（真卷形态；可约分项会打断可见规律）。
    for (const term of terms) {
      if (gcd(term.n, term.d) !== 1) bad = true;
      if (!Number.isInteger(term.n) || !Number.isInteger(term.d) || term.d <= 0) bad = true;
    }
    // 各项互异（题面文本与分数值都不得重复）。
    if (new Set(terms.map((term) => term.text)).size !== 4) bad = true;
    if (new Set(terms.map((term) => term.n / term.d)).size !== 4) bad = true;

    // 答案沿用同一公差：第 5 项 = 第 4 项 + 公差，且必须是最简分数。
    const m = /^(\d+)\/(\d+)$/.exec(String(q.expectedValue));
    if (!m) {
      bad = true;
    } else {
      const ansN = Number(m[1]);
      const ansD = Number(m[2]);
      if (gcd(ansN, ansD) !== 1) bad = true;
      if (ansN !== terms[3].n + stepN || ansD !== terms[3].d + stepD) bad = true;
      if (terms.some((term) => term.n === ansN && term.d === ansD)) bad = true;
    }

    if (bad) {
      badCount += 1;
      if (badSamples.length < 5) badSamples.push(`${q.prompt} → ${q.expectedValue}`);
    }
  }

  assert.ok(
    independentCount >= 700,
    `independent 样本太少（${independentCount} 道），测试失去意义`
  );
  assert.equal(
    badCount,
    0,
    `independent 出现可约分/重复/答案不自洽 ${badCount}/${independentCount} 道：${badSamples.join(' | ')}`
  );

  const distinct = promptCounts.size;
  const hottest = Math.max(...promptCounts.values());
  const hottestShare = hottest / independentCount;
  assert.ok(
    distinct >= 200,
    `independent 题面只有 ${distinct} 种（要求 ≥200），多样性不足`
  );
  assert.ok(
    hottestShare < 0.02,
    `最常见题面占比 ${(hottestShare * 100).toFixed(2)}%（要求 <2%），用户会反复刷到同一道题`
  );
});

test('分数数列独立模式：兜底链仍是 1/3、3/7、5/11、7/15 → 9/19', () => {
  // 强制抽到 independent 模式（第一次 pickRandom 取索引 0），后续随机全部取最大值：
  // 种子 9/15 可约分 → 60 次重试全部被拒 → 落兜底链。
  const originalRandom = Math.random;
  let calls = 0;
  Math.random = () => {
    calls += 1;
    return calls === 1 ? 0.25 : 0.999999;
  };
  let q;
  try {
    q = generateNumberSeriesQuestion('fraction');
  } finally {
    Math.random = originalRandom;
  }

  assert.equal(
    q.prompt,
    `1/3${CF}3/7${CF}5/11${CF}7/15${CF}${BLANK}`,
    `兜底链题面变了：${q.prompt}`
  );
  assert.equal(q.expectedValue, '9/19', `兜底链答案变了：${q.expectedValue}`);
  assert.equal(
    q.formula,
    '反约分后分别观察分子、分母规律',
    '兜底链（+2/+4）应保持原文案，供最简约束门禁识别'
  );
  assert.ok(/公差2/.test(q.explanation) && /公差4/.test(q.explanation), '兜底链解析公差不对');
});

test('周期数列：3000 道周期三元组两两不等，答案等于周期第 1 项', () => {
  const TOTAL = 3000;

  for (let i = 0; i < TOTAL; i += 1) {
    const q = generateNumberSeriesQuestion('periodic');
    assert.equal(q.subType, 'periodic');

    const parts = termsOf(q.prompt);
    assert.equal(parts.length, 7, `周期数列应为 7 个位置：${q.prompt}`);
    assert.equal(parts[6], BLANK, `空位必须在第 7 项：${q.prompt}`);

    const visible = visibleOf(q.prompt);
    assert.equal(visible.length, 6, `周期数列应有 6 个可见项：${q.prompt}`);

    const [a, b, c] = visible;
    assert.equal(new Set([a, b, c]).size, 3, `周期三元组有重复 [${a}, ${b}, ${c}]：${q.prompt}`);

    // 周期结构：v[i] === cycle[i % 3]。
    for (let k = 0; k < visible.length; k += 1) {
      assert.equal(
        visible[k],
        visible[k % 3],
        `第 ${k + 1} 项不满足 3 项周期：${q.prompt}`
      );
    }
    // 第 7 项对应第 1 项。
    assert.equal(Number(q.expectedValue), a, `周期数列答案应为第 1 项：${q.prompt}`);
  }
});

test('增量比大小：5000 道两项增量相对差 ≥5%，胜者判定与独立重算一致', () => {
  const TOTAL = 5000;
  const PATTERN = /A：现期 (\d+)，增速 (-?[\d.]+)%\s*｜\s*B：现期 (\d+)，增速 (-?[\d.]+)%/;
  let checked = 0;
  let tightSamples = 0;
  const samples = [];

  for (let i = 0; i < TOTAL; i += 1) {
    const difficulty = DIFFICULTIES[i % DIFFICULTIES.length];
    const presentation = i % 2 === 0 ? 'material' : 'formula';
    const q = generateDataAnalysisQuestion('growth_compare', difficulty, presentation);

    assert.equal(q.subType, 'growth_compare');
    assert.equal(q.answerType, 'choice', '增量比大小必须仍是选择题');
    assert.equal(q.options?.length, 2, '选项必须仍是 A/B 两项');
    assert.equal(q.options[0].id, 'A');
    assert.equal(q.options[1].id, 'B');

    const m = PATTERN.exec(q.subPrompt ?? '');
    assert.ok(m, `增量比大小题干结构变了：${q.subPrompt}`);
    const a1 = Number(m[1]);
    const r1 = Number(m[2]);
    const a2 = Number(m[3]);
    const r2 = Number(m[4]);

    const g1 = (a1 * (r1 / 100)) / (1 + r1 / 100);
    const g2 = (a2 * (r2 / 100)) / (1 + r2 / 100);
    const gap = Math.abs(g1 - g2) / Math.min(g1, g2);
    if (gap < 0.05) {
      tightSamples += 1;
      if (samples.length < 5) samples.push(`A=${g1.toFixed(2)} B=${g2.toFixed(2)} 相对差 ${(gap * 100).toFixed(2)}%`);
    }

    assert.equal(
      q.expectedValue,
      g1 >= g2 ? 'A' : 'B',
      `胜者判定与独立重算不一致：A=${g1.toFixed(2)} B=${g2.toFixed(2)}`
    );
    checked += 1;
  }

  assert.equal(checked, TOTAL);
  assert.equal(
    tightSamples,
    0,
    `仍有 ${tightSamples}/${TOTAL} 道擦边题（相对差 <5%）：${samples.join(' | ')}`
  );
});

test('回归：质数数列仍无交替差 / 奇偶分组二解（12000 道 basic，防上一批修复回退）', () => {
  let primeCount = 0;
  let conflictCount = 0;
  const samples = [];

  for (let i = 0; i < 12000; i += 1) {
    const q = generateNumberSeriesQuestion('basic');
    if (!isPrimeQuestion(q)) continue;
    primeCount += 1;

    const visible = visibleOf(q.prompt);
    const answer = Number(q.expectedValue);
    const alt = altDiffNext(visible);
    const parity = parityNext(visible);
    const conflict = (alt !== null && alt !== answer) || (parity !== null && parity !== answer);

    if (conflict) {
      conflictCount += 1;
      if (samples.length < 5) samples.push(`${q.prompt} → ${answer}（交替差 ${alt} / 奇偶 ${parity}）`);
    }
  }

  assert.ok(primeCount >= 3000, `质数样本太少（${primeCount} 道），测试失去意义`);
  assert.equal(
    conflictCount,
    0,
    `质数数列二解修复被回退 ${conflictCount}/${primeCount} 道：${samples.join(' | ')}`
  );
});
