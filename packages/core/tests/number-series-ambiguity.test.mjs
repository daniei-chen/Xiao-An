import assert from 'node:assert/strict';
import test from 'node:test';
import { generateNumberSeriesQuestion, gradeAnswer } from '../dist/esm/index.js';

/* ============================================================================
 * 数列 / 速算「二解题与判分口径」回归门禁
 * ----------------------------------------------------------------------------
 * 1. 质数数列：连续质数的间隔含 2,4,2,4 形态时（如 11,13,17,19,23），可见 5 项会同时满足
 *    「交替差」与「奇偶分组」两种标准读法，且给出与「下一个质数 + offset」不同的数。
 *    修复前 40000 题 basic 里有 5624 题（14.06%）冲突。
 * 2. 图形数列：三角 top === right 时 (顶+左)×右 与 顶×(左+右) 同时成立；圆圈两组样例完全相同
 *    或「(左上+右上)×左下」也满足全部样例。
 * 3. 递推 / 多重数列：可见项重复会让题面无法唯一确定规律。
 * 4. 判分：自定义除法题干承诺「保留 1~2 位小数」，判分必须承认按该位数正确舍入的答案；
 *    单位后缀只接受与题目 unit 一致的那一个。
 * ========================================================================== */

const CF = ' ， '; // formatSeries 的分隔符
const BLANK = '(   )';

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

// ---- 两种「替代读法」（与生成器实现独立重算，避免同源错误） ----------------
/** 交替差：相邻差呈 d0,d1,d0,d1 且 d0≠d1 时读作 v4+d0。 */
function altDiffNext(v) {
  if (v.length < 5) return null;
  const d0 = v[1] - v[0];
  const d1 = v[2] - v[1];
  if (v[3] - v[2] !== d0 || v[4] - v[3] !== d1) return null;
  if (d0 === d1) return null;
  return v[4] + d0;
}

/** 奇偶分组：奇位 v0,v2,v4 等差（且非恒等）时，下一项按偶位公差外推。 */
function parityNext(v) {
  if (v.length < 5) return null;
  if (v[2] - v[0] !== v[4] - v[2]) return null;
  if (v[2] === v[0]) return null;
  return v[3] + (v[3] - v[1]);
}

const isPrimeQuestion = (q) => q.subType === 'basic' && q.formula.includes('质数');

/** 最小 PracticeQuestion 夹具（只带判分需要的字段）。 */
function numericQuestion({ expectedValue, unit, tolerancePercent = 0, minAbsTolerance, subType = 'custom' }) {
  return {
    id: 'ambiguity-fixture',
    category: 'basic_calc',
    subType,
    subTypeLabel: '夹具',
    prompt: '1/1=',
    answerType: 'numeric',
    expectedValue,
    unit,
    tolerancePercent,
    minAbsTolerance,
    formula: '夹具',
    explanation: '夹具',
  };
}

test('质数数列：20000 道 basic 里没有任何题的交替差/奇偶分组读法给出不同答案', () => {
  let primeCount = 0;
  let conflictCount = 0;
  const samples = [];

  for (let i = 0; i < 20000; i++) {
    const q = generateNumberSeriesQuestion('basic');
    if (!isPrimeQuestion(q)) continue;
    primeCount++;

    const visible = visibleOf(q.prompt);
    const answer = Number(q.expectedValue);
    const alt = altDiffNext(visible);
    const parity = parityNext(visible);
    const conflict =
      (alt !== null && alt !== answer) || (parity !== null && parity !== answer);

    if (conflict) {
      conflictCount++;
      if (samples.length < 5) {
        samples.push(`${q.prompt} → ${answer}（交替差 ${alt} / 奇偶 ${parity}）`);
      }
    }
  }

  assert.ok(primeCount >= 5000, `质数样本太少（${primeCount} 道），测试失去意义`);
  assert.equal(
    conflictCount,
    0,
    `质数数列存在二解 ${conflictCount}/${primeCount} 道：${samples.join(' | ')}`
  );
});

