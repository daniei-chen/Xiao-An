import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildIdiomContextBatch, IDIOM_CONTEXT_DRILLS } from '../dist/esm/index.js';

/* ============================================================================
 * 组卷函数的越界入参：本轮第三次遇到同一 bug 模式
 * ----------------------------------------------------------------------------
 * slice(0, Math.min(count, pool.length)) 在 count 为负时，slice(0, -1) 变成
 * 「去掉最后一项」——调用方要「少来几道」，实际拿到近乎整个题库：
 *   - buildDocFormatQuizBatch(-1) → 15 题（已修）
 *   - createFlashMemoryTargets(4, -1) → 15 个（已修）
 *   - buildIdiomContextBatch('安徽真题', -1) → 49 题（本次修）
 *
 * 排查结论：idioms.ts 的两处 ranked.slice 不受影响，因为它们在入口用
 * Math.max(1, Math.min(60, options.count)) 把 count 夹到了 [1, 60]。
 * ========================================================================== */

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(TESTS_DIR, '..', 'src');

test('buildIdiomContextBatch：负数 / 非整数 / NaN 必须抛错', () => {
  for (const bad of [-1, -5, -50, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => buildIdiomContextBatch('安徽真题', bad),
      /count 必须是 ≥0 的整数/,
      `count=${bad} 应当抛错`,
    );
  }
});

test('反向夹具：合法 count 照旧工作，选项重排后答案仍指向正确项', () => {
  assert.equal(buildIdiomContextBatch('安徽真题', 0).length, 0, 'count=0 返回空批次');

  const anhuiTotal = IDIOM_CONTEXT_DRILLS.filter((d) => d.tag === '安徽真题').length;
  assert.equal(buildIdiomContextBatch('安徽真题', 20).length, 20);
  assert.equal(
    buildIdiomContextBatch('安徽真题', 999).length,
    anhuiTotal,
    '超出题库总数时按总数截断，不报错',
  );

  // 关键不变量：每次组卷都打乱选项顺序，但 answerIndex 必须仍指向原来那个正确项
  const original = new Map(IDIOM_CONTEXT_DRILLS.map((d) => [d.id, d.options[d.answerIndex]]));
  for (let round = 0; round < 30; round++) {
    const batch = buildIdiomContextBatch('安徽真题', 10);
    for (const q of batch) {
      assert.equal(q.options.length, 4, `${q.id} 必须有 4 个选项`);
      assert.equal(new Set(q.options).size, 4, `${q.id} 的选项必须互不相同`);
      assert.equal(
        q.options[q.answerIndex],
        original.get(q.id),
        `${q.id} 重排后 answerIndex 必须仍指向原正确项`,
      );
    }
  }
});

test('反向夹具：组卷不得污染题库', () => {
  const before = IDIOM_CONTEXT_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex }));
  for (let i = 0; i < 20; i++) buildIdiomContextBatch('all', 50);
  const after = IDIOM_CONTEXT_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex }));
  assert.deepEqual(after, before, '组卷不得改动题库的选项顺序或 answerIndex');
});

test('全库排查：src 下每个 slice(0, Math.min(...)) 都必须有 count 校验或入口夹紧', () => {
  // 防止同类 bug 再出现：凡是「slice(0, Math.min(count, X))」这种写法，
  // 要么函数体内有 count 的显式校验，要么在更早处把 count 夹到了安全区间。
  const offenders = [];

  for (const name of fs.readdirSync(SRC_DIR)) {
    if (!name.endsWith('.ts')) continue;
    const file = path.join(SRC_DIR, name);
    const lines = fs.readFileSync(file, 'utf8').split('\n');

    lines.forEach((line, idx) => {
      if (!/slice\(\s*0\s*,\s*Math\.min\(/.test(line)) return;

      // 取该函数体（向上找最近的 export function，回溯到下一个顶格 } 为止）
      let start = idx;
      while (start > 0 && !/^export function |^function /.test(lines[start])) start--;
      let end = idx;
      while (end < lines.length - 1 && !/^}/.test(lines[end])) end++;
      const body = lines.slice(start, end + 1).join('\n');

      const hasExplicitGuard = /Number\.isInteger\(count\)|count 必须是/.test(body);
      const hasClamp = /Math\.max\(\s*[01]\s*,/.test(body);
      if (!hasExplicitGuard && !hasClamp) {
        offenders.push(`${name}:${idx + 1}`);
      }
    });
  }

  assert.deepEqual(
    offenders,
    [],
    `这些 slice(0, Math.min(...)) 缺少 count 校验或入口夹紧，负 count 会静默返回近满额批次：${offenders.join(', ')}`,
  );
});
