import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SHENLUN_16SET_HIGH_RISK_CASES,
  SHENLUN_BUDGET_PRESETS,
  SHENLUN_DIALECTICAL_ESSAYS,
  SHENLUN_DOC_20_CHECKLIST,
  SHENLUN_QUESTION_TYPES,
  SHENLUN_SUPERORDINATE_DRILLS,
  SHENLUN_WORKSHOP_ITEMS,
  SHENLUN_WORKSHOP_V020_EXTRA,
  auditShenlunDraftPro,
  buildSuperordinateBatch,
  computeShenlunSpaceBudget,
} from '../dist/esm/index.js';

test('Wave 4 · 16 套真题 14 道低分病历与 60 组上位词特训完整且 batch-guard 合规', () => {
  assert.equal(SHENLUN_16SET_HIGH_RISK_CASES.length, 14);
  assert.equal(new Set(SHENLUN_16SET_HIGH_RISK_CASES.map((c) => c.id)).size, 14);
  for (const c of SHENLUN_16SET_HIGH_RISK_CASES) {
    assert.ok(c.ratePct <= 61.5, `${c.id} 应为得分率 <=61.4% 重灾区题`);
    assert.ok(c.symptomSummary.length >= 12 && c.fixRule.length >= 10);
  }

  assert.equal(SHENLUN_SUPERORDINATE_DRILLS.length, 60);
  assert.equal(new Set(SHENLUN_SUPERORDINATE_DRILLS.map((d) => d.id)).size, 60);
  for (const d of SHENLUN_SUPERORDINATE_DRILLS) {
    assert.equal(d.options.length, 4);
    assert.equal(d.options[d.answerIndex], d.heading4to6);
    assert.ok(d.heading4to6.length >= 4 && d.heading4to6.length <= 7);
  }

  assert.throws(() => buildSuperordinateBatch(-1), RangeError);
  assert.throws(() => buildSuperordinateBatch(1.5), RangeError);
  assert.throws(() => buildSuperordinateBatch(Number.NaN), RangeError);

  const batch = buildSuperordinateBatch(8, '民生服务');
  assert.equal(batch.length, 8);
  assert.ok(batch.every((x) => x.domain === '民生服务'));
});

test('Wave 4 · 篇幅预算分配器与 20 公文 / 12 辩证 / 50 工坊题结构完备', () => {
  const safePlan = computeShenlunSpaceBudget(450, SHENLUN_BUDGET_PRESETS[0].modules, true);
  assert.equal(safePlan.totalLimit, 450);
  assert.equal(safePlan.introSharePct, 28);
  assert.equal(safePlan.warnings.length, 0);

  const heavyIntroPlan = computeShenlunSpaceBudget(450, [
    { id: 'effect', label: '成绩成效', weight: 60, isIntroOrBackground: true },
    { id: 'advice', label: '具体建议', weight: 40 },
  ], true);
  assert.ok(heavyIntroPlan.introSharePct > 35);
  assert.ok(heavyIntroPlan.warnings.some((w) => w.includes('先细后粗')));

  assert.equal(SHENLUN_DOC_20_CHECKLIST.length, 20);
  assert.equal(new Set(SHENLUN_DOC_20_CHECKLIST.map((d) => d.id)).size, 20);

  assert.equal(SHENLUN_DIALECTICAL_ESSAYS.length, 12);
  assert.equal(new Set(SHENLUN_DIALECTICAL_ESSAYS.map((e) => e.id)).size, 12);

  assert.equal(SHENLUN_WORKSHOP_V020_EXTRA.length, 15);
  assert.equal(SHENLUN_WORKSHOP_ITEMS.length, 50);
  for (const tp of SHENLUN_QUESTION_TYPES) {
    assert.equal(SHENLUN_WORKSHOP_ITEMS.filter((i) => i.type === tp).length, 10);
  }
});

test('Wave 4 · auditShenlunDraftPro 拦截错别字、名言重复、缺小标题与超格', () => {
  const audit = auditShenlunDraftPro(
    '推动原科普和生态环保标示牌建设，这是必由之路。民生无小事。民生无小事。我们还要继续加油干，' +
      '写满很多没有结构标号也没有换行的长句子以测试超过两百字阈值时候的结构提醒。' +
      '重复凑数文本填充字数直到超出两百五十字上限。'.repeat(4),
    { type: '贯彻执行', maxChars: 120, targetChars: 100 },
  );
  assert.equal(audit.spaceStatus, 'over');
  assert.ok(audit.typoHits.some((t) => t.wrong === '原科普'));
  assert.ok(audit.typoHits.some((t) => t.wrong === '标示牌'));
  assert.ok(audit.typoHits.some((t) => t.wrong === '必由之路'));
  assert.ok(audit.repeatedCliches.some((c) => c.phrase === '民生无小事' && c.count === 2));
  assert.equal(audit.missingSubheadings, true);
  assert.ok(audit.suggestions.some((s) => s.includes('超限')));
});
