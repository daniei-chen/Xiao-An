import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeWeeklyStudyReport,
  formatMistakesCsv,
  formatWeeklyReportMarkdown,
  scheduleFsrsCard,
} from '../dist/esm/index.js';

test('Wave 6 · 复盘周报统计与 Markdown 渲染准确无负值', () => {
  const now = new Date(2026, 11, 10, 14, 0).getTime();
  const payload = {
    records: [
      {
        id: 'r1',
        timestamp: now - 3600_000,
        category: 'data_analysis',
        subType: 'base_period',
        subTypeLabel: '基期',
        totalCount: 10,
        correctCount: 8,
        durationMs: 180_000,
        evaluationKind: 'objective',
      },
      {
        id: 'r2',
        timestamp: now - 86400_000 * 2,
        category: 'verbal',
        subType: 'context',
        subTypeLabel: '逻辑填空',
        totalCount: 10,
        correctCount: 5,
        durationMs: 210_000,
        evaluationKind: 'objective',
      },
    ],
    mistakes: [
      {
        id: 'm1',
        category: 'verbal',
        subType: 'context',
        subTypeLabel: '逻辑填空',
        prompt: '在“数字,治理”中，需"兼容"多方。',
        expectedAnswer: '兼容',
        userAnswer: '包容',
        explanation: '注意\n逗号和引号',
        timestamp: now - 86400_000,
        mastered: false,
        uncertain: true,
        formula: '',
      },
    ],
    focusSessions: [
      {
        id: 'f1',
        timestamp: now - 7200_000,
        presetId: 'pomodoro_25',
        label: '番茄25分钟',
        targetSeconds: 1500,
        actualSeconds: 1500,
        completed: true,
      },
    ],
  };

  const report = computeWeeklyStudyReport(payload, now);
  assert.equal(report.windowDays, 7);
  assert.equal(report.totalQuestions, 20);
  assert.equal(report.correctQuestions, 13);
  assert.equal(report.accuracyPct, 65);
  assert.equal(report.focusMinutes, 25);
  assert.equal(report.newMistakes, 1);
  assert.equal(report.uncertainMistakes, 1);
  assert.equal(report.activeDays, 2);
  assert.equal(report.weakTop3[0].subTypeLabel, '逻辑填空');

  const md = formatWeeklyReportMarkdown(report);
  assert.ok(md.includes('# 小岸公考学习周报'));
  assert.ok(md.includes('逻辑填空'));
  assert.ok(md.includes('25 分钟'));
});

test('Wave 6 · CSV 导出保留 UTF-8 BOM 并正确转义逗号与双引号 + 蒙对 FSRS Hard', () => {
  const csv = formatMistakesCsv([
    {
      id: 'm_csv',
      category: 'quant',
      subType: 'engineering',
      subTypeLabel: '工程问题',
      prompt: '甲,乙合做"项目"',
      expectedAnswer: '12天',
      userAnswer: '15天',
      explanation: '第一行\n第二行',
      timestamp: 1700000000000,
      mastered: false,
      formula: '',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'), 'CSV 必须带 UTF-8 BOM 头避免 Excel 乱码');
  assert.ok(csv.includes('"甲,乙合做""项目"""'), '逗号与引号必须 RFC4180 双引号转义');

  const card = scheduleFsrsCard(null, 2, 1_750_000_000_000, 'mistake:m_csv');
  assert.equal(card.reps, 1);
  assert.ok(card.stability < 3, '蒙对标记写入 FSRS Hard 后初始稳定度应收紧');
});