test('图形数列：三角与圆圈各采样 ≥ 3000 道，均无二解，圆圈前两组样例不同', () => {
  let triangleCount = 0;
  let circleCount = 0;
  let triangleBad = 0;
  let circleBad = 0;
  const samples = [];

  for (let i = 0; i < 22000; i++) {
    const q = generateNumberSeriesQuestion('graphic');
    const diagram = q.graphic;
    if (!diagram) continue;

    if (diagram.shape === 'triangle') {
      triangleCount++;
      // 每组 [top, left, right, center]：top === right，或 顶×(左+右) 也能得到中心数 ⇒ 二解
      const bad = diagram.items.some((item) => {
        const [top, left, right, center] = item.map((cell) => Number(cell.value));
        if (top === right) return true;
        // 空位单元 '?' → NaN，用生成器给的答案补上，第三组同样要校验
        const derived = Number.isFinite(center) ? center : Number(q.expectedValue);
        return top * (left + right) === derived;
      });
      if (bad) {
        triangleBad++;
        if (samples.length < 5) samples.push(`三角 ${q.prompt}`);
      }
    } else if (diagram.shape === 'circle4') {
      circleCount++;
      const rows = diagram.items.map((row) => row.map((cell) => Number(cell.value)));
      // 空位单元 '?' → NaN，用生成器给的答案补上，替代读法要按三组完整样例判断
      rows[2][3] = Number(q.expectedValue);
      const twoSamplesIdentical = rows[0].join(',') === rows[1].join(',');
      // 替代读法：(左上+右上)×左下 = 右下 同时满足三组样例
      const altHoldsAll = rows.every(([tl, tr, bl, br]) => (tl + tr) * bl === br);
      if (twoSamplesIdentical || altHoldsAll) {
        circleBad++;
        if (samples.length < 5) samples.push(`圆圈 ${q.prompt} ${JSON.stringify(rows)}`);
      }
    }
  }

  assert.ok(triangleCount >= 3000, `三角样本太少（${triangleCount} 道）`);
  assert.ok(circleCount >= 3000, `圆圈样本太少（${circleCount} 道）`);
  assert.equal(triangleBad, 0, `三角存在二解 ${triangleBad}/${triangleCount} 道：${samples.join(' | ')}`);
  assert.equal(circleBad, 0, `圆圈存在二解/零信息 ${circleBad}/${circleCount} 道：${samples.join(' | ')}`);
});

test('递推与多重数列：各 6000 道，题面可见项互不相同', () => {
  let recurrenceBad = 0;
  let alternateBad = 0;
  const samples = [];

  for (let i = 0; i < 6000; i++) {
    const q = generateNumberSeriesQuestion('recurrence');
    const visible = visibleOf(q.prompt);
    // 递推各模式空位位置不同（有的 4 项可见、有的 5 项），只校验可见项互异
    if (visible.length < 4) recurrenceBad++;
    else if (new Set(visible).size !== visible.length) {
      recurrenceBad++;
      if (samples.length < 5) samples.push(`递推 ${q.prompt}`);
    }
  }

  for (let i = 0; i < 6000; i++) {
    const q = generateNumberSeriesQuestion('alternate');
    const visible = visibleOf(q.prompt);
    if (visible.length !== 6) alternateBad++;
    else if (new Set(visible).size !== visible.length) {
      alternateBad++;
      if (samples.length < 5) samples.push(`多重 ${q.prompt}`);
    }
  }

  assert.equal(recurrenceBad, 0, `递推数列可见项重复 ${recurrenceBad}/6000 道：${samples.join(' | ')}`);
  assert.equal(alternateBad, 0, `多重数列可见项重复 ${alternateBad}/6000 道：${samples.join(' | ')}`);
});

