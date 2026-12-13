import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyPayload,
  migratePayload,
} from '../dist/esm/index.js';
import { SYNC_BUCKETS } from '../../../server/lib/serverUtils.mjs';

test('v1.0.2 migratePayload canonical fidelity across full SyncPayload buckets', () => {
  const now = Date.now() - 60_000;
  const raw = {
    version: 3,
    updatedAt: now,
    resetAt: now - 100_000,
    records: [
      { id: 'rec_1', timestamp: now - 10_000, category: 'basic_calc', subType: 'two_mul_11', subTypeLabel: '11速算', totalCount: 10, correctCount: 9, durationMs: 20_000 },
    ],
    mistakes: [
      { id: 'm_1', timestamp: now - 10_000, category: 'idioms', subType: 'context', subTypeLabel: '逻辑填空', prompt: 'p', userAnswer: 'A', expectedAnswer: 'B', formula: 'f', explanation: 'e', mastered: false },
    ],
    fsrsStates: {
      'cmem:card_x': { cardId: 'cmem:card_x', dueAt: now + 86_400_000, stability: 3.2, difficulty: 5, reps: 1, lapses: 0, lastReviewAt: now },
      'custom_memory_card:card_y': { cardId: 'custom_memory_card:card_y', dueAt: now + 86_400_000, stability: 4.5, difficulty: 4.5, reps: 2, lapses: 0, lastReviewAt: now },
    },
    customClozeNotes: [
      { id: 'cloze_x', title: '笔记', rawText: '行测[[高频]]公式', createdAt: now, updatedAt: now },
    ],
    deletedTombstones: {
      'card:old_card': now - 5000,
    },
    lastBackupExportAt: now - 2000,
    auxiliaryState: {
      updatedAt: now,
      customMemoryCards: [
        { id: 'card_x', front: '词根', back: '解释', tag: '言语', createdAt: now, updatedAt: now },
      ],
      drillPrefs: { dailyGoalQuestions: 30, warmPaper: true },
    },
  };
  const migrated = migratePayload(raw);
  assert.equal(migrated.records.length, 1);
  assert.equal(migrated.mistakes.length, 1);
  assert.equal(migrated.resetAt, now - 100_000);
  assert.ok(migrated.fsrsStates?.['custom_card:card_x']);
  assert.ok(migrated.fsrsStates?.['custom_card:card_y']);
  assert.equal(migrated.fsrsStates?.['cmem:card_x'], undefined);
  assert.equal(migrated.customClozeNotes?.[0]?.id, 'cloze_x');
  assert.equal(migrated.deletedTombstones?.['card:old_card'], now - 5000);
  assert.equal(migrated.lastBackupExportAt, now - 2000);
  assert.equal(migrated.auxiliaryState?.drillPrefs?.dailyGoalQuestions, 30);
});

test('v1.0.2 SYNC_BUCKETS covers all 23 SyncPayload top-level sync buckets', () => {
  const sample = createEmptyPayload(Date.UTC(2026, 11, 13, 10, 0, 0));
  for (const key of [
    'records',
    'mistakes',
    'idiomProgress',
    'planTodos',
    'focusSessions',
    'theoryProgress',
    'lectureProgress',
    'preferences',
    'profile',
    'auxiliaryState',
    'deletedTombstones',
    'lastBackupExportAt',
    'customClozeNotes',
    'customIdioms',
    'fsrsStates',
    'dailyCheckIn',
    'mockExams',
    'cognitiveScores',
    'resetAt',
    'shenlunSavedIds',
    'shenlunMasteredIds',
    'idiomXp',
    'idiomBestStreak',
  ]) {
    assert.ok(SYNC_BUCKETS.includes(key), `Missing SYNC_BUCKET: ${key}`);
  }
  assert.equal(SYNC_BUCKETS.length, 23);
  assert.ok('shenlunSavedIds' in sample && 'idiomXp' in sample);
});
