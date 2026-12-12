import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DATA_FORMULA_REFLEX_DRILLS,
  LOGIC_BREAKTHROUGH_DRILLS,
  V060_REFLEX_DRILL_COUNTS,
  VERBAL_ORDER_ANCHOR_DRILLS,
  buildDataFormulaReflexBatch,
  buildLogicBreakthroughBatch,
  buildPreExamCheatbookMarkdown,
  buildSmartRadioChannels,
  buildVerbalOrderAnchorBatch,
  computeSubjectSpeedAccuracyMatrix,
  computeUniversalRescueQueue,
  createEmptyPayload,
  exportMemoryCardsToMarkdown,
  mergeAuxiliaryState,
  parseBulkMemoryCards,
} from '../dist/esm/index.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');

test('parseBulkMemoryCards & exportMemoryCardsToMarkdown: 支持多分隔符解析、去表头去重与无损往返', () => {
  const raw = [
    '# 我的笔记',
    'front,back,tag',
    '正面 | 背面 | 标签',
    '两期比重差 :: (A/B)×(a-b)/(1+a) :: 资料分析',
    '两期比重差 :: (A/B)×(a-b)/(1+a) :: 资料分析',
    '- 只有才 | 后推前（只有P才Q => Q→P） | 判断推理',
    '无效孤立行没有分隔符',
    '\"Market\",\"Determines resource allocation\",\"Politics\"',
    '年均增长量\t(末 - 初)/n\t公式',
  ].join('\n');

  const cards = parseBulkMemoryCards(raw, '默认签', 1_765_000_000_000);
  assert.equal(cards.length, 4, '应跳过表头/空行/孤立行并去重，共 4 张');
  assert.equal(cards[0].front, '两期比重差');
  assert.equal(cards[0].tag, '资料分析');
  assert.equal(cards[1].front, '只有才');
  assert.equal(cards[2].front, 'Market');
  assert.equal(cards[3].tag, '公式');

  const md = exportMemoryCardsToMarkdown(cards, 1_765_000_000_000);
  assert.ok(md.includes('两期比重差 :: (A/B)×(a-b)/(1+a) :: 资料分析'));
  const roundTrip = parseBulkMemoryCards(md, '恢复', 1_765_000_000_100);
  assert.equal(roundTrip.length, 4);
  assert.deepEqual(
    roundTrip.map((c) => c.front),
    cards.map((c) => c.front)
  );
});

test('mergeAuxiliaryState: 合并 customMemoryCards 与 dailyReminder 且卡数上限 500', () => {
  const localCards = Array.from({ length: 300 }, (_, i) => ({
    id: `c_${i}`,
    front: `F${i}`,
    back: `B${i}`,
    tag: '本地',
    createdAt: 100 + i,
    updatedAt: 100 + i,
  }));
  const remoteCards = [
    ...Array.from({ length: 260 }, (_, i) => ({
      id: `r_${i}`,
      front: `RF${i}`,
      back: `RB${i}`,
      tag: '远端',
      createdAt: 200 + i,
      updatedAt: 200 + i,
    })),
    {
      id: 'c_0',
      front: 'F0更新',
      back: 'B0更新',
      tag: '同步更新',
      createdAt: 100,
      updatedAt: 9999,
    },
  ];
  const merged = mergeAuxiliaryState(
    { customMemoryCards: localCards, dailyReminder: { enabled: false, hour: 8, minute: 0 }, updatedAt: 500 },
    { customMemoryCards: remoteCards, dailyReminder: { enabled: true, hour: 21, minute: 30 }, updatedAt: 800 }
  );
  assert.ok(merged?.customMemoryCards);
  assert.equal(merged.customMemoryCards.length, 500);
  const updatedC0 = merged.customMemoryCards.find((c) => c.id === 'c_0');
  assert.equal(updatedC0?.front, 'F0更新');
  assert.deepEqual(merged.dailyReminder, { enabled: true, hour: 21, minute: 30 });
});

test('个人记忆卡与手写蓝字挖空打通 FSRS 抢救、智能电台第 5 台及考前手册 2.0', () => {
  const payload = createEmptyPayload();
  payload.customClozeNotes = [
    {
      id: 'cn_1',
      title: '市场机制',
      rawText: '要发挥**市场决定性作用**，同时更好发挥==政府作用==和【法治保障】。',
      createdAt: 1000,
      updatedAt: 1000,
    },
  ];
  payload.auxiliaryState = {
    customMemoryCards: [
      {
        id: 'mc_1',
        front: '平均数增长率',
        back: '(a - b)/(1 + b)',
        tag: '资料分析',
        createdAt: 1000,
        updatedAt: 1000,
      },
    ],
  };

  const fsrsCardQueue = computeUniversalRescueQueue(payload, 2000, { filterKind: 'custom_memory_card', limit: 10 });
  assert.equal(fsrsCardQueue.length, 1);
  assert.equal(fsrsCardQueue[0].id, 'custom_card:mc_1');

  const fsrsClozeQueue = computeUniversalRescueQueue(payload, 2000, { filterKind: 'custom_cloze', limit: 10 });
  assert.equal(fsrsClozeQueue.length, 1);
  assert.ok(fsrsClozeQueue[0].title.includes('【____】'));
  assert.ok(fsrsClozeQueue[0].answer.includes('市场决定性作用'));
  assert.ok(fsrsClozeQueue[0].answer.includes('政府作用'));

  const channels = buildSmartRadioChannels(payload, {});
  assert.equal(channels.length, 6);
  const personalCh = channels.find((c) => c.id === 'personal_notes');
  assert.ok(personalCh);
  assert.equal(personalCh.title, '我的私人笔记台');
  assert.ok(personalCh.items.some((x) => x.id === 'pm_mc_1'));
  const clozeRadio = personalCh.items.find((x) => x.id === 'pc_cn_1');
  assert.ok(clozeRadio);
  assert.ok(clozeRadio.back.includes('法治保障'));

  const cheat = buildPreExamCheatbookMarkdown(payload, { now: 2000 });
  assert.equal(cheat.stats.personalCardCount, 1);
  assert.ok(cheat.markdown.includes('四、私人记忆卡精华'));
  assert.ok(cheat.markdown.includes('平均数增长率'));
});

