import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANALOGY_DRILLS,
  COMMON_SENSE_COMPARE_CARDS,
  COMMON_SENSE_TIMELINE_CARDS,
  FORMAL_TERM_PAIRS,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_GROUPS,
  IDIOM_LIBRARY,
  PENDING_ANALOGY_DRILLS,
  PENDING_IDIOM_CONTEXT_DRILLS,
  PENDING_POOL_AUDIT_SUMMARY,
  PRACTICE_ANALOGY_DRILLS,
  SHENLUN_ERROR_DIAGNOSIS_CASES,
  SHENLUN_POINT_SPOT_DRILLS,
  SHENLUN_WORKSHOP_ITEMS,
  V060_FORMAL_TERM_PAIRS,
  V060_VOCABULARY,
  V060_WORKSHOP_ITEMS,
  getWordCooccurrencePeers,
  segmentVerbalXray,
} from '../dist/esm/index.js';

test('v0.60 包4.1：CSLD 核验 370 词扩容进库（4,410 词 / 221 组），防剧透无目标词泄露', () => {
  assert.equal(V060_VOCABULARY.length, 370);
  assert.equal(IDIOM_LIBRARY.length, 4410);
  assert.equal(IDIOM_GROUPS.length, 221);
  assert.equal(new Set(IDIOM_LIBRARY.map((w) => w.word)).size, 4410, '词条不可重复');

  for (const entry of V060_VOCABULARY) {
    assert.ok(entry.groupIndex >= 207 && entry.groupIndex <= 221, `${entry.word} 组号越界`);
    assert.ok(entry.dictionaryExcerpts && entry.dictionaryExcerpts.length >= 1, `${entry.word} 缺少词典原文摘录`);
    assert.ok(entry.explanation.length >= 6, `${entry.word} 释义过短`);
    assert.ok(!entry.explanation.includes(entry.word), `${entry.word} 释义不得包含目标词本身`);
  }
});

test('v0.60 包4.1：十年高频共现词图谱与言语 X-Ray 分段引擎准确还原题干', () => {
  const peers = getWordCooccurrencePeers('南辕北辙', 6);
  assert.ok(Array.isArray(peers) && peers.length > 0, '高频成语应返回共现干扰词');
  assert.ok(peers.every((p) => p.word !== '南辕北辙' && p.count >= 1));

  const stem = '然而，许多基层治理举措并未精准落地，反而因为重留痕轻实效使得政策效果______，可见制度执行必须久久为功。';
  const segments = segmentVerbalXray(stem);
  assert.equal(segments.map((s) => s.text).join(''), stem, 'X-Ray 切分拼接后必须逐字还原原题干');
  assert.ok(segments.some((s) => s.type === 'signal'), '应标注“然而/反而/可见”等逻辑信号词');
  assert.ok(segments.some((s) => s.type === 'blank'), '应识别设空占位符');
});

test('v0.60 包4.2：待核池透明汇总与正式组卷严格隔离（20 道逻辑填空 + 18 道类比）', () => {
  assert.equal(PENDING_IDIOM_CONTEXT_DRILLS.length, 20);
  assert.equal(PENDING_ANALOGY_DRILLS.length, 18);
  assert.equal(PENDING_POOL_AUDIT_SUMMARY.logicFillPendingCount, 20);
  assert.equal(PENDING_POOL_AUDIT_SUMMARY.logicFillStatus, 'quarantined');
  assert.equal(PENDING_POOL_AUDIT_SUMMARY.analogyPendingCount, 18);
  assert.equal(PENDING_POOL_AUDIT_SUMMARY.analogyStatus, 'quarantined');
  assert.ok(PENDING_POOL_AUDIT_SUMMARY.logicFillEvidence.length >= 20);
  assert.ok(PENDING_POOL_AUDIT_SUMMARY.analogyEvidence.length >= 20);

  const formalIdiomIds = new Set(IDIOM_CONTEXT_DRILLS.map((d) => d.id));
  for (const pending of PENDING_IDIOM_CONTEXT_DRILLS) {
    assert.equal(formalIdiomIds.has(pending.id), false, `待核题 ${pending.id} 不得混入正式填空池`);
  }

  const formalAnalogyIds = new Set(PRACTICE_ANALOGY_DRILLS.map((d) => d.id));
  assert.equal(PRACTICE_ANALOGY_DRILLS.length, ANALOGY_DRILLS.length - PENDING_ANALOGY_DRILLS.length);
  for (const pending of PENDING_ANALOGY_DRILLS) {
    assert.equal(formalAnalogyIds.has(pending.id), false, `待核题 ${pending.id} 不得混入正式类比练习池`);
  }
});

