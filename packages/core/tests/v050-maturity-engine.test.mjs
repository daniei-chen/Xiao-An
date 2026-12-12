import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildPreExamCheatbookMarkdown,
  buildQuestionErrataPayload,
  computeDailyGoalProgress,
  createEmptyPayload,
  findOverdueTodos,
  mergeAuxiliaryState,
  mergeSyncPayloadsWithStats,
  prioritizeUnseenDrills,
  sanitizeImportedPayload,
} from '../dist/esm/index.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');

test('prioritizeUnseenDrills: 优先抽取未刷题、满轮回绕、输入不可变且拦截非法 count', () => {
  const pool = [
    { id: 'q1', label: '1' },
    { id: 'q2', label: '2' },
    { id: 'q3', label: '3' },
    { id: 'q4', label: '4' },
  ];
  const snapshot = JSON.stringify(pool);

  const res1 = prioritizeUnseenDrills(pool, ['q1', 'q3'], 3);
  assert.deepEqual(
    res1.batch.map((x) => x.id),
    ['q2', 'q4', 'q1']
  );
  assert.equal(res1.unseenCount, 2);
  assert.equal(res1.seenInPool, 2);
  assert.equal(res1.totalPool, 4);
  assert.equal(JSON.stringify(pool), snapshot, '不得污染原题库数组');

  const resZero = prioritizeUnseenDrills(pool, undefined, 0);
  assert.equal(resZero.batch.length, 0);
  assert.equal(resZero.unseenCount, 4);

  assert.throws(() => prioritizeUnseenDrills(pool, [], -1), RangeError);
  assert.throws(() => prioritizeUnseenDrills(pool, [], 1.5), RangeError);
  assert.throws(() => prioritizeUnseenDrills(pool, [], Number.NaN), RangeError);
});

test('buildQuestionErrataPayload: 生成规范单题勘误载荷并限制总长', () => {
  const out = buildQuestionErrataPayload({
    questionId: 'ltm_12',
    moduleTitle: '翻译推理 3 秒换算',
    prompt: '只有坚持科学施策，才能实现高质量发展。' + '长'.repeat(200),
    reasonTag: '解析不清',
    userNote: '逆否命题符号写反了',
    appVersion: '0.5.0',
  });
  assert.equal(out.kind, 'errata');
  assert.ok(out.message.startsWith('[v0.5.0][翻译推理 3 秒换算][ltm_12] 解析不清'));
  assert.ok(out.message.includes('补充：逆否命题符号写反了'));
  assert.ok(out.message.length <= 600);
});

test('buildPreExamCheatbookMarkdown: 汇总未斩错题/自录词条/讲义薄弱并兜底空存档', () => {
  const empty = createEmptyPayload();
  const emptyRes = buildPreExamCheatbookMarkdown(empty, { examName: '2027安徽省考', now: 1_765_000_000_000 });
  assert.ok(emptyRes.markdown.includes('2027安徽省考'));
  assert.ok(emptyRes.markdown.includes('当前暂无未掌握错题'));
  assert.equal(emptyRes.stats.mistakeCount, 0);

  const populated = createEmptyPayload();
  populated.mistakes.push(
    {
      id: 'm1',
      timestamp: 1000,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '逻辑填空',
      prompt: '他站在台上 ____，赢得了满堂掌声。',
      userAnswer: '侃侃而谈',
      expectedAnswer: '夸夸其谈',
      formula: '色彩判别',
      explanation: '语境示例解析',
      mastered: false,
      causeTag: '感情色彩',
    },
    {
      id: 'm2_done',
      timestamp: 900,
      category: 'logic',
      subType: 'logic',
      subTypeLabel: '已斩题',
      prompt: '已掌握题干不应导出',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '',
      explanation: '',
      mastered: true,
    }
  );
  populated.customIdioms = [
    {
      id: 'c1',
      groupIndex: 999,
      groupTitle: '自录词条',
      subGroup: '自录',
      word: '有的放矢',
      explanation: '比喻说话做事有针对性',
    },
  ];
  populated.auxiliaryState = { lectureWeakIds: ['mk_01', 'mk_07'] };
  populated.fsrsStates = {
    'idiom:i1': { cardId: 'idiom:i1', stability: 2, difficulty: 5, reps: 1, lapses: 0, lastReviewAt: 100, dueAt: 500 },
  };

  const fullRes = buildPreExamCheatbookMarkdown(populated, { now: 1000 });
  assert.equal(fullRes.stats.mistakeCount, 1);
  assert.equal(fullRes.stats.customWordCount, 1);
  assert.equal(fullRes.stats.weakLectureCount, 2);
  assert.equal(fullRes.stats.dueFsrsCount, 1);
  assert.ok(fullRes.markdown.includes('有的放矢'));
  assert.ok(fullRes.markdown.includes('mk_01') && fullRes.markdown.includes('mk_07'));
  assert.equal(fullRes.markdown.includes('已掌握题干不应导出'), false);
});