test('computeSubjectSpeedAccuracyMatrix: 准确划分速度×正确率四象限与推荐路由', () => {
  const now = 1_765_000_000_000;
  const matrix = computeSubjectSpeedAccuracyMatrix(
    [
      // 资料：5题对2题 (40% < 75%), 每题 45s (> 35s) -> slow_wrong
      { id: 'r1', timestamp: now - 1000, category: 'data_analysis', subType: 'da', subTypeLabel: '资料', totalCount: 5, correctCount: 2, durationMs: 225_000 },
      // 言语：10题对9题 (90% >= 75%), 每题 18s (<= 28s) -> fast_right
      { id: 'r2', timestamp: now - 1000, category: 'idioms', subType: 'ctx', subTypeLabel: '填空', totalCount: 10, correctCount: 9, durationMs: 180_000 },
    ],
    now
  );
  assert.equal(matrix.length, 2);
  assert.equal(matrix[0].subjectKey, 'data');
  assert.equal(matrix[0].quadrant, 'slow_wrong');
  assert.equal(matrix[0].routeHint, 'data_analysis');
  assert.equal(matrix[1].subjectKey, 'verbal');
  assert.equal(matrix[1].quadrant, 'fast_right');
});

test('v060ReflexMicro: 90 题条件反射微专练数据完整、4 项无空串且 batch-guard 拦截非法 count', () => {
  assert.equal(DATA_FORMULA_REFLEX_DRILLS.length, 32);
  assert.equal(VERBAL_ORDER_ANCHOR_DRILLS.length, 30);
  assert.equal(LOGIC_BREAKTHROUGH_DRILLS.length, 28);
  assert.equal(V060_REFLEX_DRILL_COUNTS.total, 90);

  const ids = new Set();
  for (const d of [...DATA_FORMULA_REFLEX_DRILLS, ...VERBAL_ORDER_ANCHOR_DRILLS, ...LOGIC_BREAKTHROUGH_DRILLS]) {
    assert.ok(!ids.has(d.id), `重复题目 id: ${d.id}`);
    ids.add(d.id);
    assert.equal(d.options.length, 4);
    assert.ok(new Set(d.options).size === 4, `${d.id} 选项有重复`);
    assert.ok(d.answerIndex >= 0 && d.answerIndex <= 3);
    assert.ok(d.oneLineVerdict.trim().length > 0);
    assert.ok(d.detailExplanation.trim().length > 0);
  }

  for (const builder of [buildDataFormulaReflexBatch, buildVerbalOrderAnchorBatch, buildLogicBreakthroughBatch]) {
    assert.equal(builder(0).length, 0);
    assert.equal(builder(5).length, 5);
    assert.throws(() => builder(-1));
    assert.throws(() => builder(2.5));
    assert.throws(() => builder(Number.NaN));
  }
});

test('静态集成守卫: Lab 实战打通 / NumberSeries 返回栈 / Android 原生 2.0 / 无未定义 CSS 变量', () => {
  const appTsx = fs.readFileSync(path.join(REPO_DIR, 'apps/web/src/App.tsx'), 'utf8');
  assert.ok(appTsx.includes('onAddMemoryCardsBulk={store.addCustomMemoryCardsBulk}'));
  assert.ok(appTsx.includes('customMemoryCards={store.payload.auxiliaryState?.customMemoryCards ?? []}'));

  const numSeries = fs.readFileSync(path.join(REPO_DIR, 'apps/web/src/pages/NumberSeriesPage.tsx'), 'utf8');
  assert.ok(numSeries.includes('registerBackHandler'));

  const nightStyles = fs.readFileSync(
    path.join(REPO_DIR, 'apps/web/android/app/src/main/res/values-night/styles.xml'),
    'utf8'
  );
  assert.ok(nightStyles.includes('#0B0B0D'));

  const receiver = fs.readFileSync(
    path.join(REPO_DIR, 'apps/web/android/app/src/main/java/com/xingce/assistant/DailyReminderReceiver.java'),
    'utf8'
  );
  assert.ok(receiver.includes('xiaoan_daily_reminder'));

  const manifest = fs.readFileSync(
    path.join(REPO_DIR, 'apps/web/android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  assert.ok(manifest.includes('.DailyReminderReceiver'));

  const mainAct = fs.readFileSync(
    path.join(REPO_DIR, 'apps/web/android/app/src/main/java/com/xingce/assistant/MainActivity.java'),
    'utf8'
  );
  assert.ok(mainAct.includes('public void setKeepScreenOn('));
  assert.ok(mainAct.includes('public void scheduleDailyReminder('));
  assert.ok(!mainAct.includes('()=>'), 'Java 代码中绝不可出现 JS 箭头语法 ()=>');
});
