import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildUniversalTransferPlan,
  computeScorePrediction,
  createEmptyPayload,
  generateBasicQuestion,
  generateDataAnalysisQuestion,
  generateDataTrapBatch,
  generateGraphicReasoningBatch,
  generateNumberSeriesQuestion,
  generateQuantTemplateBatch,
  gradeAnswer,
  mergeSyncPayloadsWithStats,
} from '../dist/esm/index.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');

function assertValidChoice(q, label) {
  assert.ok(q && typeof q.id === 'string' && q.id.length > 0, `${label}: 缺少有效题号`);
  assert.ok(typeof q.prompt === 'string' && q.prompt.trim().length > 0, `${label}: 题干为空`);
  assert.ok(!/NaN|Infinity|undefined|null/.test(q.prompt), `${label}: 题干含异常字面量 -> ${q.prompt}`);
  assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${label}: 选项过少`);
  const labels = q.options.map((o) => o.label);
  assert.equal(new Set(labels).size, labels.length, `${label}: 选项存在重复 -> ${labels.join(' | ')}`);
  for (const opt of q.options) {
    assert.ok(!/^(NaN|Infinity|-Infinity|undefined)$/.test(String(opt.label).trim()), `${label}: 非法选项`);
  }
  const hit = q.options.find((o) => gradeAnswer(q, o.id).correct);
  assert.ok(hit, `${label}: 无任何选项可被 gradeAnswer 判对`);
}

test('v0.1.0 包6.3：10,000 次随机生成器 Fuzz 零 NaN / 零重项 / 全可判分', () => {
  let count = 0;

  // 1. 速算引擎 2,000 次
  for (let i = 0; i < 2000; i++) {
    const q = generateBasicQuestion('random', i % 2 === 0 ? 'medium' : 'hard');
    assert.ok(q.prompt.length > 0 && !/NaN|Infinity/.test(q.prompt));
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    count += 1;
  }

  // 2. 资料分析公式 2,000 次
  for (let i = 0; i < 2000; i++) {
    const q = generateDataAnalysisQuestion('random', i % 2 === 0 ? 'medium' : 'hard', i % 2 === 0 ? 'formula' : 'context');
    if (q.inputMode === 'choice' && q.options?.length) {
      assertValidChoice(q, `DA#${i}`);
    } else {
      assert.ok(q.prompt.length > 0 && !/NaN|Infinity/.test(q.prompt), `DA#${i}`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true, `DA#${i}`);
    }
    count += 1;
  }

  // 3. 数字推理 2,000 次
  const seriesTypes = ['diff', 'multistep', 'fraction', 'power', 'product', 'alternate', 'mechanical'];
  for (let i = 0; i < 2000; i++) {
    const q = generateNumberSeriesQuestion(seriesTypes[i % seriesTypes.length]);
    if (q.inputMode === 'choice' && q.options?.length) {
      assertValidChoice(q, `NS#${i}`);
    } else {
      assert.ok(q.prompt.length > 0 && !/NaN|Infinity/.test(q.prompt), `NS#${i}`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true, `NS#${i}`);
    }
    count += 1;
  }

  // 4. 图形推理 16 规律 SVG 共 1,600 次
  for (const item of generateGraphicReasoningBatch(1600, 'all')) {
    assert.ok(item.id && item.prompt);
    assert.ok(
      item.layout === 'two_groups'
        ? (item.groupA?.length ?? 0) === 3 && (item.groupB?.length ?? 0) === 2
        : item.panels.length >= 3,
      `${item.id}: 题干图形数量不足`
    );
    assert.equal(item.options.length, 4);
    assert.equal(new Set(item.options.map((o) => JSON.stringify(o))).size, 4);
    assert.ok(item.answerIndex >= 0 && item.answerIndex < 4);
    count += 1;
  }

  // 5. 数量关系 16 大母题共 1,600 次
  for (const q of generateQuantTemplateBatch('all', 1600)) {
    assertValidChoice(q, `Quant#${count}`);
    assert.equal(q.hints?.length, 3);
    count += 1;
  }

  // 6. 资料 10 秒找数陷阱共 800 次
  for (const q of generateDataTrapBatch('all', 800)) {
    assertValidChoice(q, `Trap#${count}`);
    count += 1;
  }

  assert.equal(count, 10000);
});

