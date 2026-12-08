import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONFUSABLE_WORD_PAIRS,
  READING_FRAGMENT_DRILLS,
  buildReadingFragmentBatch,
  readingFragmentToPracticeQuestion,
} from '../dist/esm/index.js';

/* ============================================================================
 * 片段阅读（2026 安徽卷 Q56–Q70，15 题）
 * ----------------------------------------------------------------------------
 * 这批题与逻辑填空不同的三件事：
 *   1. 答案来自公开真题库答案页，不是我们自己判的——所以要断言「与官方答案一致」
 *   2. 选项顺序与原卷一致（不是答案放首项），因为选项是完整句子，打乱无追溯价值
 *   3. 运行时必须打散答案位置，否则蒙同一字母就能对
 * ========================================================================== */

/**
 * 官方答案页（https://gwy.gkzhenti.cn/answer/1775360735141，2026-12-05 抓取）
 * 给的是字母，这里转成「答案原文」，再与题库 options[answerIndex] 比对。
 * 比原文不比字母：题库若重排选项，字母会失真，原文不会。
 */
const OFFICIAL_ANSWERS = {
  rf26_56: '我国快递业依托“枢纽+网络”建设实现了物流及寄递能力全面发展',
  rf26_57: '如何实事求是地进行城市绿化',
  rf26_58: '季节规律',
  rf26_59: '生命活动是一种复杂系统的整体行为',
  rf26_60: '晚安牛奶的助眠效果主要源自心理作用',
  rf26_61: '④③②⑥⑤①',
  rf26_62: '智能社会对社会心态治理提出了新的挑战',
  rf26_63: '普惠金融体系建设有必要完善风险共担机制',
  rf26_64: '传感技术与控制理论的集成突破',
  rf26_65: '进而提高城市系统的整体运行效率',
  rf26_66: '能否对“低空风怪”作出预警',
  rf26_67: '雌熊带幼熊靠近湖畔是为了捕食鲑鱼',
  rf26_68: '海山是孤立的水下岛屿吗？',
  rf26_69: '通过对损失函数进行微分，深度学习能实现误差最小化',
  rf26_70: '若资源材料供给不可持续，绿色供应链则难以实现',
};
const RECALLED_DRILLS = READING_FRAGMENT_DRILLS.filter((drill) => drill.id.startsWith('rf26_'));

test('片段阅读：15 题齐全，id 与题号对应', () => {
  assert.equal(READING_FRAGMENT_DRILLS.length, 120, '15 道安徽回忆资料题、4 道原创样板及 101 道公开题卷精选');
  assert.equal(RECALLED_DRILLS.length, 15, '2026 卷言语板块片段阅读应为 Q56–Q70 共 15 题');
  const ids = RECALLED_DRILLS.map((d) => d.id).sort();
  const expected = Array.from({ length: 15 }, (_, i) => `rf26_${56 + i}`).sort();
  assert.deepEqual(ids, expected, 'id 必须覆盖 Q56–Q70 且不重复');
});

test('片段阅读：答案与官方答案页逐题一致（比原文不比字母）', () => {
  const bad = [];
  for (const d of RECALLED_DRILLS) {
    const official = OFFICIAL_ANSWERS[d.id];
    if (!official) {
      bad.push(`${d.id}：官方答案表里没有`);
      continue;
    }
    const ours = d.options[d.answerIndex];
    if (ours !== official) {
      bad.push(`${d.id}：题库答案「${ours}」≠ 官方「${official}」`);
    }
  }
  assert.deepEqual(bad, [], `答案与官方不符：\n  ${bad.join('\n  ')}`);
});

test('片段阅读：每题四选项非空互异，answerIndex 越界检查', () => {
  for (const d of READING_FRAGMENT_DRILLS) {
    assert.equal(d.options.length, 4, `${d.id} 必须是 4 个选项`);
    const trimmed = d.options.map((o) => o.trim());
    assert.ok(trimmed.every((o) => o.length > 0), `${d.id} 有空选项`);
    assert.equal(new Set(trimmed).size, 4, `${d.id} 选项有重复`);
    assert.ok(
      Number.isInteger(d.answerIndex) && d.answerIndex >= 0 && d.answerIndex < 4,
      `${d.id} answerIndex 越界：${d.answerIndex}`,
    );
  }
});

