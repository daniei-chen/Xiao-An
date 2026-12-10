import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SHENLUN_COLLOQUIAL_RULES,
  SHENLUN_QUESTION_TYPES,
  SHENLUN_WORKSHOP_ITEMS,
  detectShenlunColloquialisms,
  evaluateShenlunDraft,
  formatExamGridCells,
} from '../dist/esm/index.js';

test('申论工坊题库：50 道全题型完备（5 类各 10 题），字段结构合法', () => {
  assert.equal(SHENLUN_QUESTION_TYPES.length, 5);
  assert.equal(SHENLUN_WORKSHOP_ITEMS.length, 50);
  assert.equal(
    new Set(SHENLUN_WORKSHOP_ITEMS.map((i) => i.id)).size,
    50,
    '题号必须全局唯一',
  );

  for (const t of SHENLUN_QUESTION_TYPES) {
    const items = SHENLUN_WORKSHOP_ITEMS.filter((i) => i.type === t);
    assert.equal(items.length, 10, `题型「${t}」应配备 10 道实战题`);
    for (const item of items) {
      assert.ok(item.maxChars >= item.targetChars && item.targetChars >= 150);
      assert.ok(item.material.length >= 60);
      assert.ok(item.rubricPoints.length >= 4);
      assert.ok(item.referenceAnswer.length >= 100);
      assert.ok(item.redlineTip.length >= 10);
    }
  }
});

test('口语化体检引擎：精准标出高频口语并放行规范表达', () => {
  assert.ok(SHENLUN_COLLOQUIAL_RULES.length >= 25);
  const hits = detectShenlunColloquialisms('老百姓反映这件事太慢了，部门不能再拍脑袋搞好表面工作。');
  const terms = hits.map((h) => h.term);
  assert.ok(terms.includes('老百姓'));
  assert.ok(terms.includes('太慢了'));
  assert.ok(terms.includes('拍脑袋'));
  assert.ok(terms.includes('搞好'));
  for (const h of hits) {
    assert.equal(h.length, h.term.length);
    assert.ok(h.formalSuggestion.length > 0);
  }

  const cleanHits = detectShenlunColloquialisms('深化体制机制改革，持续优化法治化营商环境，提升群众获得感。');
  assert.deepEqual(cleanHits, []);
});

test('25×N 考场格子纸映射与超字数红线判定', () => {
  const layout = formatExamGridCells('第一段。\n第二段内容', 25, 100);
  assert.equal(layout.colsPerRow, 25);
  assert.equal(layout.rows.length, 4, '100字最少占 4 行（25×4）');
  assert.equal(layout.rows[0][0], '第');
  assert.equal(layout.rows[1][0], '第', '换行后应从第 2 行第 1 格起写');
  assert.equal(layout.usedChars, 25 + 5, '首行换行按占满 25 格计');
  assert.equal(layout.overLimit, false);

  const overflow = formatExamGridCells('字'.repeat(120), 25, 100);
  assert.equal(overflow.overLimit, true);
  assert.equal(overflow.rows.length, 5);
});

test('申论作答综合自评：全部 35 道参考范文无口语词且全命中要点，尊重手动勾选', () => {
  for (const item of SHENLUN_WORKSHOP_ITEMS) {
    const evalRef = evaluateShenlunDraft(item, item.referenceAnswer);
    assert.equal(evalRef.overLimit, false, `${item.id} 范文不应超限字`);
    assert.equal(
      evalRef.colloquialHits.length,
      0,
      `${item.id} 范文不应含口语词：${evalRef.colloquialHits.map((h) => h.term).join(',')}`,
    );
    assert.equal(
      evalRef.autoMatchedPointIds.length,
      item.rubricPoints.length,
      `${item.id} 范文应命中全部踩分要点`,
    );
    assert.equal(evalRef.coveragePct, 100);
  }

  const first = SHENLUN_WORKSHOP_ITEMS[0];
  const manual = evaluateShenlunDraft(first, '简短草稿', [first.rubricPoints[0].id]);
  assert.deepEqual(manual.checkedPointIds, [first.rubricPoints[0].id]);
  assert.equal(manual.score, first.rubricPoints[0].score);
  assert.ok(manual.coveragePct > 0 && manual.coveragePct < 100);
});
