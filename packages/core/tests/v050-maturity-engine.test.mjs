import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildPreExamCheatbookMarkdown,
  buildQuestionErrataPayload,
  createEmptyPayload,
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
  assert.ok(fullRes.markdown.includes('mk_01、mk_07'));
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