test('片段阅读：sourceTag 口径统一为「YYYY 安徽省考（网友回忆版）QNN」', () => {
  const re = /^2026 安徽省考（网友回忆版）Q(\d+)$/;
  for (const d of RECALLED_DRILLS) {
    assert.match(d.sourceTag, re, `${d.id} 的 sourceTag 格式不对：${d.sourceTag}`);
    const n = Number(d.sourceTag.match(re)[1]);
    assert.ok(n >= 56 && n <= 70, `${d.id} 题号 ${n} 不在 Q56–Q70 范围`);
    assert.equal(d.sourceTag.match(re)[1], d.id.split('_')[1], `${d.id} 的 sourceTag 题号与 id 不一致`);
  }
});

test('片段阅读：不得出现把回忆版说成原卷的措辞', () => {
  for (const d of READING_FRAGMENT_DRILLS) {
    for (const banned of ['真题', '官方', '原卷', '权威']) {
      assert.ok(!d.sourceTag.includes(banned), `${d.id} 的 sourceTag 含「${banned}」`);
    }
  }
});

test('片段阅读：材料与解析非空，且解析不得含「待补」这类占位', () => {
  for (const d of READING_FRAGMENT_DRILLS) {
    assert.ok(d.passage.trim().length >= 60, `${d.id} 材料过短（${d.passage.trim().length} 字）`);
    assert.ok(d.analysis.trim().length >= 30, `${d.id} 解析过短`);
    for (const placeholder of ['待补', 'TODO', '待核实', '暂无']) {
      assert.ok(!d.analysis.includes(placeholder), `${d.id} 解析含占位「${placeholder}」——宁可不出题也不留占位`);
    }
  }
});

test('片段阅读：解析不得用选项字母指代选项（运行时选项会被打乱）', () => {
  // 为什么需要这条：buildReadingFragmentBatch 每次都打乱选项并重算 answerIndex，
  // 所以「故 A」「D 的……」这类按位置指代，在用户看到的排列里会指错对象——
  // 用户读到「故 C」时，C 位已经是另一个选项了。解析必须引用选项原文（位置无关）。
  // 字母只允许出现在 sourceTag / OFFICIAL_ANSWERS 这类出处记录里，那里说的是原卷。
  // rf26_61 的 ①②③④⑤⑥ 是材料里的句子序号，不是选项字母，不受影响。
  const offenders = [];
  for (const d of READING_FRAGMENT_DRILLS) {
    const found = d.analysis.match(/(?<![A-Za-z])[ABCD](?![A-Za-z])/g);
    if (found) offenders.push(`${d.id}：解析含选项字母 ${[...new Set(found)].join('、')}`);
  }
  assert.deepEqual(
    offenders,
    [],
    `这些题的解析用字母指代选项，而运行时选项会打乱——必须改成引用选项原文：\n  ${offenders.join('\n  ')}`,
  );
});

test('反向夹具：解析里写回选项字母时上一条必须判红', () => {
  // 用一条带字母的假解析走同一套判据，确认它会被抓出来（而不是判据本身写错）。
  const fakeAnalysis = '材料总领句在首句，故 A。B 未覆盖总论点；C 是局部后果；D 是引申。';
  const found = fakeAnalysis.match(/(?<![A-Za-z])[ABCD](?![A-Za-z])/g);
  assert.deepEqual([...new Set(found)], ['A', 'B', 'C', 'D'], '带字母的解析必须被判出来');
  // 反向确认：纯中文解析（哪怕含①②③④⑤⑥句子序号）不会被误判
  const cleanAnalysis = '④先介绍对象；③紧承说明；②引出制度；⑥说明用途；⑤总结价值；①收尾。故 ④③②⑥⑤①。';
  assert.equal(cleanAnalysis.match(/(?<![A-Za-z])[ABCD](?![A-Za-z])/g), null, '句子序号不得被误判为选项字母');
});