test('auxiliaryState v0.5.0 字段: microSeenIds 去重限长、onboardingDone 合并与 dailyGoalQuestions 边界与 resetAt 水位', () => {
  const tooMany = Array.from({ length: 1350 }, (_, i) => `q_${i}`);
  const imported = sanitizeImportedPayload({
    version: 3,
    updatedAt: 5000,
    auxiliaryState: {
      microSeenIds: tooMany,
      onboardingDone: true,
      drillPrefs: { dailyGoalQuestions: 999, fastFlow: true },
      updatedAt: 5000,
    },
  });
  assert.ok(imported);
  assert.equal(imported.auxiliaryState?.microSeenIds?.length, 1200);
  assert.equal(imported.auxiliaryState?.onboardingDone, true);
  assert.equal(imported.auxiliaryState?.drillPrefs?.dailyGoalQuestions, 100);

  const merged = mergeAuxiliaryState(
    { microSeenIds: ['a', 'b'], updatedAt: 1000 },
    { microSeenIds: ['b', 'c'], onboardingDone: true, updatedAt: 2000 }
  );
  assert.deepEqual(merged?.microSeenIds, ['a', 'b', 'c']);
  assert.equal(merged?.onboardingDone, true);

  const pastWatermark = Date.now() - 10_000;
  const local = createEmptyPayload();
  local.resetAt = pastWatermark;
  local.updatedAt = pastWatermark;
  const remoteOld = createEmptyPayload();
  remoteOld.updatedAt = pastWatermark - 5000;
  remoteOld.auxiliaryState = { microSeenIds: ['stale_id'], onboardingDone: true, updatedAt: pastWatermark - 5000 };
  const mergedWithReset = mergeSyncPayloadsWithStats(local, remoteOld).payload;
  assert.equal(mergedWithReset.auxiliaryState?.microSeenIds, undefined);
  assert.equal(mergedWithReset.auxiliaryState?.onboardingDone, undefined);
});

test('分片离线搜索索引完整性与建筑守卫：6 分片之和精确对齐总索引且无单大块引入', () => {
  const dataDir = path.join(REPO_DIR, 'apps', 'web', 'src', 'data');
  const fullPayload = JSON.parse(fs.readFileSync(path.join(dataDir, 'searchIndex.generated.json'), 'utf8'));
  const scopes = ['verbal', 'judgment', 'common_sense', 'theory', 'shenlun', 'formula'];
  let shardSum = 0;
  for (const sc of scopes) {
    const p = path.join(dataDir, `searchIndex.${sc}.generated.json`);
    assert.ok(fs.existsSync(p), `缺少分片索引 ${p}`);
    const shard = JSON.parse(fs.readFileSync(p, 'utf8'));
    assert.equal(shard.scope, sc);
    assert.equal(shard.total, shard.entries.length);
    assert.ok(shard.entries.every((e) => e.s === sc), `${sc} 分片内出现跨科条目`);
    shardSum += shard.total;
  }
  assert.equal(shardSum, fullPayload.total, '6 个分片条目总数之和必须等于总索引条数');

  const globalSearchSrc = fs.readFileSync(
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'GlobalSearchModal.tsx'),
    'utf8'
  );
  assert.equal(
    globalSearchSrc.includes('searchIndex.generated.json'),
    false,
    'GlobalSearchModal.tsx 必须使用按科分片索引，禁止再直接 import 全量 searchIndex.generated.json'
  );

  const mainTsx = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'main.tsx'), 'utf8');
  assert.ok(mainTsx.includes('AppErrorBoundary'), 'main.tsx 必须挂载顶层 AppErrorBoundary');
  const swJs = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'public', 'sw.js'), 'utf8');
  assert.ok(swJs.includes('SKIP_WAITING'), 'sw.js 必须支持 SKIP_WAITING 消息激活新版缓存');

  const hookSrc = fs.readFileSync(
    path.join(REPO_DIR, 'apps', 'web', 'src', 'hooks', 'useUnifiedDrillFeedback.ts'),
    'utf8'
  );
  assert.ok(hookSrc.includes('EDGE_SAFE_PX') && hookSrc.includes('swipeAxisRef'), '手势 hook 必须带边缘安全区与轴向锁');

  const flashSrc = fs.readFileSync(
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'QuickFlashcardStream.tsx'),
    'utf8'
  );
  assert.ok(flashSrc.includes('EDGE_SAFE_PX') && flashSrc.includes('axisRef'), '闪卡手势必须带边缘安全区与轴向锁');

  const ttsHelperPath = path.join(
    REPO_DIR,
    'apps',
    'web',
    'android',
    'app',
    'src',
    'main',
    'java',
    'com',
    'xingce',
    'assistant',
    'NativeTtsHelper.java'
  );
  assert.ok(fs.existsSync(ttsHelperPath), '必须存在独立模块化的 NativeTtsHelper.java');
  const ttsHelperSrc = fs.readFileSync(ttsHelperPath, 'utf8');
  assert.ok(ttsHelperSrc.includes('isLanguageAvailable') && ttsHelperSrc.includes('onUnavailable'), 'NativeTtsHelper 必须探测中文语音包并在缺失时触发降级');
});

