import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARGUMENT_KILLSHOT_DRILLS,
  LOGIC_BREAKTHROUGH_DRILLS,
  MEGA_PRECISION_DRILLS,
  POL_ECON_QUIZZES,
  READING_DISTRACTOR_DRILLS,
  SHENLUN_SUBHEADING_DRILLS,
  buildDataFormulaReflexBatch,
  buildFragmentMixBatch,
  buildLogicBreakthroughBatch,
  buildReflexSprintPool,
  buildVerbalOrderAnchorBatch,
  createEmptyPayload,
  mergeSyncPayloads,
  migratePayload,
  prioritizeAndShuffleDrills,
} from '../dist/esm/index.js';
import { MAJOR_CONTEXT_DRILLS } from '../dist/esm/majorContextData.js';

test('v1.0.1 shuffle guards: micro batches, reflex sprint unique IDs, and paired optionAudit', () => {
  const fragIndices = new Set();
  for (let i = 0; i < 6; i++) {
    for (const d of buildFragmentMixBatch(12)) {
      fragIndices.add(d.answerIndex);
    }
  }
  assert.ok(fragIndices.size >= 3, `buildFragmentMixBatch answerIndex variety too low: ${[...fragIndices]}`);

  const sprintPool = buildReflexSprintPool(60);
  const sprintIds = sprintPool.map((d) => d.id);
  assert.equal(new Set(sprintIds).size, sprintPool.length, 'buildReflexSprintPool must not emit duplicate IDs');
  const sprintIndices = new Set(sprintPool.map((d) => d.answerIndex));
  assert.ok(sprintIndices.size >= 3, 'buildReflexSprintPool should span multiple answer positions');

  const dfIndices = new Set();
  const voIndices = new Set();
  const lbIndices = new Set();
  for (let i = 0; i < 4; i++) {
    buildDataFormulaReflexBatch(10).forEach((d) => dfIndices.add(d.answerIndex));
    buildVerbalOrderAnchorBatch(10).forEach((d) => voIndices.add(d.answerIndex));
    buildLogicBreakthroughBatch(10).forEach((d) => lbIndices.add(d.answerIndex));
  }
  assert.ok(dfIndices.size >= 3, 'buildDataFormulaReflexBatch answerIndex must be shuffled');
  assert.ok(voIndices.size >= 3, 'buildVerbalOrderAnchorBatch answerIndex must be shuffled');
  assert.ok(lbIndices.size >= 3, 'buildLogicBreakthroughBatch answerIndex must be shuffled');

  const shuffledResult = prioritizeAndShuffleDrills([...MEGA_PRECISION_DRILLS.slice(0, 24)], [], 24);
  assert.equal(shuffledResult.batch.length, 24);
  for (const shuffled of shuffledResult.batch) {
    const orig = MEGA_PRECISION_DRILLS.find((m) => m.id === shuffled.id);
    assert.ok(orig);
    assert.equal(shuffled.options[shuffled.answerIndex], orig.options[orig.answerIndex]);
    assert.equal(shuffled.optionAudit?.[shuffled.answerIndex], orig.optionAudit[orig.answerIndex]);
  }
});