test('v0.1.0 包6.3：5,000 条错题 + 5,000 条记录高负载压测与容量拦截', () => {
  const now = Date.now();
  const baseA = createEmptyPayload();
  const baseB = createEmptyPayload();

  for (let i = 0; i < 5000; i++) {
    const ts = now - i * 60_000;
    baseA.records.push({
      id: `rec_${i}`,
      timestamp: ts,
      category: i % 2 === 0 ? 'idiom' : 'quant_tpl',
      subType: i % 2 === 0 ? 'context' : 'travel',
      subTypeLabel: i % 2 === 0 ? '逻辑填空' : '行程问题',
      totalCount: 10,
      correctCount: 5 + (i % 6),
      durationMs: 240_000,
    });
    baseA.mistakes.push({
      id: `mis_${i}`,
      timestamp: ts,
      category: i % 3 === 0 ? 'data_analysis' : 'idiom',
      subType: i % 3 === 0 ? 'base_period' : 'context',
      subTypeLabel: i % 3 === 0 ? '资料分析' : '逻辑填空',
      prompt: `压测错题 ${i}`,
      userAnswer: 'A',
      expectedValue: 'B',
      explanation: '压测解析文本',
      mastered: i % 4 === 0,
      nextReviewAt: now - 3_600_000,
    });
  }

  const startedAt = performance.now();
  const { payload: merged, dropped } = mergeSyncPayloadsWithStats(baseA, baseB);
  const transferPlan = buildUniversalTransferPlan(merged.mistakes, now);
  const pred = computeScorePrediction(merged.records, merged.mistakes, []);
  const elapsedMs = performance.now() - startedAt;

  assert.ok(dropped.mistakes >= 2500, '超过 2500 条错题上限时必须统计 dropped.mistakes');
  assert.ok(merged.mistakes.length <= 2500);
  assert.ok(Array.isArray(transferPlan.queue) && transferPlan.statusByMistake instanceof Map);
  assert.equal(pred.axes.length, 6);
  assert.ok(elapsedMs < 3500, `5000 条高压合并与调度耗时过高: ${elapsedMs.toFixed(1)}ms`);
});

test('v0.1.0 包5.1/5.2/5.3：Android 原生组件清单与硬约束完整性', () => {
  const androidMain = path.join(REPO_DIR, 'apps', 'web', 'android', 'app', 'src', 'main');
  const javaDir = path.join(androidMain, 'java', 'com', 'xingce', 'assistant');
  const manifest = fs.readFileSync(path.join(androidMain, 'AndroidManifest.xml'), 'utf8');
  const capConfig = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'capacitor.config.ts'), 'utf8');

  assert.match(capConfig, /androidScheme:\s*'http'/, '严禁修改 androidScheme: http');
  for (const file of [
    'MainActivity.java',
    'LearningStorageDbHelper.java',
    'FocusTimerService.java',
    'XiaoAnCompactWidgetProvider.java',
    'XiaoAnRescueWidgetProvider.java',
  ]) {
    assert.ok(fs.existsSync(path.join(javaDir, file)), `缺少原生类 ${file}`);
  }

  assert.match(manifest, /android\.permission\.FOREGROUND_SERVICE_SPECIAL_USE/);
  assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);
  assert.match(manifest, /\.FocusTimerService/);
  assert.match(manifest, /\.XiaoAnCompactWidgetProvider/);
  assert.match(manifest, /\.XiaoAnRescueWidgetProvider/);
  assert.match(manifest, /android\.intent\.action\.SEND/);
});
