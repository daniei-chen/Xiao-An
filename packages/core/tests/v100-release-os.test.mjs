import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DATA_ANALYSIS_ITEMS,
  DATA_CHART_FINDER_SETS,
  DEFINITION_COMPONENT_DRILLS,
  DOC_FORMAT_QUIZ,
  GRAPHIC_FEATURE_TRIGGER_DRILLS,
  GRAPHIC_TWIN_BRANCH_DRILLS,
  LAW_SCENARIO_DRILLS,
  PITFALL_MUSEUM,
  POLITICAL_CONFUSABLE_DRILLS,
  POL_ECON_QUIZZES,
  QUANT_INSTANT_KILL_DRILLS,
  QUANT_TEMPLATE_TOPICS,
  SHENLUN_COUNTERMEASURES,
  SHENLUN_DIALECTICAL_ESSAYS,
  SHENLUN_FORMAT_BUG_CASES,
  SHENLUN_POINT_SPOT_DRILLS,
  VERBAL_SENTENCE_DRILLS,
  VERBAL_XRAY_CASES,
  buildErrataQuestionKey,
  computeBackupReminderState,
  computeLearningMilestones,
  createEmptyPayload,
  extractOptionAudits,
  getSubjectCauseTags,
  mergeSyncPayloadsWithStats,
} from '../dist/esm/index.js';

const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);

test('v1.0.0 extractOptionAudits parses structured and quoted/lettered option audits safely', () => {
  const fromQuoted = extractOptionAudits(
    ['南辕北辙', '背道而驰', '缘木求鱼', '刻舟求剑'],
    0,
    '「南辕北辙」比喻行动与目的正好相反，符合语境；「背道而驰」指方向完全相反；「缘木求鱼」指方法不对；「刻舟求剑」指不知变通。'
  );
  assert.ok(fromQuoted && fromQuoted.length === 4);
  assert.equal(fromQuoted[0].isAnswer, true);
  assert.ok(fromQuoted[0].reason.includes('行动与目的'));
  assert.ok(fromQuoted[2].reason.includes('方法不对'));

  const fromLetters = extractOptionAudits(
    ['选项一', '选项二', '选项三', '选项四'],
    1,
    'A项概念混淆；B项表述精准符合原文；C项偷换时间；D项无中生有。'
  );
  assert.ok(fromLetters && fromLetters.length === 4);
  assert.equal(fromLetters[1].isAnswer, true);
  assert.ok(fromLetters[3].reason.includes('无中生有'));

  assert.equal(extractOptionAudits(['甲', '乙', '丙', '丁'], 0, '直接看语感选甲即可。'), null);
});

test('v1.0.0 computeLearningMilestones, computeBackupReminderState & subject cause helpers', () => {
  const p = createEmptyPayload();
  p.dailyCheckIn = { streakDays: 10, lastDate: '2026-12-12', historyDates: [] };
  p.records.push(
    {
      id: 'r1',
      timestamp: NOW,
      category: 'data_analysis',
      subType: 'rate',
      subTypeLabel: '增长率',
      totalCount: 120,
      correctCount: 96,
      durationMs: 600000,
    },
    {
      id: 'r2',
      timestamp: NOW,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '逻辑填空',
      totalCount: 10,
      correctCount: 8,
      durationMs: 60000,
    }
  );
  const m = computeLearningMilestones(p);
  assert.equal(m.totalCount, 12);
  assert.ok(m.items.find((i) => i.id === 'first_step')?.unlocked);
  assert.ok(m.items.find((i) => i.id === 'streak_7')?.unlocked);
  assert.ok(m.items.find((i) => i.id === 'drill_100')?.unlocked);
  assert.equal(m.nextTarget?.id, 'streak_21');

  const remFresh = computeBackupReminderState({ ...p, lastBackupExportAt: NOW - 2 * 86_400_000 }, NOW);
  assert.equal(remFresh.shouldRemind, false);

  const remStale = computeBackupReminderState({ ...p, lastBackupExportAt: NOW - 20 * 86_400_000 }, NOW);
  assert.equal(remStale.shouldRemind, true);
  assert.ok(remStale.daysSinceBackup >= 20);

  assert.ok(getSubjectCauseTags('judgment').includes('关系方向'));
  assert.equal(buildErrataQuestionKey('theory', 'q_01'), 'q_01');
  assert.equal(buildErrataQuestionKey('theory', ''), 'theory');
});

