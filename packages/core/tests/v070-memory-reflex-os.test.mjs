import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ARGUMENT_KILLSHOT_DRILLS,
  DATA_QUALITATIVE_DRILLS,
  LEGAL_NUMBERS_MICRO_DRILLS,
  LEGAL_NUMBERS_SUBJECTS_CARDS,
  LOGIC_FALLACY_SET_DRILLS,
  READING_DISTRACTOR_DRILLS,
  SHENLUN_DOC_BLOCK_CARDS,
  SHENLUN_KEYWORDS_REWRITE_DRILLS,
  buildCustomReviewBatchFromMistakes,
  buildDailyGoldenCombo,
  buildFragmentMixBatch,
  buildPocketFoldableHtml,
  buildSmartRadioChannels,
  classifySharedImportText,
  computeSyncDiffSummary,
  computeWeeklyComparison,
  createEmptyPayload,
  generateInterYearGrowthBatch,
  generateMixGrowthBatch,
  generateTwoPeriodRatioBatch,
  mergeAuxiliaryState,
  mergeSyncPayloadsWithStats,
  parseClozeSegments,
  recommendTargetedMicroDrill,
  sanitizeImportedPayload,
} from '../dist/esm/index.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');

test('parseClozeSegments: 解析 {{}} / ** / == / 【】四种挖空标记及边界兜底', () => {
  assert.deepEqual(parseClozeSegments(''), []);
  const segs = parseClozeSegments('修改宪法专属{{全国人大}}，紧急状态由**全国人大常委会**决定、==国家主席==宣布，乡级由【省政府】定。');
  const clozes = segs.filter((s) => s.isCloze);
  assert.deepEqual(
    clozes.map((s) => [s.text, s.clozeIndex]),
    [
      ['全国人大', 0],
      ['全国人大常委会', 1],
      ['国家主席', 2],
      ['省政府', 3],
    ]
  );
  assert.equal(segs.map((s) => (s.isCloze ? s.text : s.text)).join('').includes('修改宪法专属全国人大'), true);
});

test('buildCustomReviewBatchFromMistakes: 优先抽取未掌握且标犹豫或 0 次复测错题', () => {
  const mistakes = [
    {
      id: 'm_done',
      timestamp: 5000,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '逻辑填空',
      prompt: '已掌握题',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '',
      explanation: '',
      mastered: true,
      reviewCount: 2,
    },
    {
      id: 'm_reviewed',
      timestamp: 4000,
      category: 'logic',
      subType: 'logic',
      subTypeLabel: '加强削弱',
      prompt: '常规未掌握但复测过 2 次',
      userAnswer: 'A',
      expectedAnswer: 'C',
      formula: '',
      explanation: '',
      mastered: false,
      reviewCount: 2,
    },
    {
      id: 'm_uncertain',
      timestamp: 1000,
      category: 'logic',
      subType: 'logic',
      subTypeLabel: '犹豫蒙对',
      prompt: '标记犹豫',
      userAnswer: 'D',
      expectedAnswer: 'D',
      formula: '',
      explanation: '',
      mastered: false,
      uncertain: true,
      reviewCount: 1,
    },
    {
      id: 'm_zero',
      timestamp: 3000,
      category: 'data_analysis',
      subType: 'growth',
      subTypeLabel: '增长率',
      prompt: '0 次复测',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '',
      explanation: '',
      mastered: false,
      reviewCount: 0,
    },
  ];

  const picked = buildCustomReviewBatchFromMistakes(mistakes, { limit: 10 });
  assert.deepEqual(
    picked.map((m) => m.id),
    ['m_uncertain', 'm_zero', 'm_reviewed']
  );

  const onlyUncertain = buildCustomReviewBatchFromMistakes(mistakes, { onlyUncertain: true });
  assert.deepEqual(onlyUncertain.map((m) => m.id), ['m_uncertain']);
});