test('反向夹具：质数题答案 = 连续质数 + offset，题面/解析/subType 自洽', () => {
  let checked = 0;

  for (let i = 0; i < 3000; i++) {
    const q = generateNumberSeriesQuestion('basic');
    if (!isPrimeQuestion(q)) continue;
    checked++;

    const parts = termsOf(q.prompt);
    const visible = visibleOf(q.prompt);
    assert.equal(parts.length, 6, `质数题应为 6 个位置：${q.prompt}`);
    assert.equal(parts[5], BLANK, `空位必须在第 6 项：${q.prompt}`);
    assert.equal(visible.length, 5, `可见项必须为 5 个：${q.prompt}`);
    assert.ok(Number.isInteger(Number(q.expectedValue)), `答案必须是整数：${q.prompt}`);

    const m = /连续质数 ([\d, ]+) 每项加 (\d+)/.exec(q.explanation);
    assert.ok(m, `解析必须写明质数列表与 offset：${q.explanation}`);
    const primes = m[1].split(',').map((s) => Number(s.trim()));
    const offset = Number(m[2]);
    assert.equal(primes.length, 6, `解析应列出 6 个连续质数：${q.explanation}`);
    for (let k = 1; k < primes.length; k++) {
      assert.ok(primes[k] > primes[k - 1], `质数列表必须严格递增：${primes.join(',')}`);
    }
    visible.forEach((v, k) => {
      assert.equal(v, primes[k] + offset, `可见项 ${k + 1} 应等于 ${primes[k]}+${offset}：${q.prompt}`);
    });
    assert.equal(Number(q.expectedValue), primes[5] + offset, `答案应等于下一个质数+offset：${q.prompt}`);
    assert.equal(q.formula, '质数数列修正：连续质数 p + k');
    assert.equal(q.tolerancePercent, 0);
  }

  assert.ok(checked >= 800, `质数夹具样本太少（${checked} 道）`);
});

test('判分：自定义除法承认按 1~2 位小数正确舍入的答案', () => {
  // 5/56 = 0.0892857…，生成器 expected = 0.09
  const div = numericQuestion({ expectedValue: 0.09, tolerancePercent: 3 });
  assert.equal(gradeAnswer(div, '0.1').correct, true, '1 位小数正确舍入应判对');
  assert.equal(gradeAnswer(div, '０．１').correct, true, '全角 1 位小数也应判对');
  assert.equal(gradeAnswer(div, '0.09').correct, true, '2 位小数原答案应判对');
  assert.equal(gradeAnswer(div, '0.05').correct, false, '按位数舍入也不该放过 0.05');
  assert.equal(gradeAnswer(div, '0.2').correct, false, '错一位量级必须判错');

  // 真值接近 1 的除法：1 位小数与 2 位小数都应能对上
  const nearOne = numericQuestion({ expectedValue: 1.06, tolerancePercent: 3 });
  assert.equal(gradeAnswer(nearOne, '1.1').correct, true, '1.1 是 1.06 的 1 位小数舍入');
  assert.equal(gradeAnswer(nearOne, '1.06').correct, true);
});

test('判分：单位后缀只认与题目 unit 一致的那一个', () => {
  const pct = numericQuestion({ expectedValue: 3.7, unit: '%', tolerancePercent: 3, minAbsTolerance: 0.05 });
  assert.equal(gradeAnswer(pct, '3.7%').correct, true, '同单位应判对');
  assert.equal(gradeAnswer(pct, '3.7').correct, true, '不带单位必须照旧判对');
  assert.equal(gradeAnswer(pct, '3.7倍').correct, false, '倍不能当 %');
  assert.equal(gradeAnswer(pct, '3.7元').correct, false, '元不能当 %');
  assert.equal(gradeAnswer(pct, '3.7个百分点').correct, false, '百分点不能当 %');

  const times = numericQuestion({ expectedValue: 3.7, unit: '倍', tolerancePercent: 3 });
  assert.equal(gradeAnswer(times, '3.7倍').correct, true);
  assert.equal(gradeAnswer(times, '3.7%').correct, false);

  // 纯数值题（无 unit）：不接受任何单位后缀，数字照旧判对
  const plain = numericQuestion({ expectedValue: -6 });
  assert.equal(gradeAnswer(plain, '-6').correct, true, '不带单位的数字必须判对');
  assert.equal(gradeAnswer(plain, '－６').correct, true, '全角负号/数字必须判对');
  assert.equal(gradeAnswer(plain, '-6元').correct, false, '纯数值题不接受货币后缀');

  // 个百分点题：兼容「百分点」写法，且带全角负号仍判对
  const pp = numericQuestion({
    expectedValue: -0.15,
    unit: '个百分点',
    tolerancePercent: 8,
    minAbsTolerance: 0.35,
  });
  assert.equal(gradeAnswer(pp, '－０．２个百分点').correct, true);
  assert.equal(gradeAnswer(pp, '-0.2百分点').correct, true);
  assert.equal(gradeAnswer(pp, '-0.2%').correct, false, '百分点题不接受 % 后缀');
});