test('组卷：答案位置必须真的被打散（不能蒙同一字母）', () => {
  // 15 题随机分配时「每位 ≥N」在数学上就不稳定（实测 500 次采样：某位 0 道约 8%、
  // 某位 <2 约 32%），所以**不能断言分布均匀**——偶发误红的门禁会训练人忽略失败。
  //
  // 真正可靠的判据是「打乱确实发生」：多次组卷必须给出不同的答案位置序列。
  // 打乱机制失效（退化成原顺序）时，20 次组卷会给出完全相同的序列，这条立刻红。
  const sequences = new Set();
  for (let i = 0; i < 20; i += 1) {
    const batch = buildReadingFragmentBatch(15);
    assert.equal(batch.length, 15, '取满 15 题');
    for (const d of batch) {
      assert.ok(
        Number.isInteger(d.answerIndex) && d.answerIndex >= 0 && d.answerIndex < 4,
        `${d.id} 组卷后 answerIndex 越界：${d.answerIndex}`,
      );
    }
    sequences.add(batch.map((d) => d.answerIndex).join(''));
  }
  assert.ok(
    sequences.size >= 15,
    `20 次组卷只给出 ${sequences.size} 种不同的答案位置序列——打乱机制可能已失效`,
  );

  // 补充：静态数据本身不得把答案全放在同一位（那是数据问题，与打乱无关）。
  const staticCounts = [0, 0, 0, 0];
  for (const d of READING_FRAGMENT_DRILLS) staticCounts[d.answerIndex] += 1;
  assert.ok(
    staticCounts.filter((n) => n > 0).length >= 3,
    `静态答案位置只覆盖 ${staticCounts.filter((n) => n > 0).length} 个位置（${staticCounts.join('/')}），` +
      '原卷数据本身过度集中',
  );
});

test('反向夹具：打乱机制失效（退化成原顺序）时必须被判出来', () => {
  // 构造「不打乱」的假实现：直接返回静态数据的副本。
  // 20 次调用必然给出完全相同的序列，上面的主断言会红。
  const fakeBatch = () => READING_FRAGMENT_DRILLS.map((d) => ({ ...d }));
  const sequences = new Set();
  for (let i = 0; i < 20; i += 1) sequences.add(fakeBatch().map((d) => d.answerIndex).join(''));
  assert.equal(sequences.size, 1, '不打乱的实现必然只有 1 种序列——主断言的判据正确');
});

test('反向夹具：打乱后答案仍然指向原正确项', () => {
  // 打乱不能改变「哪个选项是对的」——只能改变它的位置。
  const batch = buildReadingFragmentBatch(15);
  const byId = new Map(READING_FRAGMENT_DRILLS.map((d) => [d.id, d]));
  for (const item of batch) {
    const original = byId.get(item.id);
    const originalAnswer = original.options[original.answerIndex];
    const shuffledAnswer = item.options[item.answerIndex];
    assert.equal(shuffledAnswer, originalAnswer, `${item.id} 打乱后答案内容变了`);
  }
});