test('computeDailyGoalProgress: 同日汇总、跨日隔离、上下界夹紧与达标边界', () => {
  const now = new Date(2026, 11, 11, 20, 30, 0).getTime();
  const yesterday = new Date(2026, 11, 10, 22, 0, 0).getTime();
  const sameMorning = new Date(2026, 11, 11, 8, 15, 0).getTime();

  const records = [
    {
      id: 'r1',
      timestamp: sameMorning,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '逻辑填空',
      totalCount: 12,
      correctCount: 10,
      durationMs: 60000,
    },
    {
      id: 'r2',
      timestamp: now - 1000,
      category: 'basic_calc',
      subType: 'two_add_sub',
      subTypeLabel: '加减速算',
      totalCount: 8,
      correctCount: 7,
      durationMs: 30000,
    },
    {
      id: 'r_yesterday',
      timestamp: yesterday,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '昨日记录',
      totalCount: 50,
      correctCount: 50,
      durationMs: 90000,
    },
  ];

  const reached = computeDailyGoalProgress(records, 20, now);
  assert.equal(reached.todayDone, 20);
  assert.equal(reached.goal, 20);
  assert.equal(reached.pct, 100);
  assert.equal(reached.remaining, 0);
  assert.equal(reached.achieved, true);

  const clampedHigh = computeDailyGoalProgress(records, 999, now);
  assert.equal(clampedHigh.goal, 100);
  assert.equal(clampedHigh.remaining, 80);
  assert.equal(clampedHigh.achieved, false);

  const clampedLow = computeDailyGoalProgress([], 1, now);
  assert.equal(clampedLow.goal, 5);
});

test('Cheatbook 2.0: 错因频次聚合、薄弱高频词与真实讲义标题映射', () => {
  const payload = createEmptyPayload();
  payload.mistakes.push({
    id: 'm1',
    timestamp: 2000,
    category: 'data_analysis',
    subType: 'growth',
    subTypeLabel: '增长率',
    prompt: '基期增长率计算',
    userAnswer: '12%',
    expectedAnswer: '15%',
    formula: '基期现期公式',
    explanation: '区分基期与现期',
    mastered: false,
    causeTag: '看错时间/单位',
  });
  payload.idiomProgress = {
    id_weak: {
      idiomId: 'id_weak',
      level: 1,
      nextReviewAt: 0,
      seenCount: 3,
      correctCount: 1,
      wrongCount: 2,
      streak: 0,
      lastSeenAt: 1000,
    },
    id_slashed: {
      idiomId: 'id_slashed',
      level: 5,
      nextReviewAt: 0,
      seenCount: 5,
      correctCount: 5,
      wrongCount: 0,
      streak: 5,
      lastSeenAt: 1000,
      slashed: true,
    },
  };
  payload.auxiliaryState = { lectureWeakIds: ['mk_01'] };

  const res = buildPreExamCheatbookMarkdown(payload, {
    now: 1_765_000_000_000,
    lectureTitleMap: { mk_01: '第一篇 · 主旨中心句定位' },
    idiomWordMap: {
      id_weak: { word: '不以为然', explanation: '不认为是对的，表示不同意' },
      id_slashed: { word: '已斩词汇', explanation: '不应进入薄弱清单' },
    },
  });
  assert.ok(res.markdown.includes('## 错因频次 Top 诊断'));
  assert.ok(res.markdown.includes('看错时间/单位**：1 题'));
  assert.ok(res.markdown.includes('不以为然'));
  assert.equal(res.markdown.includes('已斩词汇'), false);
  assert.ok(res.markdown.includes('第一篇 · 主旨中心句定位'));
  assert.equal(res.stats.weakIdiomCount, 1);
});

