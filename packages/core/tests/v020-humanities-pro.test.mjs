import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ALL_COMMON_SENSE_MEMORY_CARD_COUNT,
  COMMON_SENSE_V020_CARDS,
  KNOWLEDGE_GRAPH_EDGES,
  KNOWLEDGE_GRAPH_NODES,
  MARK_LECTURE_PARTS,
  POLITICAL_THEORY_CARDS,
  READING_MICRO_SKILL_GUIDES,
  READING_V020_MICRO_DRILLS,
  THEORY_RED_BLUE_CARDS,
  THEORY_TO_LECTURE_LINK,
  buildReadingV020Batch,
  computeVerbalCorpusAnalytics,
} from '../dist/esm/index.js';

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('Wave 5 · 言语十年多维分析实算与五大阅读微技 60 题（含 batch-guard）', () => {
  assert.throws(() => computeVerbalCorpusAnalytics(-1), RangeError);
  assert.throws(() => computeVerbalCorpusAnalytics(1.5), RangeError);
  const analytics = computeVerbalCorpusAnalytics(8);
  assert.equal(analytics.risingWords.length, 8);
  assert.equal(analytics.coolingWords.length, 8);
  assert.equal(analytics.highDistractorTraps.length, 8);
  assert.ok(analytics.risingWords.every((w) => w.delta > 0 && w.recentCount > w.earlyCount));
  assert.ok(analytics.highDistractorTraps.every((w) => w.answerRatePct <= 25));

  assert.equal(READING_MICRO_SKILL_GUIDES.length, 5);
  assert.equal(READING_V020_MICRO_DRILLS.length, 60);
  assert.equal(new Set(READING_V020_MICRO_DRILLS.map((d) => d.id)).size, 60);
  for (const g of READING_MICRO_SKILL_GUIDES) {
    assert.equal(READING_V020_MICRO_DRILLS.filter((d) => d.skill === g.skill).length, 12);
  }
  assert.throws(() => buildReadingV020Batch(-1), RangeError);
  assert.throws(() => buildReadingV020Batch(Number.NaN), RangeError);
  const rdBatch = buildReadingV020Batch(10, '转折核心');
  assert.equal(rdBatch.length, 10);
  assert.ok(rdBatch.every((d) => d.skill === '转折核心'));
});

test('Wave 5 · 政治 80 组红蓝精辨、讲义双向关联、常识 160 卡与 24 节点图谱', () => {
  const lectureTopicIds = new Set(MARK_LECTURE_PARTS.flatMap((p) => p.topics.map((t) => t.id)));
  assert.equal(THEORY_RED_BLUE_CARDS.length, 80);
  assert.equal(new Set(THEORY_RED_BLUE_CARDS.map((c) => c.id)).size, 80);
  for (const rb of THEORY_RED_BLUE_CARDS) {
    assert.ok(lectureTopicIds.has(rb.lectureTopicId), `${rb.id} 指向不存在的讲义专题 ${rb.lectureTopicId}`);
    assert.ok(rb.blueAccurate.length >= 6 && rb.redTrap.length >= 6);
  }

  for (const card of POLITICAL_THEORY_CARDS) {
    const linked = THEORY_TO_LECTURE_LINK[card.id];
    assert.ok(Array.isArray(linked) && linked.length >= 1, `${card.id} 缺少讲义联动映射`);
    for (const tid of linked) {
      assert.ok(lectureTopicIds.has(tid), `${card.id} -> ${tid} 非有效讲义 ID`);
    }
  }

  assert.equal(COMMON_SENSE_V020_CARDS.length, 52);
  assert.equal(ALL_COMMON_SENSE_MEMORY_CARD_COUNT, 160);
  assert.equal(KNOWLEDGE_GRAPH_NODES.length, 24);
  assert.equal(KNOWLEDGE_GRAPH_EDGES.length, 32);
});

test('Wave 5 · 全局离线搜索索引扩容至 11,000+ 条且保留原有约束', () => {
  const idxPath = path.join(REPO_DIR, 'apps/web/src/data/searchIndex.generated.json');
  const payload = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
  assert.ok(payload.total >= 11000, `全站索引应达 11,000+，实际 ${payload.total}`);
  assert.ok(payload.entries.some((e) => e.k.startsWith('trb_')));
  assert.ok(payload.entries.some((e) => e.k.startsWith('csv2_')));
});
