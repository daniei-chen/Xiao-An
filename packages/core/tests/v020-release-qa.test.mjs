import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildEstimationStrategies,
  computeForgettingForecast,
  computeMistakeQuadrants,
  computeWeeklyStudyReport,
  formatMistakesCsv,
  formatWeeklyReportMarkdown,
  generateBasicQuestion,
  generateDataAnalysisQuestion,
  generateDataTrapBatch,
  generateGraphicReasoningBatch,
  generateLogicProBatch,
  generateNumberSeriesQuestion,
  generateQuantTemplateBatch,
  generateSpatialBatch,
  gradeAnswer,
  spatialQuestionToPracticeQuestion,
} from '../dist/esm/index.js';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');

function assertValidChoice(q, label) {
  assert.ok(q && typeof q.id === 'string' && q.id.length > 0, `${label}: 缺少有效题号`);
  assert.ok(typeof q.prompt === 'string' && q.prompt.trim().length > 0, `${label}: 题干为空`);
  assert.ok(!/NaN|Infinity|undefined|null/.test(q.prompt), `${label}: 题干含异常字面量 -> ${q.prompt}`);
  assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${label}: 选项过少`);
  const labels = q.options.map((o) => String(o.label));
  assert.equal(new Set(labels).size, labels.length, `${label}: 选项存在重复 -> ${labels.join(' | ')}`);
  for (const opt of q.options) {
    assert.ok(!/^(NaN|Infinity|-Infinity|undefined)$/.test(String(opt.label).trim()), `${label}: 非法选项`);
  }
  const hit = q.options.find((o) => gradeAnswer(q, o.id).correct);
  assert.ok(hit, `${label}: 无任何选项可被 gradeAnswer 判对`);
}

test('v0.2.0 Wave 8：20,000 次全引擎随机生成器 Fuzz（含 3D 空间/24图推/6类逻辑/24数资模板）', () => {
  let count = 0;

  // 1. 基础速算 4,000 次
  for (let i = 0; i < 4000; i++) {
    const q = generateBasicQuestion('random', i % 2 === 0 ? 'medium' : 'hard');
    assert.ok(q.prompt.length > 0 && !/NaN|Infinity/.test(q.prompt), `Basic#${i}`);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true, `Basic#${i}`);
    count += 1;
  }

  // 2. 资料分析公式与速算 3,000 次 + 估算法教练验证
  for (let i = 0; i < 3000; i++) {
    const q = generateDataAnalysisQuestion('random', i % 2 === 0 ? 'medium' : 'hard', i % 2 === 0 ? 'formula' : 'context');
    if (q.inputMode === 'choice' && q.options?.length) {
      assertValidChoice(q, `DA#${i}`);
    } else {
      assert.ok(q.prompt.length > 0 && !/NaN|Infinity/.test(q.prompt), `DA#${i}`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true, `DA#${i}`);
    }
    if (i % 100 === 0) {
      const report = buildEstimationStrategies(q.subType || 'growth_amount', q.prompt, q.formula || '');
      assert.equal(report.strategies.length, 4, `EstimationCoach#${i} 应包含 4 种估算策略`);
    }
    count += 1;
  }

  // 3. 数字推理 3,000 次
  const seriesTypes = ['diff', 'multistep', 'fraction', 'power', 'product', 'alternate', 'mechanical'];
  for (let i = 0; i < 3000; i++) {
    const q = generateNumberSeriesQuestion(seriesTypes[i % seriesTypes.length]);
    if (q.inputMode === 'choice' && q.options?.length) {
      assertValidChoice(q, `NS#${i}`);
    } else {
      assert.ok(q.prompt.length > 0 && !/NaN|Infinity/.test(q.prompt), `NS#${i}`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true, `NS#${i}`);
    }
    count += 1;
  }

  // 4. 图形推理 24 规律 SVG 共 2,400 次
  for (const item of generateGraphicReasoningBatch(2400, 'all')) {
    assert.ok(item.id && item.prompt && item.explanation);
    assert.equal(item.options.length, 4);
    assert.equal(new Set(item.options.map((o) => JSON.stringify(o))).size, 4);
    assert.ok(item.answerIndex >= 0 && item.answerIndex < 4);
    count += 1;
  }

  // 5. 数量关系 24 模板共 2,400 次
  for (const q of generateQuantTemplateBatch('all', 2400)) {
    assertValidChoice(q, `Quant#${count}`);
    assert.equal(q.hints?.length, 3);
    count += 1;
  }

  // 6. 逻辑推理 Pro 6 类引擎共 2,400 次
  for (const q of generateLogicProBatch('all', 2400)) {
    assertValidChoice(q, `LogicPro#${count}`);
    assert.ok(typeof q.explanation === 'string' && q.explanation.length > 0);
    count += 1;
  }

  // 7. 3D 空间折叠 + 三视图引擎共 1,400 次
  for (const sq of generateSpatialBatch('all', 1400)) {
    const pq = spatialQuestionToPracticeQuestion(sq);
    assertValidChoice(pq, `Spatial#${count}`);
    assert.ok(typeof pq.explanation === 'string' && pq.explanation.length > 0);
    count += 1;
  }

  // 8. 资料 10 秒找数陷阱共 1,400 次
  for (const q of generateDataTrapBatch('all', 1400)) {
    assertValidChoice(q, `Trap#${count}`);
    count += 1;
  }

  assert.equal(count, 20000);
});