test('v1.0.1 content guard: no hardcoded option letters or ordinal positions in explanations', () => {
  const leakRe = /(?:^|[\s（(])[A-D]\s*项|(?<!「|必)选\s*[A-D](?![a-zA-Z0-9必和与或、])|(?:^|[；。\s])[A-D]\s*错[:：]|第[一二三四]项/;
  for (const d of SHENLUN_SUBHEADING_DRILLS) {
    assert.equal(leakRe.test(d.explanation), false, `SHENLUN_SUBHEADING_DRILLS ${d.id} leaks position: ${d.explanation}`);
  }
  for (const q of POL_ECON_QUIZZES) {
    assert.equal(leakRe.test(q.explanation), false, `POL_ECON_QUIZZES ${q.id} leaks letter: ${q.explanation}`);
  }
  for (const d of ARGUMENT_KILLSHOT_DRILLS) {
    assert.equal(leakRe.test(d.detailExplanation), false, `ARGUMENT_KILLSHOT_DRILLS ${d.id} leaks letter: ${d.detailExplanation}`);
  }
  for (const d of READING_DISTRACTOR_DRILLS) {
    assert.equal(leakRe.test(d.detailExplanation), false, `READING_DISTRACTOR_DRILLS ${d.id} leaks letter: ${d.detailExplanation}`);
  }
  for (const d of LOGIC_BREAKTHROUGH_DRILLS) {
    assert.equal(leakRe.test(d.detailExplanation), false, `LOGIC_BREAKTHROUGH_DRILLS ${d.id} leaks letter: ${d.detailExplanation}`);
  }
  const majorItem = MAJOR_CONTEXT_DRILLS.find((d) => d.id === 'major_ctx_12881904');
  assert.ok(majorItem, 'major_ctx_12881904 should exist');
  assert.equal(leakRe.test(majorItem.explanation), false, `major_ctx_12881904 explanation leaks letter`);
});

test('v1.0.1 storage guard: migratePayload keeps fsrsStates (normalized) & customClozeNotes', () => {
  const now = Date.UTC(2026, 11, 12, 12, 0, 0);
  const migrated = migratePayload({
    version: 3,
    updatedAt: now,
    fsrsStates: {
      'cmem:card_alpha': { cardId: 'cmem:card_alpha', dueAt: now + 86_400_000, stability: 4.5, difficulty: 5, reps: 2, lapses: 0, lastReviewAt: now },
      'custom_memory_card:card_beta': { cardId: 'custom_memory_card:card_beta', dueAt: now + 86_400_000, stability: 2.1, difficulty: 5.5, reps: 1, lapses: 0, lastReviewAt: now },
      'empty_invalid': null,
    },
    customClozeNotes: [
      { id: 'cloze_1', title: '挖空测试', rawText: '测试[[挖空]]句', createdAt: now, updatedAt: now },
    ],
  });
  assert.ok(migrated.fsrsStates?.['custom_card:card_alpha'], 'cmem: key should normalize to custom_card:');
  assert.ok(migrated.fsrsStates?.['custom_card:card_beta'], 'custom_memory_card: key should normalize to custom_card:');
  assert.equal(migrated.fsrsStates?.['cmem:card_alpha'], undefined);
  assert.equal(migrated.fsrsStates?.empty_invalid, undefined);
  assert.equal(migrated.customClozeNotes?.length, 1);
  assert.equal(migrated.customClozeNotes?.[0]?.id, 'cloze_1');
});

test('v1.0.1 sync guard: mockExam & customIdiom tombstones plus unknownTop prototype/quota hardening', () => {
  const now = Date.UTC(2026, 11, 12, 12, 0, 0);
  const local = {
    ...createEmptyPayload(now),
    mockExams: [],
    customIdioms: [],
    deletedTombstones: {
      'mockExam:mock_deleted_1': now,
      'customIdiom:cid_deleted_1': now,
    },
  };
  const incoming = {
    ...createEmptyPayload(now - 5000),
    mockExams: [
      { id: 'mock_deleted_1', timestamp: now - 10_000, durationSec: 120, correct: 1, total: 2, score: 50, details: [] },
      { id: 'mock_live_2', timestamp: now + 2000, durationSec: 120, correct: 2, total: 2, score: 100, details: [] },
    ],
    customIdioms: [
      { id: 'cid_deleted_1', word: '我的成语', meaning: 'stale', category: 'custom', createdAt: now - 10_000 },
      { id: 'cid_live_2', word: '新加成语', meaning: 'live', category: 'custom', createdAt: now + 2000 },
    ],
  };
  const merged = mergeSyncPayloads(local, incoming);
  assert.equal(merged.mockExams.some((m) => m.id === 'mock_deleted_1'), false, 'deleted mockExam must stay deleted');
  assert.equal(merged.mockExams.some((m) => m.id === 'mock_live_2'), true, 'newer mockExam recreated after tombstone stays');
  assert.equal(merged.customIdioms.some((c) => c.id === 'cid_deleted_1'), false, 'deleted customIdiom must stay deleted');
  assert.equal(merged.customIdioms.some((c) => c.id === 'cid_live_2'), true);

  const nasty = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"bad":2},"safeKey":"ok"}');
  for (let i = 0; i < 45; i++) {
    nasty[`k_${i}`] = 'x'.repeat(8000);
  }
  const clean = mergeSyncPayloads(createEmptyPayload(now), nasty);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, 'prototype'), false);
  assert.ok(({}).polluted === undefined);
  assert.ok(Object.keys(clean).filter((k) => k.startsWith('k_')).length <= 32);
  assert.ok(Buffer.byteLength(JSON.stringify(clean), 'utf8') < 280 * 1024);
});
