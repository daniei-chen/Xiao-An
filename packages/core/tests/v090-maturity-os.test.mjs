import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  STARTER_MEMORY_CARDS,
  buildErrataPatchMap,
  buildOnboardingSetupPatch,
  buildSanitizedDiagnosticReport,
  computeStudyReportCardData,
  createEmptyPayload,
  exportPersonalAssetsToAnkiTsv,
  findErrataPatch,
  mergeAuxiliaryState,
  sanitizeErrataPatchList,
  shouldPromptOnboarding,
} from '../dist/esm/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(__dirname, '..', '..', '..');
const NOW = Date.UTC(2026, 11, 12, 8, 0, 0);

test('v0.9.0 shouldPromptOnboarding only triggers on completely fresh empty payloads', () => {
  const empty = createEmptyPayload();
  assert.equal(shouldPromptOnboarding(empty), true);

  assert.equal(
    shouldPromptOnboarding({
      ...empty,
      auxiliaryState: { onboardingDone: true },
    }),
    false
  );

  assert.equal(
    shouldPromptOnboarding({
      ...empty,
      records: [
        {
          id: 'r1',
          timestamp: NOW,
          category: 'data_analysis',
          subType: 'mix',
          subTypeLabel: '综合练习',
          totalCount: 5,
          correctCount: 4,
          durationMs: 25000,
        },
      ],
    }),
    false
  );

  const merged = mergeAuxiliaryState(
    { onboardingDone: false, customMemoryCards: [] },
    { onboardingDone: true, customMemoryCards: [] }
  );
  assert.equal(merged?.onboardingDone, true);
});

test('v0.9.0 buildOnboardingSetupPatch creates non-duplicating starter cards and daily budget', () => {
  assert.equal(STARTER_MEMORY_CARDS.length, 10);
  const setup1 = buildOnboardingSetupPatch({
    examName: '2027省考联考',
    examDate: '2027-03-14',
    dailyMinutes: 10,
    seedStarterCards: true,
    existingCards: [],
    now: NOW,
  });
  assert.equal(setup1.preferencesPatch.targetExamName, '2027省考联考');
  assert.equal(setup1.preferencesPatch.dailyMinutesBudget, 5);
  assert.equal(setup1.drillPrefsPatch.dailyGoalQuestions, 30);
  assert.equal(setup1.starterCardsToAdd.length, 10);
  assert.equal(setup1.firstSteps.length, 3);

  const setup2 = buildOnboardingSetupPatch({
    dailyMinutes: 5,
    seedStarterCards: true,
    existingCards: [STARTER_MEMORY_CARDS[0]],
    now: NOW,
  });
  assert.equal(setup2.starterCardsToAdd.length, 9);
});

test('v0.9.0 errata patch sanitization, deduplication, and lookup', () => {
  const patches = sanitizeErrataPatchList([
    { questionId: 'ic_100', correctionNote: '旧版本', updatedAt: 100 },
    { questionId: 'ic_100', correctionNote: '新核正版本', verifiedSource: '现汉第7版', updatedAt: 200 },
    { questionId: '', correctionNote: '无效题号' },
    { questionId: 'ic_200', correctionNote: '' },
  ]);
  assert.equal(patches.length, 1);
  assert.equal(patches[0].correctionNote, '新核正版本');
  const map = buildErrataPatchMap(patches);
  assert.equal(findErrataPatch(map, 'ic_100')?.verifiedSource, '现汉第7版');
  assert.equal(findErrataPatch(map, 'ic_missing'), null);
});

test('v0.9.0 buildSanitizedDiagnosticReport scrubs tokens, passwords, emails, and phones', () => {
  const report = buildSanitizedDiagnosticReport({
    appVersion: '0.9.0',
    versionCode: 49,
    platform: 'web',
    viewport: '390x844',
    scope: 'Feedback',
    errorMessage:
      'Auth failed Bearer eyJhbGciOiJIUzI1NiJ9.abc password=MySecret99 user@example.com 13812345678',
    recentErrors: [
      {
        scope: 'sync',
        message: 'syncKey=my_sync_key_1234 failed for test@kaogong.art',
        at: NOW,
      },
    ],
    stats: { records: 12, mistakes: 3, cards: 5 },
    createdAt: NOW,
  });

  assert.equal(report.errorMessage.includes('eyJhbGci'), false);
  assert.equal(report.errorMessage.includes('MySecret99'), false);
  assert.equal(report.errorMessage.includes('user@example.com'), false);
  assert.equal(report.errorMessage.includes('13812345678'), false);
  assert.ok(report.errorMessage.includes('[REDACTED]'));
  assert.ok(report.errorMessage.includes('[EMAIL]'));
  assert.ok(report.errorMessage.includes('[PHONE]'));
  assert.equal(report.recentErrors[0].message.includes('my_sync_key_1234'), false);
});