test('v0.2.0 Wave 8：10,000 条错题与学习记录高压计算（周报 / CSV BOM / 14天遗忘预测 / 四象限）', () => {
  const now = Date.now();
  const records = [];
  const mistakes = [];
  const focusSessions = [];
  const fsrsStates = {};

  for (let i = 0; i < 10000; i++) {
    const ts = now - (i % 7) * 86_400_000 - (i % 1000);
    records.push({
      id: `v020_rec_${i}`,
      timestamp: ts,
      category: i % 3 === 0 ? 'idiom' : i % 3 === 1 ? 'quant_tpl' : 'judgment',
      subType: i % 3 === 0 ? 'context' : i % 3 === 1 ? 'quant_v020' : 'logic_pro',
      subTypeLabel: i % 3 === 0 ? '逻辑填空' : i % 3 === 1 ? '数量关系' : '判断推理',
      totalCount: 10,
      correctCount: 5 + (i % 6),
      durationMs: 180_000,
    });
    const mId = `v020_mis_${i}`;
    mistakes.push({
      id: mId,
      timestamp: ts,
      category: i % 2 === 0 ? 'idiom' : 'data_analysis',
      subType: i % 2 === 0 ? 'context' : 'base_period',
      subTypeLabel: i % 2 === 0 ? '逻辑填空' : '资料分析',
      prompt: `高压错题,"样本" #${i}`,
      userAnswer: 'A',
      expectedValue: 'B',
      explanation: `解析 #${i}`,
      mastered: i % 5 === 0,
      uncertain: i % 4 === 0,
      reviewCount: i % 4,
      nextReviewAt: now - 3600_000,
    });
    fsrsStates[`mistake:${mId}`] = {
      cardId: `mistake:${mId}`,
      stability: 1.5 + (i % 5),
      difficulty: 5,
      elapsedDays: 2,
      scheduledDays: 3,
      reps: 1 + (i % 3),
      lapses: i % 3,
      lastReviewAt: ts,
      dueAt: now + ((i % 14) - 2) * 86_400_000,
    };
    if (i < 500) {
      focusSessions.push({
        id: `foc_${i}`,
        timestamp: ts,
        plannedSeconds: 1500,
        actualSeconds: 1500,
        mode: 'pomodoro',
      });
    }
  }

  const startedAt = performance.now();
  const report = computeWeeklyStudyReport({ records, mistakes, focusSessions }, now);
  const md = formatWeeklyReportMarkdown(report);
  const csv = formatMistakesCsv(mistakes);
  const forecast = computeForgettingForecast({ mistakes, fsrsStates }, now, 14, { desiredRetention: 0.9 });
  const quadrants = computeMistakeQuadrants(mistakes, fsrsStates, now);
  const elapsedMs = performance.now() - startedAt;

  assert.equal(report.totalQuestions, 100000);
  assert.equal(report.dailyBuckets.length, 7);
  assert.ok(md.includes('小岸') && report.weakTop3.length > 0 && report.activeDays > 0);
  assert.ok(csv.startsWith('\uFEFF'), 'CSV 导出必须以 UTF-8 BOM 开头');
  assert.equal(forecast.dailyForecast.length, 14);
  assert.equal(quadrants.length, 4);
  assert.ok(elapsedMs < 4000, `10,000 条记录周报/CSV/预测总耗时过高: ${elapsedMs.toFixed(1)}ms`);
});

test('v0.2.0 Wave 8：Android 原生快捷入口、WAL Checkpoint 与硬约束守卫', () => {
  const androidMain = path.join(REPO_DIR, 'apps', 'web', 'android', 'app', 'src', 'main');
  const javaDir = path.join(androidMain, 'java', 'com', 'xingce', 'assistant');
  const manifest = fs.readFileSync(path.join(androidMain, 'AndroidManifest.xml'), 'utf8');
  const shortcutsPath = path.join(androidMain, 'res', 'xml', 'shortcuts.xml');
  const capConfig = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'capacitor.config.ts'), 'utf8');
  const mainAct = fs.readFileSync(path.join(javaDir, 'MainActivity.java'), 'utf8');
  const dbHelper = fs.readFileSync(path.join(javaDir, 'LearningStorageDbHelper.java'), 'utf8');
  const focusSvc = fs.readFileSync(path.join(javaDir, 'FocusTimerService.java'), 'utf8');

  assert.match(capConfig, /androidScheme:\s*'http'/, '严禁修改 androidScheme: http');
  assert.match(manifest, /android\.app\.shortcuts/, 'AndroidManifest 必须声明 android.app.shortcuts');
  assert.ok(fs.existsSync(shortcutsPath), '必须存在 res/xml/shortcuts.xml');
  const shortcuts = fs.readFileSync(shortcutsPath, 'utf8');
  for (const id of ['sc_radar', 'sc_verbal', 'sc_focus', 'sc_mistakes']) {
    assert.ok(shortcuts.includes(id), `shortcuts.xml 缺少快捷方式 ${id}`);
  }
  assert.match(mainAct, /consumeLaunchRoute/, 'MainActivity 必须暴露 consumeLaunchRoute');
  assert.match(mainAct, /getNativeStorageStats/, 'MainActivity 必须暴露 getNativeStorageStats');
  assert.match(mainAct, /checkpointWal/, 'MainActivity onPause/onStop 必须调用 checkpointWal');
  assert.match(dbHelper, /PRAGMA wal_checkpoint/, 'LearningStorageDbHelper 必须实现 wal_checkpoint');
  assert.match(focusSvc, /停止计时/, 'FocusTimerService 必须包含停止计时通知操作按钮');
});