test('v1.0.0 deletedTombstones prevents cross-device resurrection, respects TTL and 1000-cap, preserves lastBackupExportAt', () => {
  const local = createEmptyPayload();
  local.lastBackupExportAt = NOW - 5 * 86_400_000;
  local.deletedTombstones = {
    'mistake:m_del': NOW - 1000,
    'todo:t_del': NOW - 1000,
    'card:c_del': NOW - 1000,
    'cloze:z_del': NOW - 1000,
    'mistake:expired': NOW - 200 * 86_400_000, // > 180d TTL -> pruned
  };

  const remote = createEmptyPayload();
  remote.lastBackupExportAt = NOW;
  remote.mistakes.push(
    {
      id: 'm_del',
      timestamp: NOW - 5000,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '逻辑填空',
      prompt: 'deleted',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '',
      explanation: '',
      mastered: false,
    },
    {
      id: 'm_keep',
      timestamp: NOW,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '逻辑填空',
      prompt: 'keep',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '',
      explanation: '',
      mastered: false,
    }
  );
  remote.planTodos.push({ id: 't_del', date: '2026-12-12', title: 'deleted todo', mins: 10, done: false });
  remote.auxiliaryState = {
    customMemoryCards: [{ id: 'c_del', front: 'f', back: 'b', tag: 't', createdAt: NOW - 2000, updatedAt: NOW - 2000 }],
  };
  remote.customClozeNotes = [{ id: 'z_del', text: 'n', blanked: 'n', createdAt: NOW - 2000 }];

  const res = mergeSyncPayloadsWithStats(local, remote);
  assert.equal(res.payload.mistakes.some((m) => m.id === 'm_del'), false);
  assert.equal(res.payload.mistakes.some((m) => m.id === 'm_keep'), true);
  assert.equal(res.payload.planTodos.some((t) => t.id === 't_del'), false);
  assert.equal(res.payload.auxiliaryState?.customMemoryCards?.some((c) => c.id === 'c_del'), false);
  assert.equal(res.payload.customClozeNotes?.some((z) => z.id === 'z_del'), false);
  assert.ok(res.tombstonesApplied >= 4);
  assert.equal(res.payload.lastBackupExportAt, NOW);
  assert.equal(Object.prototype.hasOwnProperty.call(res.payload.deletedTombstones ?? {}, 'mistake:expired'), false);

  // Verify 1000 cap
  const manyLocal = createEmptyPayload();
  const tomb = {};
  for (let i = 0; i < 1150; i++) {
    tomb[`mistake:cap_${i}`] = NOW - i * 1000;
  }
  manyLocal.deletedTombstones = tomb;
  const capped = mergeSyncPayloadsWithStats(manyLocal, createEmptyPayload());
  assert.equal(Object.keys(capped.payload.deletedTombstones ?? {}).length, 1000);
});

