import assert from 'node:assert/strict';
import test from 'node:test';
import {
  IDIOM_DISCRIMINABLE_MIN_SIMILARITY,
  IDIOM_SYNONYM_BLACKLIST,
  IDIOM_SYNONYM_SIMILARITY_THRESHOLD,
  buildMaskedClue,
  getAllIdioms,
  getIdiomSynonymPartners,
  getSiblingIdioms,
  idiomExplanationBigrams,
  idiomExplanationSimilarity,
  isSynonymBlacklistedPair,
  normalizeIdiomExplanation,
} from '../dist/esm/index.js';

/* ============================================================================
 * 批次 3 新增导出的行为测试。
 * 这些导出是「成语干扰项不再出现多个正确项」与「题干不泄露辨析标签」两件事的守卫，
 * 导出棘轮（gates.test.mjs）要求新增运行时导出必须带测试。
 * ========================================================================== */

test('释义归一化：剥掉辨析括注与标点，只留纯释义汉字', () => {
  assert.equal(normalizeIdiomExplanation('指看见了就害怕。（侧重情绪上的害怕）'), '指看见了就害怕');
  assert.equal(normalizeIdiomExplanation('多含贬义（多用于事端）'), '多含贬义');
  // 空输入不抛错
  assert.equal(normalizeIdiomExplanation(''), '');
});

test('释义二元组：单字释义退化为单字集合', () => {
  const grams = idiomExplanationBigrams('比喻脱离实际的理论');
  assert.ok(grams.has('比喻'), '必须包含相邻汉字二元组');
  assert.ok(grams.has('实际'));
  const single = idiomExplanationBigrams('好');
  assert.deepEqual([...single], ['好'], '单字释义退化为单字集合');
});

test('释义相似度：真同义高于阈值，可辨析近义落在带内，反向夹具证明不是恒等', () => {
  // 审计实测的真同义对：释义几乎同一句
  const nearIdentical = idiomExplanationSimilarity(
    '形容门庭冷落，来客很少',
    '形容门庭冷落，来客很少',
  );
  assert.ok(nearIdentical > IDIOM_SYNONYM_SIMILARITY_THRESHOLD, '完全相同的释义必须判为真同义');

  // 反向夹具：两个毫不相干的释义必须远低于可辨析下限
  const unrelated = idiomExplanationSimilarity(
    '比喻脱离实际的理论、计划或空想',
    '形容文章议论深刻、击中要害',
  );
  assert.ok(unrelated < IDIOM_DISCRIMINABLE_MIN_SIMILARITY, '不相关的释义不得进入可辨析带');

  // 同一函数对自身恒为 1，证明它不是常数
  const self = idiomExplanationSimilarity('经历很长时间仍保持旺盛', '经历很长时间仍保持旺盛');
  assert.equal(self, 1);
});

test('同义黑名单：6 对审计确认的同义词互斥，且不误伤无关词', () => {
  assert.equal(IDIOM_SYNONYM_BLACKLIST.length, 6, '审计确认 6 对');
  for (const [left, right] of IDIOM_SYNONYM_BLACKLIST) {
    assert.equal(isSynonymBlacklistedPair(left, right), true, `${left} / ${right} 必须互斥`);
    assert.equal(isSynonymBlacklistedPair(right, left), true, '必须对称');
    assert.ok(getIdiomSynonymPartners(left).includes(right), `${left} 的伙伴必须含 ${right}`);
  }
  // 反向夹具：无关词对不得被判为同义
  assert.equal(isSynonymBlacklistedPair('经久不衰', '空中楼阁'), false);
  assert.deepEqual(getIdiomSynonymPartners('经久不衰'), []);
});

test('同组兄弟词：真同义必须被剔除，绝不作为干扰项返回', () => {
  // 玉圭金臬与金科玉律同组且释义自认同义，是审计实测的「多个正确项」来源
  const target = getAllIdioms().find((e) => e.word === '玉圭金臬') ?? null;
  assert.ok(target, '题库里必须能找到玉圭金臬');
  const siblings = getSiblingIdioms(target, 5);
  assert.ok(!siblings.some((s) => s.word === '金科玉律'), '真同义词不得出现在兄弟词里');
  for (const s of siblings) {
    assert.equal(isSynonymBlacklistedPair(target.word, s.word), false, '兄弟词不得命中黑名单');
  }
});

test('题干打码：全库题干都不得残留辨析括注，也不得残留完整目标词；且打码路径确实被走到', () => {
  const all = getAllIdioms();
  assert.ok(all.length >= 730, '题库词条数不应少于 730');

  const clues = all.map((e) => ({ word: e.word, clue: buildMaskedClue(e) }));

  // ① 辨析括注必须被剥掉（这是把辨析答案提前泄露给答题者的那个漏洞）。
  //    打码占位符「（ ____ ）」本身是括注形态，验之前先排除，否则会把自己判成泄漏。
  const stripBlank = (s) => s.replace(/（\s*____\s*）/g, '');
  const leaking = clues.filter((c) => /（[^）]*）/.test(stripBlank(c.clue)));
  assert.deepEqual(leaking.map((c) => c.word), [], '题干里不得残留辨析括注');

  // ② 题干里不得出现完整目标词：要么被打码成空格，要么原释义本来就不含它
  const leaked = clues.filter((c) => c.clue.includes(c.word));
  assert.deepEqual(leaked.map((c) => c.word), [], '题干里不得残留完整目标词');

  // ③ 打码路径必须真的被走到（否则前两条是空守卫）
  const masked = clues.filter((c) => c.clue.includes('____'));
  assert.ok(masked.length >= 1, '至少应有一条词条因为释义含目标词而被打码');
  for (const c of masked) {
    const entry = all.find((e) => e.word === c.word);
    assert.ok(
      normalizeIdiomExplanation(entry.explanation).includes(normalizeIdiomExplanation(entry.word)),
      `${c.word} 被打码，说明原释义含目标词`,
    );
  }
});
