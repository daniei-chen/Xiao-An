import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MICRO_MOCK_SECTIONS,
  PRE_EXAM_FIRST_AID_SECTIONS,
  computeDualSubjectTrends,
  generateMicroMockPaper,
  gradeAnswer,
  scoreMicroMockPaper,
} from '../dist/esm/index.js';

const FORBIDDEN_OPTION_LETTERS = /(?:[A-D]项|选[A-D]|^[A-D]\.)/m;

test('微模考组卷与判分：25 题覆盖五大板块，支持全对/零分/薄弱诊断', () => {
  assert.equal(MICRO_MOCK_SECTIONS.length, 5);
  assert.equal(
    MICRO_MOCK_SECTIONS.reduce((s, sec) => s + sec.count, 0),
    25,
  );

  const paper = generateMicroMockPaper();
  assert.equal(paper.items.length, 25);
  assert.equal(paper.targetSeconds, 1500);

  const allCorrect = {};
  for (const item of paper.items) {
    assert.ok(item.question.options && item.question.options.length >= 2);
    assert.equal(
      gradeAnswer(item.question, String(item.question.expectedValue)).correct,
      true,
    );
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(item.question.explanation));
    allCorrect[item.index] = String(item.question.expectedValue);
  }

  const fullReport = scoreMicroMockPaper(paper, allCorrect, 900);
  assert.equal(fullReport.correctCount, 25);
  assert.equal(fullReport.accuracyPct, 100);
  assert.equal(fullReport.wrongItems.length, 0);

  const emptyReport = scoreMicroMockPaper(paper, {}, 300);
  assert.equal(emptyReport.correctCount, 0);
  assert.equal(emptyReport.accuracyPct, 0);
  assert.equal(emptyReport.wrongItems.length, 25);

  // Answer only verbal correctly, leave rest blank -> verbal is strongestSection (100%)
  const verbalOnly = {};
  for (const item of paper.items) {
    if (item.sectionId === 'verbal') {
      verbalOnly[item.index] = String(item.question.expectedValue);
    }
  }
  const partialReport = scoreMicroMockPaper(paper, verbalOnly, 600);
  assert.equal(partialReport.correctCount, 5);
  assert.equal(partialReport.strongestSection.sectionId, 'verbal');
  assert.equal(partialReport.weakestSection.accuracyPct, 0);
});

test('考前 5 分钟急救包与行测+申论双科曲线汇总', () => {
  assert.equal(PRE_EXAM_FIRST_AID_SECTIONS.length, 4);
  for (const sec of PRE_EXAM_FIRST_AID_SECTIONS) {
    assert.ok(sec.bullets.length >= 4);
  }

  const now = new Date('2026-12-06T12:00:00Z').getTime();
  const records = [
    {
      id: 'r1',
      timestamp: now - 86400_000,
      category: 'judgment',
      subType: 'logic',
      subTypeLabel: '逻辑判断',
      totalCount: 10,
      correctCount: 8,
      durationMs: 120000,
    },
    {
      id: 'r2',
      timestamp: now,
      category: 'shenlun',
      subType: 'shenlun_workshop',
      subTypeLabel: '申论工坊·归纳概括',
      totalCount: 15,
      correctCount: 12,
      durationMs: 300000,
      evaluationKind: 'self_rated',
    },
  ];
  const trends = computeDualSubjectTrends(records, 7, now);
  assert.equal(trends.xingceQuestions, 10);
  assert.equal(trends.xingceAccuracy, 80);
  assert.equal(trends.shenlunSessions, 1);
  assert.equal(trends.shenlunAvgPct, 80);
  assert.equal(trends.dailyPoints.length, 7);
});