test('v1.0.0 13 expanded content banks satisfy minimum quotas, unique IDs, and valid answers', () => {
  const banks = [
    ['LAW_SCENARIO_DRILLS', LAW_SCENARIO_DRILLS, 40],
    ['QUANT_INSTANT_KILL_DRILLS', QUANT_INSTANT_KILL_DRILLS, 40],
    ['QUANT_TEMPLATE_TOPICS', QUANT_TEMPLATE_TOPICS, 36],
    ['SHENLUN_FORMAT_BUG_CASES', SHENLUN_FORMAT_BUG_CASES, 24],
    ['DOC_FORMAT_QUIZ', DOC_FORMAT_QUIZ, 40],
    ['SHENLUN_DIALECTICAL_ESSAYS', SHENLUN_DIALECTICAL_ESSAYS, 24],
    ['SHENLUN_POINT_SPOT_DRILLS', SHENLUN_POINT_SPOT_DRILLS, 40],
    ['SHENLUN_COUNTERMEASURES', SHENLUN_COUNTERMEASURES, 40],
    ['POL_ECON_QUIZZES', POL_ECON_QUIZZES, 40],
    ['POLITICAL_CONFUSABLE_DRILLS', POLITICAL_CONFUSABLE_DRILLS, 40],
    ['GRAPHIC_FEATURE_TRIGGER_DRILLS', GRAPHIC_FEATURE_TRIGGER_DRILLS, 40],
    ['GRAPHIC_TWIN_BRANCH_DRILLS', GRAPHIC_TWIN_BRANCH_DRILLS, 40],
    ['DATA_ANALYSIS_ITEMS', DATA_ANALYSIS_ITEMS, 30],
    ['VERBAL_SENTENCE_DRILLS', VERBAL_SENTENCE_DRILLS, 40],
    ['DEFINITION_COMPONENT_DRILLS', DEFINITION_COMPONENT_DRILLS, 40],
    ['PITFALL_MUSEUM', PITFALL_MUSEUM, 40],
    ['DATA_CHART_FINDER_SETS', DATA_CHART_FINDER_SETS, 14],
    ['VERBAL_XRAY_CASES', VERBAL_XRAY_CASES, 20],
  ];

  for (const chart of DATA_CHART_FINDER_SETS) {
    assert.equal(chart.labels.length, chart.bars.length, `${chart.id} bars length mismatch`);
    assert.equal(chart.labels.length, chart.linePct.length, `${chart.id} linePct length mismatch`);
  }

  for (const [name, list, minCount] of banks) {
    assert.ok(Array.isArray(list), `${name} must be an array`);
    assert.ok(list.length >= minCount, `${name} count ${list.length} < ${minCount}`);
    const keys = new Set();
    for (const item of list) {
      const k = String(item.id ?? item.key ?? '');
      assert.ok(k.length > 0, `${name} contains entry without id/key`);
      assert.equal(keys.has(k), false, `${name} duplicate id/key: ${k}`);
      keys.add(k);
      if (Array.isArray(item.options) && typeof item.answerIndex === 'number') {
        assert.ok(
          item.answerIndex >= 0 && item.answerIndex < item.options.length,
          `${name} ${k} invalid answerIndex=${item.answerIndex}`
        );
      }
    }
  }
});

test('v1.0.0 Round 3 fixes: soft semantic tokens, OptionAuditCollapse reset, mistake dedupe & accurate UI counts', () => {
  const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const read = (rel) => fs.readFileSync(path.join(repoDir, rel), 'utf8');

  const themeCss = read('apps/web/src/styles/theme.css');
  assert.ok(themeCss.includes('--good-soft:'), 'theme.css must define --good-soft');
  assert.ok(themeCss.includes('--bad-soft:'), 'theme.css must define --bad-soft');

  const parityBars = read('apps/web/src/components/RunnerParityBars.tsx');
  assert.match(parityBars, /useEffect\(\s*\(\)\s*=>\s*\{\s*setExpanded\(false\);\s*\}/);

  const storeSrc = read('apps/web/src/store/useAppStore.ts');
  assert.ok(storeSrc.includes('function isSameActiveMistake('), 'useAppStore must define isSameActiveMistake');
  assert.ok(storeSrc.includes('function removeDeletedTombstones('), 'useAppStore must define removeDeletedTombstones');

  const lectureSrc = read('apps/web/src/components/MarkLectureReader.tsx');
  assert.equal(lectureSrc.includes('15题随堂测'), false);
  assert.equal(lectureSrc.includes('15 题随堂'), false);

  const judgmentSrc = read('apps/web/src/pages/JudgmentPage.tsx');
  assert.equal(judgmentSrc.includes("meta: '24 组对照'"), false);

  const shenlunSrc = read('apps/web/src/pages/ShenlunPage.tsx');
  assert.equal(shenlunSrc.includes('公文格式找茬 (12 份)'), false);
});