test('v0.5.0+ 全量成熟守卫: 渐进搜索重试、闪卡撤回朗读、电台慢速重听、打印隔离与全刷题器纠错覆盖', () => {
  const searchSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'GlobalSearchModal.tsx'), 'utf8');
  assert.ok(searchSrc.includes('shardPromises.delete') && searchSrc.includes('loadedShardCount') && searchSrc.includes('重试加载'));

  const flashSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'QuickFlashcardStream.tsx'), 'utf8');
  assert.ok(flashSrc.includes('undoLast') && flashSrc.includes('speakChinese') && flashSrc.includes('撤回'));

  const audioSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'AudioStudyPlayer.tsx'), 'utf8');
  assert.ok(audioSrc.includes('0.85') && audioSrc.includes('replayCurrent') && audioSrc.includes('重听本条'));

  const shenlunSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'pages', 'ShenlunPage.tsx'), 'utf8');
  assert.ok(shenlunSrc.includes('onMistake={onMistake}') && shenlunSrc.includes('onRateFsrs='));

  const mainSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'main.tsx'), 'utf8');
  assert.ok(mainSrc.includes("import './styles/print.css'"));
  const themeCss = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'styles', 'theme.css'), 'utf8')
    + '\n'
    + fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'styles', 'print.css'), 'utf8');
  assert.ok(themeCss.includes('body.printing-cheatbook') && themeCss.includes('.cheatbook-print-overlay'));

  const errataHosts = [
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'MicroDrillRunner.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'IdiomContextRunner.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'ReadingFragmentRunner.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'pages', 'verbal', 'VerbalChoiceRunner.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'PoliticalComboRunner.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'DataAnalysisSetRunner.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'pages', 'JudgmentPage.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'pages', 'CommonSensePage.tsx'),
    path.join(REPO_DIR, 'apps', 'web', 'src', 'pages', 'QuantTemplatesPage.tsx'),
  ];
  for (const host of errataHosts) {
    const src = fs.readFileSync(host, 'utf8');
    assert.ok(src.includes('<QuestionErrataModal'), `${path.basename(host)} 缺少 QuestionErrataModal 挂载`);
  }
});

test('findOverdueTodos: 仅捕获过去 lookbackDays 天内未完成且未删除的逾期计划', () => {
  const todos = [
    { id: 't_yest', title: '昨日计划', subject: 'custom', mins: 20, period: 'none', startTime: '', date: '2026-12-10', done: false, updatedAt: 1 },
    { id: 't_5d', title: '五天前计划', subject: 'custom', mins: 0, period: 'none', startTime: '', date: '2026-12-06', done: false, updatedAt: 2 },
    { id: 't_old', title: '十天前超出窗口', subject: 'custom', mins: 0, period: 'none', startTime: '', date: '2026-12-01', done: false, updatedAt: 3 },
    { id: 't_done', title: '昨日已完成', subject: 'custom', mins: 0, period: 'none', startTime: '', date: '2026-12-10', done: true, updatedAt: 4 },
    { id: 't_del', title: '昨日已删除', subject: 'custom', mins: 0, period: 'none', startTime: '', date: '2026-12-10', done: false, deleted: true, updatedAt: 5 },
    { id: 't_today', title: '今日计划', subject: 'custom', mins: 0, period: 'none', startTime: '', date: '2026-12-11', done: false, updatedAt: 6 },
    { id: 't_future', title: '明日计划', subject: 'custom', mins: 0, period: 'none', startTime: '', date: '2026-12-12', done: false, updatedAt: 7 },
  ];
  const snap = JSON.stringify(todos);
  const res = findOverdueTodos(todos, '2026-12-11', 7);
  assert.deepEqual(res.map((x) => x.id), ['t_yest', 't_5d']);
  assert.equal(JSON.stringify(todos), snap, '不得污染输入列表');
  assert.deepEqual(findOverdueTodos(todos, 'invalid', 7), []);
});

test('Round 2 全量守卫: CSS 变量完整、工坊返回栈、微专练错因、讲义快捷与多刷题器快捷键', () => {
  const themeCss = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'styles', 'theme.css'), 'utf8');
  assert.equal(themeCss.includes('--surface-card'), false, 'theme.css 禁止引用未定义的 --surface-card');
  const appTsx = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'App.tsx'), 'utf8');
  assert.equal(appTsx.includes('--shadow-floating'), false, 'App.tsx 禁止引用未定义的 --shadow-floating');

  const workshopSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'ShenlunGridWorkshop.tsx'), 'utf8');
  assert.ok(workshopSrc.includes('registerBackHandler') && workshopSrc.includes('savedDrafts'));

  const microSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'MicroDrillRunner.tsx'), 'utf8');
  assert.ok(microSrc.includes('getMistakeCauseTags'));

  const lectureSrc = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'MarkLectureReader.tsx'), 'utf8');
  assert.ok(lectureSrc.includes('下个未翻') && lectureSrc.includes('speakChinese') && lectureSrc.includes('storedBookmarkIds'));

  for (const rel of [
    ['pages', 'verbal', 'VerbalChoiceRunner.tsx'],
    ['components', 'PoliticalComboRunner.tsx'],
    ['components', 'DataAnalysisSetRunner.tsx'],
  ]) {
    const s = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'src', ...rel), 'utf8');
    assert.ok(s.includes("'keydown'") || s.includes('"keydown"'), `${rel.join('/')} 缺少 keydown 快捷键绑定`);
  }
});