test('v0.9.0 exportPersonalAssetsToAnkiTsv sanitizes tabs/newlines and skips mastered mistakes', () => {
  const tsv = exportPersonalAssetsToAnkiTsv(
    [
      {
        id: 'c1',
        front: '正面\t问题\n换行',
        back: '背面\n解析',
        tag: '言语 专项',
        deck: '冲刺组',
        mnemonic: '口诀记牢',
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
    [
      {
        id: 'm1',
        timestamp: NOW,
        category: 'data_analysis',
        subType: 'mix',
        subTypeLabel: '两期比重',
        prompt: '活跃错题\t题干',
        userAnswer: 'A',
        expectedAnswer: 'B',
        formula: 'A/B',
        explanation: '注意基期现期',
        mastered: false,
      },
      {
        id: 'm2',
        timestamp: NOW,
        category: 'idioms',
        subType: 'context',
        subTypeLabel: '成语',
        prompt: '已斩错题不应导出',
        userAnswer: 'A',
        expectedAnswer: 'B',
        formula: '',
        explanation: '',
        mastered: true,
      },
    ]
  );

  assert.ok(tsv.startsWith('#separator:tab\n#html:true'));
  assert.ok(tsv.includes('正面 问题<br>换行\t背面<br>解析<br><br>防坑口诀：口诀记牢'));
  assert.ok(tsv.includes('活跃错题 题干\t正确答案：B<br><br>解析：注意基期现期\t小岸_错题_资料分析'));
  assert.equal(tsv.includes('已斩错题不应导出'), false);
});

test('v0.9.0 computeStudyReportCardData & structural maturity guards', () => {
  const payload = createEmptyPayload();
  payload.preferences.targetExamName = '国考副省';
  payload.preferences.targetExamDate = '2026-12-20';
  payload.records.push({
    id: 'r1',
    timestamp: NOW,
    category: 'data_analysis',
    subType: 'rate',
    subTypeLabel: '增长率',
    totalCount: 10,
    correctCount: 9,
    durationMs: 40000,
  });
  payload.mistakes.push({
    id: 'm1',
    timestamp: NOW,
    category: 'idioms',
    subType: 'context',
    subTypeLabel: '逻辑填空',
    prompt: 'P',
    userAnswer: 'A',
    expectedAnswer: 'B',
    formula: '',
    explanation: '',
    mastered: true,
    desensitizedStreak: 3,
  });
  payload.auxiliaryState = { customMemoryCards: STARTER_MEMORY_CARDS.slice(0, 4) };

  const card = computeStudyReportCardData(payload, NOW);
  assert.equal(card.totalAnswered, 10);
  assert.equal(card.accuracyPct, 90);
  assert.equal(card.desensitizedMistakes, 1);
  assert.equal(card.customCardCount, 4);
  assert.equal(card.strongestSubject, '资料分析');
  assert.ok(card.phaseLabel.includes('冲刺'));

  const ciYml = fs.readFileSync(path.join(REPO_DIR, 'deploy', 'ci-github-actions.yml'), 'utf8');
  assert.ok(ciYml.includes('npm test') && ciYml.includes('npm run build:web'));

  const gradle = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'android', 'app', 'build.gradle'), 'utf8');
  assert.ok(gradle.includes('debuggable false') && !gradle.includes('signingConfig'));

  for (const rel of [
    'scripts/sign-release-apk.mjs',
    'apps/web/src/components/OnboardingWizardModal.tsx',
    'apps/web/src/components/PrivacySovereigntyModal.tsx',
    'apps/web/src/components/StudyReportCardModal.tsx',
    'apps/web/src/components/InstallGuideBanner.tsx',
    'apps/web/src/utils/clientDiagnostics.ts',
    'apps/web/src/utils/errataPatches.ts',
    'apps/web/src/store/appStoreHelpers.ts',
    'server/lib/maturityStore.mjs',
    'server/lib/maturityRoutes.mjs',
    'server/lib/publicContentRoutes.mjs',
  ]) {
    assert.ok(fs.existsSync(path.join(REPO_DIR, rel)), `缺少文件 ${rel}`);
  }
});