test('同题选项排列必须真的被打乱（挡住「只打乱题序」的退化实现）', () => {
  // 为什么需要这条：原先的主判据是「20 次组卷 answerIndex 序列 ≥15 种」。
  // 静态答案位置分布是 A5/B2/C5/D3，**只要打乱题序**，序列就会变 —— 所以
  // 「关掉选项打乱」的退化实现照样能过（已实测：11 条断言全绿）。
  // 这条改为按题锁定：同一题 id 在多次组卷中必须出现 ≥2 种**选项排列**，
  // 且每次的正确答案文本都必须等于静态数据的正确答案文本。
  const byId = new Map(READING_FRAGMENT_DRILLS.map((d) => [d.id, d]));
  const arrangements = new Map();
  for (let round = 0; round < 30; round += 1) {
    for (const item of buildReadingFragmentBatch(READING_FRAGMENT_DRILLS.length)) {
      const original = byId.get(item.id);
      const expectedText = original.options[original.answerIndex];
      // 答案文本稳定：打乱只改位置，不改「哪个是对的」
      assert.equal(
        item.options[item.answerIndex],
        expectedText,
        `${item.id} 第 ${round} 轮：打乱后正确答案文本变了`,
      );
      // 选项排列去重键：四个选项按顺序拼接
      const key = item.options.join('|');
      if (!arrangements.has(item.id)) arrangements.set(item.id, new Set());
      arrangements.get(item.id).add(key);
    }
  }
  const stuck = [];
  for (const [id, set] of arrangements) {
    if (set.size < 2) stuck.push(`${id}（30 次组卷只有 ${set.size} 种排列）`);
  }
  assert.deepEqual(
    stuck,
    [],
    `这些题的选项排列从未变化——选项打乱可能已失效：\n  ${stuck.join('\n  ')}`,
  );
});

test('反向夹具：关掉选项打乱时上一条必须判红', () => {
  // 用「只打乱题序、不打乱选项」的假实现走同一套判据，确认它会被抓出来。
  const byId = new Map(READING_FRAGMENT_DRILLS.map((d) => [d.id, d]));
  const fakeBatch = () =>
    READING_FRAGMENT_DRILLS.map((d) => ({ ...d }));
  const arrangements = new Map();
  for (let round = 0; round < 30; round += 1) {
    for (const item of fakeBatch()) {
      const key = item.options.join('|');
      if (!arrangements.has(item.id)) arrangements.set(item.id, new Set());
      arrangements.get(item.id).add(key);
    }
  }
  const stuck = [...arrangements.entries()].filter(([, set]) => set.size < 2).map(([id]) => id);
  assert.equal(
    stuck.length,
    READING_FRAGMENT_DRILLS.length,
    '不打乱选项时全部 15 题都应判为「排列从未变化」——证明上一条判据有效',
  );
});

test('反向夹具：组卷非法入参必须显式拒绝', () => {
  assert.throws(() => buildReadingFragmentBatch(-1), /≥0 的整数/);
  assert.throws(() => buildReadingFragmentBatch(1.5), /≥0 的整数/);
  assert.throws(() => buildReadingFragmentBatch(NaN), /≥0 的整数/);
  // 0 与超量都要正常返回，不报错
  assert.equal(buildReadingFragmentBatch(0).length, 0);
  assert.equal(buildReadingFragmentBatch(999).length, 120);
});

test('片段阅读：题干唯一（不得与逻辑填空重复）', () => {
  const keys = READING_FRAGMENT_DRILLS.map((d) => d.passage.replace(/[\s　]/g, '').slice(0, 40));
  assert.equal(new Set(keys).size, keys.length, '片段阅读材料有重复');
});

test('片段阅读转 PracticeQuestion 快照与易混双胞胎词库完整性', () => {
  const [sample] = buildReadingFragmentBatch(1);
  const q = readingFragmentToPracticeQuestion(sample);
  assert.equal(q.category, 'idioms');
  assert.equal(q.subType, 'reading_fragment');
  assert.equal(q.options?.length, 4);
  assert.equal(q.expectedValue, sample.options[sample.answerIndex]);
  assert.equal(q.materialText, sample.passage);

  assert.ok(CONFUSABLE_WORD_PAIRS.length >= 15, '高频易混词对不得少于 15 组');
  const ids = CONFUSABLE_WORD_PAIRS.map((p) => p.id);
  assert.equal(new Set(ids).size, CONFUSABLE_WORD_PAIRS.length, '易混词对 id 必须唯一');
  for (const pair of CONFUSABLE_WORD_PAIRS) {
    assert.notEqual(pair.left.trim(), pair.right.trim(), `${pair.id} 左右两词不得相同`);
    assert.ok(pair.quickTip.trim().length > 0 && pair.miniExample.trim().length > 0);
  }
});
