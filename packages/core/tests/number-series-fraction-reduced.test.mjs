import assert from 'node:assert/strict';
import test from 'node:test';
import { generateNumberSeriesQuestion } from '../dist/esm/index.js';

/* ============================================================================
 * 分数数列 independent（分子分母各自独立规律）质量门禁
 * ----------------------------------------------------------------------------
 * 真卷的分数数列每一项都是最简分数。可约分项（4/5、2/3、8/13、10/17）会打断
 * 「分子 +2、分母 +4」的可见规律：考生得先约分才能看出规律，与真题形态不符。
 * 这里生成 3000 道 fraction 题，逐项断言 independent 模式的题面与答案都是最简分数。
 * ========================================================================== */

const CF = ' ， '; // formatSeries 的分隔符
const INDEPENDENT_FORMULA = '反约分后分别观察分子、分母规律';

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

/** 题面形如 `1/3 ， 3/7 ， 5/11 ， 7/15 ， (   )`；返回可见项（去掉空位）。 */
function visibleTerms(prompt) {
  return prompt
    .split(CF)
    .map((part) => part.trim())
    .filter((part) => part !== '(   )')
    .map((part) => {
      const [n, d] = part.split('/').map(Number);
      return { text: part, n, d };
    });
}

test('分数数列 independent：3000 道里存在非最简项的比例为 0', () => {
  let independentCount = 0;
  let badQuestionCount = 0;
  const badSamples = [];

  for (let i = 0; i < 3000; i++) {
    const q = generateNumberSeriesQuestion('fraction');
    if (q.formula !== INDEPENDENT_FORMULA) continue; // 只统计 independent 模式
    independentCount++;

    const terms = visibleTerms(q.prompt);
    const [ansN, ansD] = String(q.expectedValue).split('/').map(Number);

    let bad = false;
    if (terms.length !== 4) {
      bad = true;
    } else {
      for (const t of terms) {
        if (!Number.isInteger(t.n) || !Number.isInteger(t.d) || gcd(t.n, t.d) !== 1) {
          bad = true;
        }
      }
      // 规律必须直接可见：分子逐项 +2、分母逐项 +4（没有约分步骤挡着）。
      for (let k = 1; k < terms.length; k++) {
        if (terms[k].n - terms[k - 1].n !== 2 || terms[k].d - terms[k - 1].d !== 4) {
          bad = true;
        }
      }
    }
    if (!Number.isInteger(ansN) || !Number.isInteger(ansD) || gcd(ansN, ansD) !== 1) {
      bad = true;
    }

    if (bad) {
      badQuestionCount++;
      if (badSamples.length < 5) badSamples.push(q.prompt);
    }
  }

  assert.ok(independentCount > 500, `independent 样本太少（${independentCount} 道），测试失去意义`);
  assert.equal(
    badQuestionCount,
    0,
    `independent 出现可约分项 ${badQuestionCount}/${independentCount} 道：${badSamples.join(' | ')}`
  );
});