test('buildPocketFoldableHtml: 生成 A4 打印样式且严格 HTML 转义避免 XSS', () => {
  const html = buildPocketFoldableHtml({
    examName: '2027安徽省考<冲刺>',
    targetDate: '2027-03-15',
    cards: [
      {
        id: 'mc_1',
        front: '行政复议一般期限{{60日}} <script>alert(1)</script>',
        back: '新法 60 日，简易决定 30 日',
        tag: '法条',
        deck: '行政法',
        mnemonic: '申请60+简易30',
        starred: true,
        createdAt: 1000,
        updatedAt: 2000,
      },
    ],
    mistakes: [
      {
        id: 'm1',
        timestamp: 2000,
        category: 'logic',
        subType: 'logic',
        subTypeLabel: '真假推理',
        prompt: '只有 A 才 B',
        userAnswer: 'A',
        expectedAnswer: 'B -> A',
        formula: '逆否命题',
        explanation: '肯后推肯前',
        mastered: false,
        userMnemonic: '只有后推前',
      },
    ],
  });
  assert.ok(html.includes('@page { size: A4 portrait'));
  assert.ok(html.includes('cloze-blank'));
  assert.ok(html.includes('申请60+简易30'));
  assert.ok(html.includes('只有后推前'));
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('computeSyncDiffSummary: 计算本地与远端 6 维度差值并标识较大波动', () => {
  const local = createEmptyPayload();
  local.records.push({
    id: 'r1',
    timestamp: 1000,
    category: 'idioms',
    subType: 'context',
    subTypeLabel: '逻辑填空',
    totalCount: 10,
    correctCount: 8,
    durationMs: 25000,
  });
  const remote = createEmptyPayload();
  for (let i = 0; i < 6; i++) {
    remote.mistakes.push({
      id: `m_${i}`,
      timestamp: 2000 + i,
      category: 'logic',
      subType: 'logic',
      subTypeLabel: '削弱',
      prompt: 'q',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '',
      explanation: '',
      mastered: false,
    });
  }
  const diff = computeSyncDiffSummary(local, remote);
  assert.equal(diff.items.length, 6);
  const recItem = diff.items.find((x) => x.key === 'records');
  const misItem = diff.items.find((x) => x.key === 'mistakes');
  assert.equal(recItem?.delta, -1);
  assert.equal(misItem?.delta, 6);
  assert.equal(diff.hasMajorDelta, true);
});

test('computeWeeklyComparison & buildDailyGoldenCombo: 7天同比对比与 5/10/15m 黄金串联流程', () => {
  const now = 1_765_000_000_000;
  const DAY = 86_400_000;
  const records = [
    { id: 'prev', timestamp: now - 10 * DAY, category: 'data_analysis', subType: 'growth', subTypeLabel: '增长率', totalCount: 10, correctCount: 6, durationMs: 200_000 },
    { id: 'cur', timestamp: now - 2 * DAY, category: 'data_analysis', subType: 'growth', subTypeLabel: '增长率', totalCount: 20, correctCount: 18, durationMs: 200_000 },
  ];
  const focus = [
    { id: 'f1', timestamp: now - 10 * DAY, label: '专注', plannedSeconds: 1200, actualSeconds: 1200, completed: true },
    { id: 'f2', timestamp: now - 1 * DAY, label: '专注', plannedSeconds: 1800, actualSeconds: 1800, completed: true },
  ];
  const cmp = computeWeeklyComparison(records, focus, now);
  assert.equal(cmp.thisWeek.questions, 20);
  assert.equal(cmp.lastWeek.questions, 10);
  assert.equal(cmp.deltaQuestions, 10);
  assert.equal(cmp.thisWeek.accuracy, 90);
  assert.equal(cmp.lastWeek.accuracy, 60);
  assert.equal(cmp.deltaAccuracy, 30);
  assert.equal(cmp.deltaAvgSec, -10);
  assert.equal(cmp.deltaFocusMinutes, 10);

  const emptyCmp = computeWeeklyComparison([], [], now);
  assert.equal(emptyCmp.thisWeek.questions, 0);

  const combo5 = buildDailyGoldenCombo({ minutes: 5, rescueCount: 12, sprintMode: true, todayAnswered: 5, dailyGoal: 20, pendingMistakeCount: 10 });
  const combo15 = buildDailyGoldenCombo({ minutes: 15, rescueCount: 12, sprintMode: false, todayAnswered: 5, dailyGoal: 20, pendingMistakeCount: 10 });
  assert.equal(combo5.steps.length, 3);
  assert.equal(combo5.minutes, 5);
  assert.equal(combo15.minutes, 15);
  assert.ok(combo15.steps[1].targetCount > combo5.steps[1].targetCount);
});

test('classifySharedImportText: 智能识别多行问答 / 冒号摘录 / 短词 / 申论金句', () => {
  const bulk = classifySharedImportText('混合增长率口诀 :: 居中偏大\n两期比重差 :: 小于|a-b|');
  assert.equal(bulk.kind, 'bulk_cards');
  assert.equal(bulk.cards.length, 2);

  const single = classifySharedImportText('行政处罚当场上限：个人200元以下，法人3000元以下');
  assert.equal(single.kind, 'single_card');
  assert.equal(single.cards[0].front, '行政处罚当场上限');

  const shortWord = classifySharedImportText('相得益彰');
  assert.equal(shortWord.kind, 'idiom_lookup');

  const quote = classifySharedImportText('坚持问题导向与目标导向相统一，全面推进数字赋能基层治理现代化的重要制度创新实践。');
  assert.equal(quote.kind, 'shenlun_quote');
});

test('Wave 2 题库规模与 3 类资料程序化题库严谨性验证', () => {
  assert.equal(DATA_QUALITATIVE_DRILLS.length, 45);
  assert.equal(ARGUMENT_KILLSHOT_DRILLS.length, 45);
  assert.equal(LOGIC_FALLACY_SET_DRILLS.length, 35);
  assert.equal(READING_DISTRACTOR_DRILLS.length, 40);
  assert.equal(SHENLUN_KEYWORDS_REWRITE_DRILLS.length, 50);
  assert.equal(SHENLUN_DOC_BLOCK_CARDS.length, 30);
  assert.equal(LEGAL_NUMBERS_SUBJECTS_CARDS.length, 60);
  assert.equal(LEGAL_NUMBERS_MICRO_DRILLS.length, 40);

  for (const card of LEGAL_NUMBERS_SUBJECTS_CARDS) {
    assert.ok(card.lawSource && card.lawSource.trim().length >= 3, `法条卡 ${card.id} 必须标注法律依据`);
  }
  const allDrills = [
    ...DATA_QUALITATIVE_DRILLS,
    ...ARGUMENT_KILLSHOT_DRILLS,
    ...LOGIC_FALLACY_SET_DRILLS,
    ...READING_DISTRACTOR_DRILLS,
    ...SHENLUN_KEYWORDS_REWRITE_DRILLS,
    ...LEGAL_NUMBERS_MICRO_DRILLS,
  ];
  for (const d of allDrills) {
    assert.ok(d.options.length >= 2);
    assert.ok(d.answerIndex >= 0 && d.answerIndex < d.options.length, `${d.id} answerIndex 越界`);
  }

  const mixBatch = generateMixGrowthBatch(8, 20261212);
  const ratioBatch = generateTwoPeriodRatioBatch(8, 20261212);
  const interBatch = generateInterYearGrowthBatch(8, 20261212);
  assert.equal(mixBatch.length, 8);
  assert.equal(ratioBatch.length, 8);
  assert.equal(interBatch.length, 8);

  const hubMix = buildFragmentMixBatch(14, 12345);
  assert.equal(hubMix.length, 14);
  const targeted = recommendTargetedMicroDrill([
    {
      id: 'ms1',
      timestamp: 1000,
      category: 'judgment',
      subType: 'logic_fallacy',
      subTypeLabel: '逻辑谬误',
      prompt: 'p',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '',
      explanation: '',
      mastered: false,
    },
  ]);
  assert.ok(targeted.items.length > 0);
});

test('Radio 3.0 第 6 频道与 storage v0.7.0 字段合并及 resetAt 水位守护', () => {
  const empty = createEmptyPayload();
  const channels = buildSmartRadioChannels(empty, {
    legalCards: LEGAL_NUMBERS_SUBJECTS_CARDS.slice(0, 5).map((c) => ({
      id: c.id,
      title: c.front,
      category: c.domain,
      numbers: c.trapNote,
      rule: c.back,
      source: c.lawSource,
    })),
    docBlocks: SHENLUN_DOC_BLOCK_CARDS.slice(0, 4).map((d) => ({
      id: d.id,
      docType: d.stage,
      title: d.scene,
      formatRule: `${d.front} → ${d.back}`,
      pitfall: d.exampleSentence,
    })),
  });
  assert.equal(channels.length, 6);
  const legalCh = channels.find((c) => c.id === 'legal_numbers_formulas');
  assert.ok(legalCh && legalCh.items.length === 9);

  const imported = sanitizeImportedPayload({
    version: 3,
    updatedAt: 5000,
    mistakes: [
      {
        id: 'm_v070',
        timestamp: 4000,
        category: 'logic',
        subType: 'logic',
        subTypeLabel: '加强削弱',
        prompt: '题干',
        userAnswer: 'A',
        expectedAnswer: 'B',
        formula: '',
        explanation: '',
        mastered: false,
        uncertain: true,
        userMnemonic: '先找论点因果链',
      },
    ],
    auxiliaryState: {
      customMemoryCards: [
        {
          id: 'mc_1',
          front: '重大误解撤销期',
          back: '90日',
          tag: '民法典',
          deck: '行政民法',
          mnemonic: '重大误解短90天',
          starred: true,
          createdAt: 4000,
          updatedAt: 5000,
        },
      ],
      drillPrefs: {
        sprintMode: true,
        dailyComboMinutes: 15,
      },
      updatedAt: 5000,
    },
  });
  assert.ok(imported);
  assert.equal(imported.mistakes[0].userMnemonic, '先找论点因果链');
  assert.equal(imported.auxiliaryState?.customMemoryCards?.[0]?.starred, true);
  assert.equal(imported.auxiliaryState?.customMemoryCards?.[0]?.deck, '行政民法');
  assert.equal(imported.auxiliaryState?.customMemoryCards?.[0]?.mnemonic, '重大误解短90天');
  assert.equal(imported.auxiliaryState?.drillPrefs?.sprintMode, true);
  assert.equal(imported.auxiliaryState?.drillPrefs?.dailyComboMinutes, 15);

  const mergedAux = mergeAuxiliaryState(
    { drillPrefs: { sprintMode: false, dailyComboMinutes: 5 }, updatedAt: 1000 },
    { drillPrefs: { sprintMode: true, dailyComboMinutes: 15 }, updatedAt: 2000 }
  );
  assert.equal(mergedAux?.drillPrefs?.sprintMode, true);
  assert.equal(mergedAux?.drillPrefs?.dailyComboMinutes, 15);

  const watermark = Date.now() - 10_000;
  const local = createEmptyPayload();
  local.resetAt = watermark;
  local.updatedAt = watermark;
  const staleRemote = createEmptyPayload();
  staleRemote.updatedAt = watermark - 5000;
  staleRemote.auxiliaryState = { drillPrefs: { sprintMode: true }, updatedAt: watermark - 5000 };
  const merged = mergeSyncPayloadsWithStats(local, staleRemote).payload;
  assert.equal(merged.auxiliaryState?.drillPrefs?.sprintMode, undefined);
});

test('Android 锁屏电台服务/开机重调度清单守卫与言语子分片搜索引擎守卫', () => {
  const manifestPath = path.join(REPO_DIR, 'apps', 'web', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  assert.ok(manifest.includes('AudioControlService'));
  assert.ok(manifest.includes('BootReminderReceiver'));
  assert.ok(manifest.includes('RECEIVE_BOOT_COMPLETED'));

  const dataDir = path.join(REPO_DIR, 'apps', 'web', 'src', 'data');
  const verbalAll = JSON.parse(fs.readFileSync(path.join(dataDir, 'searchIndex.verbal.generated.json'), 'utf8'));
  const verbalWords = JSON.parse(fs.readFileSync(path.join(dataDir, 'searchIndex.verbal_words.generated.json'), 'utf8'));
  const verbalCtx = JSON.parse(fs.readFileSync(path.join(dataDir, 'searchIndex.verbal_context.generated.json'), 'utf8'));
  assert.equal(verbalWords.total + verbalCtx.total, verbalAll.total, '言语子分片条目数之和必须精确对齐言语主分片');
  assert.ok(verbalWords.total > 1000 && verbalCtx.total > 1000);

  const globalSearchSrc = fs.readFileSync(
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'GlobalSearchModal.tsx'),
    'utf8'
  );
  assert.ok(globalSearchSrc.includes('searchIndex.verbal_words.generated.json'));
  assert.ok(globalSearchSrc.includes('searchIndex.verbal_context.generated.json'));
  assert.equal(globalSearchSrc.includes('searchIndex.generated.json'), false);
});