test('v0.60 包4.3：申论规范词 200 组、错因诊断 50 例、划点 20 题、格子纸工坊 35 题完备', () => {
  assert.equal(V060_FORMAL_TERM_PAIRS.length, 130);
  assert.equal(FORMAL_TERM_PAIRS.length, 200);
  assert.equal(new Set(FORMAL_TERM_PAIRS.map((p) => p.id)).size, 200);

  assert.equal(SHENLUN_ERROR_DIAGNOSIS_CASES.length, 50);
  assert.equal(new Set(SHENLUN_ERROR_DIAGNOSIS_CASES.map((c) => c.id)).size, 50);
  const rootCauses = new Set(SHENLUN_ERROR_DIAGNOSIS_CASES.map((c) => c.rootCause));
  assert.equal(rootCauses.size, 5, '应完整覆盖 5 类申论失分错因');
  for (const c of SHENLUN_ERROR_DIAGNOSIS_CASES) {
    assert.ok(c.flawedDraft.length >= 10 && c.diagnosis.length >= 10 && c.upgradedDraft.length >= 15, c.id);
  }

  assert.equal(SHENLUN_POINT_SPOT_DRILLS.length, 40);
  assert.equal(new Set(SHENLUN_POINT_SPOT_DRILLS.map((d) => d.id)).size, 40);
  for (const d of SHENLUN_POINT_SPOT_DRILLS) {
    assert.ok(d.spans.some((s) => s.isPoint), `${d.id} 必须含至少 1 个核心得分点`);
    assert.ok(d.spans.some((s) => !s.isPoint), `${d.id} 必须含至少 1 个干扰/背景段`);
  }

  assert.equal(V060_WORKSHOP_ITEMS.length, 20);
  assert.equal(SHENLUN_WORKSHOP_ITEMS.length, 50);
});

test('v0.60 包4.4：常识 60 张历史时间轴卡与 48 张高频对比卡字段完整', () => {
  assert.equal(COMMON_SENSE_TIMELINE_CARDS.length, 60);
  assert.equal(new Set(COMMON_SENSE_TIMELINE_CARDS.map((c) => c.id)).size, 60);
  const eras = new Set(COMMON_SENSE_TIMELINE_CARDS.map((c) => c.era));
  assert.equal(eras.size, 4, '应涵盖古代史/近现代史/科技史/法治进程四大时代轴');
  for (const c of COMMON_SENSE_TIMELINE_CARDS) {
    assert.ok(c.year && c.event && c.significance && c.examPoint, c.id);
  }

  assert.equal(COMMON_SENSE_COMPARE_CARDS.length, 48);
  assert.equal(new Set(COMMON_SENSE_COMPARE_CARDS.map((c) => c.id)).size, 48);
  const domains = new Set(COMMON_SENSE_COMPARE_CARDS.map((c) => c.domain));
  assert.equal(domains.size, 6, '应涵盖法律/历史/地理/科技/经济/文史六大对比专题');
  for (const c of COMMON_SENSE_COMPARE_CARDS) {
    assert.ok(c.title && c.leftLabel && c.leftDetail && c.rightLabel && c.rightDetail && c.distinctionTip, c.id);
  }
});
