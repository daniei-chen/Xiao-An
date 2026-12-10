import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { IDIOM_CONTEXT_DRILLS, IDIOM_LIBRARY, HIGH_FREQ_TWO_CHAR_LEXICON, IDIOM_CLARITY_OVERRIDES, CONFUSABLE_WORD_PAIRS, CONTENT_STATS, VERBAL_CORPUS_META, VERBAL_WORD_FREQUENCIES, PENDING_ANALOGY_DRILLS, PRACTICE_ANALOGY_DRILLS, buildIdiomContextBatch, getSimilarWordsForDrill, getVerbalWordFrequency, gradeAnswer, idiomDrillToPracticeQuestion } from '../dist/esm/index.js';
import { execFileSync } from 'node:child_process';

/* ============================================================================
 * 题库内容断言（加题的前置条件）
 * ----------------------------------------------------------------------------
 * 为什么先写断言再写题：现有 121 条门禁对「逻辑填空」这个题库只有 answerIndex
 * 越界与题量下限两条，新题型（片段阅读 / 语句表达等）入库时零覆盖——一道错答案
 * 会随包发出去，而 releases.json 是 forceUpdate:false，只能等用户自己点更新才修得掉。
 *
 * 四条断言各自防一类真实错误，每条都配反向夹具（本轮已因「守卫复刻」吃过假阳性）。
 * 断言对现有 50 道安徽真题必须全绿，否则等于把门禁改成第一天就是红的。
 * ========================================================================== */

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');

test('考点精练有六十道正式练习和一百二十道独立复测题，选项、判据与语境逐项对应', async () => {
  const { buildIdiomTransferPlan } = await import('../dist/esm/index.js');
  const buildIdiomTransferQueue = (mistakes, now) => buildIdiomTransferPlan(mistakes, now).queue;
  const drills = buildIdiomContextBatch('考点精练', 80);
  assert.equal(drills.length, 60);
  assert.equal(new Set(drills.map(drill => drill.transferSkill)).size, 60);
  const practiceIds = new Set(IDIOM_CONTEXT_DRILLS.map(drill => drill.id));
  const normalizeStem = sentence => sentence.normalize('NFKC').replace(/[^\p{Script=Han}\d]/gu, '');
  const stems = new Set(IDIOM_CONTEXT_DRILLS.filter(drill => !drill.transferSkill).map(drill => normalizeStem(drill.sentence)));
  const transferIds = new Set();
  const day = 86_400_000;
  const start = 1_800_000_000_000;
  for (const drill of drills) {
    const question = idiomDrillToPracticeQuestion(drill);
    const original = { id: drill.id, timestamp: start, questionSnapshot: question };
    assert.equal(buildIdiomTransferQueue([original], start + day - 1).length, 0);
    const [first] = buildIdiomTransferQueue([original], start + day);
    const failed = { ...original, transferAttempts: [{ questionId: first.drill.id, answeredAt: start + day, correct: false }] };
    assert.equal(buildIdiomTransferQueue([failed], start + 2 * day - 1).length, 0);
    const [second] = buildIdiomTransferQueue([failed], start + 2 * day);
    assert.notEqual(first.drill.id, second.drill.id);
    assert.equal(buildIdiomTransferQueue([{ ...failed, transferAttempts: [{ ...failed.transferAttempts[0], correct: true }] }], start + 3 * day).length, 0);
    const exhausted = { ...failed, transferAttempts: [...failed.transferAttempts, { questionId: second.drill.id, answeredAt: start + 2 * day, correct: false }] };
    assert.equal(buildIdiomTransferQueue([exhausted], start + 3 * day).length, 0);
    for (const candidate of [drill, first.drill, second.drill]) {
      const stem = normalizeStem(candidate.sentence);
      assert.ok(!stems.has(stem), candidate.id);
      stems.add(stem);
      assert.equal(candidate.sourceRef?.kind, 'curated');
      assert.equal(candidate.transferSkill, drill.transferSkill);
      assert.equal(new Set(candidate.options).size, 4);
      assert.equal(candidate.optionAudit.length, 4);
      assert.ok(candidate.optionAudit.every(reason => reason.length >= 12), candidate.id);
      assert.ok(candidate.contextClues.every(clue => candidate.sentence.includes(clue)), candidate.id);
      const snapshot = idiomDrillToPracticeQuestion(candidate);
      assert.equal(gradeAnswer(snapshot, snapshot.options[candidate.answerIndex].id).correct, true);
    }
    for (const { drill: variant } of [first, second]) {
      assert.ok(!practiceIds.has(variant.id), variant.id);
      assert.ok(!transferIds.has(variant.id), variant.id);
      assert.notEqual(variant.options[variant.answerIndex], drill.options[drill.answerIndex]);
      transferIds.add(variant.id);
    }
  }
  assert.equal(transferIds.size, 120);
});

test('同一考点的重复错题沿用到期时间并共享复测状态', async () => {
  const { buildIdiomTransferPlan } = await import('../dist/esm/index.js');
  const [drill] = buildIdiomContextBatch('考点精练', 1);
  const start = 1_800_000_000_000;
  const day = 86_400_000;
  const first = { id: 'first', timestamp: start, questionSnapshot: idiomDrillToPracticeQuestion(drill) };
  const second = { ...first, id: 'second', timestamp: start + day / 2 };
  const pending = buildIdiomTransferPlan([first, second], start);
  assert.equal(pending.nextDueAt, start + day);
  const due = buildIdiomTransferPlan([second, first], start + day);
  assert.equal(due.queue.length, 1);
  assert.equal(due.statusByMistake.get('first').state, 'due');
  assert.equal(due.statusByMistake.get('second').state, 'due');
  const attempt = { questionId: due.queue[0].drill.id, answeredAt: start + day, correct: true };
  const passed = buildIdiomTransferPlan([first, { ...second, transferAttempts: [attempt] }], start + day);
  assert.equal(passed.statusByMistake.get('first').state, 'passed');
  assert.equal(passed.statusByMistake.get('second').state, 'passed');
  assert.equal(passed.queue.length, 0);
  const third = { ...first, id: 'third', timestamp: start + day + 1 };
  const next = buildIdiomTransferPlan([third, { ...second, transferAttempts: [attempt] }, first], start + 2 * day + 1);
  assert.equal(next.statusByMistake.get('third').state, 'due');
  assert.notEqual(next.queue[0].drill.id, attempt.questionId);
  assert.equal(next.statusByMistake.get('first').state, 'passed');
});

test('新编四十个词条保留可回查词目，例句及常见搭配单独编写', () => {
  const corpus = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/verbal-corpus.json'), 'utf8'));
  const words = new Set(corpus.questions.flatMap(question => question.words));
  const batch = IDIOM_LIBRARY.filter(entry => entry.id.startsWith('v024_word_'));
  assert.equal(batch.length, 40);
  for (const entry of batch) {
    assert.ok(words.has(entry.word), entry.id);
    assert.ok(entry.collocation.includes(entry.word), entry.id);
    assert.ok(entry.exampleSentence.includes(entry.word), entry.id);
    assert.match(entry.sourceRefs[0].location, /^词目「.+」/);
    assert.ok(entry.dictionaryExcerpts.length > 0, entry.id);
  }
});

test('复测在多端同步时保留首答和其他复测题的作答', async () => {
  const { createEmptyPayload, mergeSyncPayloads } = await import('../dist/esm/index.js');
  const seed = { id: 'miss', timestamp: 1, mastered: false };
  const first = { questionId: 'variant-a', answeredAt: 10, correct: false };
  const retry = { questionId: 'variant-a', answeredAt: 20, correct: true };
  const next = { questionId: 'variant-b', answeredAt: 30, correct: true };
  const payload = transferAttempts => ({ ...createEmptyPayload(), mistakes: [{ ...seed, transferAttempts }] });
  for (const [local, remote] of [[payload([first]), payload([retry, next])], [payload([retry, next]), payload([first])]]) {
    const [merged] = mergeSyncPayloads(local, remote).mistakes;
    assert.deepEqual(merged.transferAttempts, [first, next]);
    assert.equal(merged.mastered, false);
  }
});

test('大版本内容：目标规模、稳定标识、逐项解析和来源记录完整', async () => {
  const { READING_FRAGMENT_DRILLS, ANALOGY_DRILLS, DEFINITION_DRILLS, COMMON_SENSE_DRILLS, POLITICAL_COMBO_DRILLS } = await import('../dist/esm/index.js');
  assert.equal(new Set([...IDIOM_LIBRARY, ...HIGH_FREQ_TWO_CHAR_LEXICON].map(entry => entry.word)).size, 4410);
  assert.equal(IDIOM_LIBRARY.length, 4410, '全部学习词条都能进入记忆词库');
  for (const [items, minimum] of [[IDIOM_CONTEXT_DRILLS, 800], [READING_FRAGMENT_DRILLS, 120], [ANALOGY_DRILLS, 250], [DEFINITION_DRILLS, 150], [COMMON_SENSE_DRILLS, 400], [POLITICAL_COMBO_DRILLS, 180], [CONFUSABLE_WORD_PAIRS, 250]]) {
    assert.ok(items.length >= minimum, `正式内容不足 ${minimum}`);
    assert.equal(new Set(items.map(item => item.id)).size, items.length, 'ID 不可重复');
    for (const item of items.filter(item => item.id.startsWith('major_'))) {
      assert.ok(item.sourceRefs?.length || item.sourceRef || item.sourceCardIds?.length, item.id);
      assert.ok(item.analysis?.length >= 40 || item.quickTip?.length >= 12, item.id);
      if (item.options) {
        assert.equal(item.options.length, 4, item.id);
        assert.equal(new Set(item.options).size, 4, item.id);
        assert.ok(Number.isInteger(item.answerIndex) && item.answerIndex >= 0 && item.answerIndex < 4, item.id);
      }
    }
  }
  for (const drill of IDIOM_CONTEXT_DRILLS) {
    assert.equal(drill.optionAudit?.length, 4, drill.id);
    assert.ok(drill.optionAudit.every(reason => reason.trim().length >= 12), drill.id);
    assert.ok(drill.contextClues?.length > 0, drill.id);
    assert.ok(drill.contextClues.every(clue => drill.sentence.includes(clue)), drill.id);
    if (drill.id.startsWith('major_')) {
      for (const reason of drill.optionAudit) {
        assert.match(reason, /当选|排除|不符|不当|符合|正确|错误|契合|不匹配|无关/, `${drill.id} 不能把孤立释义当作排除判据`);
        assert.ok(!/[，、：,:]$/.test(reason), `${drill.id} 不得在共享判据之前截断解析`);
      }
    }
  }
  assert.equal(new Set(CONFUSABLE_WORD_PAIRS.map(pair => [pair.left, pair.right].sort().join('|'))).size, CONFUSABLE_WORD_PAIRS.length);
});

test('大版本来源：原题指纹、参考答案转录、组合判断与词典原文可追溯', async () => {
  const { READING_FRAGMENT_DRILLS, ANALOGY_DRILLS, DEFINITION_DRILLS, COMMON_SENSE_DRILLS, POLITICAL_COMBO_DRILLS, buildPoliticalComboBatch } = await import('../dist/esm/index.js');
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/major-question-sources.json'), 'utf8'));
  const recent = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v023-question-sources.json'), 'utf8'));
  const allSources = [...ledger.items, ...recent.items];
  const sources = new Map(allSources.map(item => [item.id, item]));
  assert.equal(sources.size, allSources.length);
  const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
  const normalize = value => String(value).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .normalize('NFKC').replace(/\s+/g, '').trim();
  for (const row of sources.values()) {
    assert.equal(row.sha256, createHash('sha256').update(JSON.stringify(canonical(row.question))).digest('hex'), row.id);
    assert.ok(row.source.url.includes(ledger.revision), row.id);
    assert.ok(row.question.qid && row.question.analysis && row.question.ans.length === 1, row.id);
  }
  for (const items of [IDIOM_CONTEXT_DRILLS, READING_FRAGMENT_DRILLS, ANALOGY_DRILLS, DEFINITION_DRILLS, COMMON_SENSE_DRILLS]) {
    for (const item of items.filter(item => item.id.startsWith('major_'))) {
      const row = sources.get(item.id);
      assert.ok(row, item.id);
      const answer = row.question.opts.find(option => option.k === row.question.ans[0]).t;
      assert.equal(normalize(item.options[item.answerIndex]), normalize(answer), item.id);
      assert.ok(!/(?:[ABCD]\s*项|选[ABCD]|答案为\s*[ABCD])/.test(item.analysis), item.id);
    }
  }
  for (const item of POLITICAL_COMBO_DRILLS) {
    const selected = item.statements.filter(statement => statement.isCorrect === (item.mode === 'correct')).map(statement => statement.num).join('');
    assert.equal(item.options[item.answerIndex].replace(/[\s、，]/g, ''), selected, item.id);
    if (item.id.startsWith('major_')) {
      assert.ok(sources.has(item.id), item.id);
      assert.ok(item.statements.every(statement => statement.reason.length >= 20), item.id);
      if (!item.id.startsWith('major_political_combo_')) {
        assert.ok(item.statements.some(statement => statement.reason.length < item.analysis.length), `${item.id} 按条解释，避免四次重复整篇解析`);
      }
    }
  }
  assert.equal(new Set(buildPoliticalComboBatch(POLITICAL_COMBO_DRILLS.length).map(item => item.id)).size, POLITICAL_COMBO_DRILLS.length);
  const words = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/major-word-sources.json'), 'utf8'));
  assert.equal(words.length, 1300);
  for (const source of words) {
    const word = IDIOM_LIBRARY.find(item => item.id === `major_word_${source.word}`);
    assert.ok(word && word.sourceRefs.length, source.word);
    assert.equal(word.explanation, source.learningExplanation, source.word);
    assert.deepEqual(word.dictionaryExcerpts, source.definitions, source.word);
    assert.ok(source.definitions.includes(source.definition), source.word);
    assert.equal(source.sha256, createHash('sha256').update(source.definition).digest('hex'), source.word);
    assert.equal(source.definitionsSha256, createHash('sha256').update(JSON.stringify(source.definitions)).digest('hex'), source.word);
    assert.equal(getVerbalWordFrequency(source.word)?.questionCount, source.questionCount, source.word);
    assert.deepEqual(word.relatedWords, [], '同批选词不能自动变成近义关系');
  }
});

test('v0.0.21 内容门禁：新增题必须带复核状态且不得覆盖 v0.0.20 正式题', async () => {
  const { READING_FRAGMENT_DRILLS, ANALOGY_DRILLS, DEFINITION_DRILLS, COMMON_SENSE_DRILLS, POLITICAL_COMBO_DRILLS } = await import('../dist/esm/index.js');
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/major-question-sources.json'), 'utf8'));
  const fresh = ledger.items.filter((row) => row.reviewStatus === 'source-checked' && row.reviewedAt === '2026-12-09');
  assert.ok(fresh.length >= 400, `v0.0.21 本批来源记录不足 400 条，实际 ${fresh.length}`);
  assert.equal(new Set(fresh.map((row) => row.id)).size, fresh.length, 'v0.0.21 新增来源 ID 重复');
  assert.ok(fresh.every((row) => row.question?.qid && row.question?.analysis && row.question?.ans?.length === 1), '新题来源记录缺少原题答案或解析');

  const byId = new Map([
    ...IDIOM_CONTEXT_DRILLS,
    ...READING_FRAGMENT_DRILLS,
    ...ANALOGY_DRILLS,
    ...DEFINITION_DRILLS,
    ...COMMON_SENSE_DRILLS,
    ...POLITICAL_COMBO_DRILLS,
    ...CONFUSABLE_WORD_PAIRS,
  ].map((item) => [item.id, item]));
  for (const row of fresh) {
    const item = byId.get(row.id);
    assert.ok(item, `${row.id} 有来源记录但没有进入正式题库`);
    assert.ok(item.analysis?.length >= 40 || item.quickTip?.length >= 12, `${row.id} 解析过短`);
    if (item.options) {
      assert.equal(item.options.length, 4, `${row.id} 选项数量不为 4`);
      assert.equal(new Set(item.options).size, 4, `${row.id} 选项重复`);
      assert.ok(Number.isInteger(item.answerIndex) && item.answerIndex >= 0 && item.answerIndex < 4, `${row.id} 答案位置非法`);
    }
  }
  assert.ok(READING_FRAGMENT_DRILLS.length >= 413, `片段阅读扩充未落库：${READING_FRAGMENT_DRILLS.length}`);
  assert.ok(DEFINITION_DRILLS.length >= 600, `定义判断扩充未落库：${DEFINITION_DRILLS.length}`);
  assert.ok(COMMON_SENSE_DRILLS.length >= 1075, `常识判断扩充未落库：${COMMON_SENSE_DRILLS.length}`);
  assert.ok(POLITICAL_COMBO_DRILLS.length >= 200, `政治组合判断存量被覆盖：${POLITICAL_COMBO_DRILLS.length}`);
  assert.ok(CONFUSABLE_WORD_PAIRS.length >= 541, `易混词辨析扩充未落库：${CONFUSABLE_WORD_PAIRS.length}`);
});

test('内容样板：200 个新词具有释义、搭配、辨析、例句和逐词来源', () => {
  const samples = IDIOM_LIBRARY.filter((entry) => entry.id.startsWith('sample_word_'));
  assert.equal(samples.length, 200);
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/sample-word-sources.json'), 'utf8'));
  assert.equal(ledger.length, 208, '200 个新词及 8 个辨析补充词目');
  for (const source of ledger) {
    assert.equal(source.sha256, createHash('sha256').update(source.definition).digest('hex'), source.word);
  }
  for (const entry of samples) {
    assert.ok(entry.explanation.length >= 12, entry.word);
    assert.ok(entry.collocation && entry.distinction && entry.exampleSentence, entry.word);
    assert.ok(entry.exampleSentence.includes(entry.word), entry.word);
    assert.equal(entry.review?.status, 'reviewed', entry.word);
    assert.ok(entry.review.checks.includes('meaning') && entry.review.checks.includes('usage'), entry.word);
    assert.ok(getVerbalWordFrequency(entry.word)?.questionCount >= 3, entry.word);
    const source = ledger.find((row) => row.word === entry.word);
    assert.ok(source && source.status === 200 && source.definition.trim().length > 0, entry.word);
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
    assert.equal(source.sha256, createHash('sha256').update(source.definition).digest('hex'), entry.word);
    assert.equal(entry.sourceRefs[0].url, source.url, entry.word);
  }
  assert.equal(new Set(IDIOM_LIBRARY.map((entry) => entry.id)).size, IDIOM_LIBRARY.length);
  assert.equal(new Set(IDIOM_LIBRARY.map((entry) => entry.word)).size, IDIOM_LIBRARY.length);
});

test('内容样板：100 道逻辑填空的线索、四项判据、辨析和审核记录齐全', () => {
  const samples = allDrills().filter((drill) => drill.id.startsWith('sample_ctx_'));
  assert.equal(samples.length, 100);
  for (const drill of samples) {
    assert.equal(drill.tag, '首批精编');
    assert.equal(drill.sourceRef?.kind, 'curated');
    assert.equal(drill.review?.status, 'reviewed');
    assert.ok(drill.review.checks.includes('uniqueness') && drill.review.checks.includes('analysis'));
    assert.equal(drill.optionAudit?.length, 4);
    assert.ok(drill.optionAudit.every((reason) => reason.length >= 15), drill.id);
    assert.ok(drill.contextClues?.length >= 2, drill.id);
    assert.ok(drill.contextClues.every((clue) => drill.sentence.includes(clue)), drill.id);
    assert.ok(drill.similarWords?.length >= 2, drill.id);
    for (const word of drill.similarWords) {
      assert.ok(drill.similarWords.every((other) => word.diff.includes(other.word)), `${drill.id} 的辨析必须对应本题列出的两个词`);
    }
    assert.deepEqual(getSimilarWordsForDrill(drill).comparisons.map((word) => word.word), drill.similarWords.map((word) => word.word), `${drill.id} 不应自动追加比较对象不同的词典辨析`);
    assert.ok(drill.analysis.length >= 60, drill.id);
    assert.ok(drill.options.every((option) => option.split(/\s+/).length === drill.sentence.split('______').length - 1), drill.id);
    const snapshot = idiomDrillToPracticeQuestion(drill);
    assert.ok(snapshot.explanation.includes(drill.review.revision), drill.id);
    assert.ok(drill.optionAudit.every((reason) => snapshot.explanation.includes(reason)), drill.id);
  }
  assert.equal(buildIdiomContextBatch('首批精编', 100).length, 100);
});

test('各科样板与20组辨析：来源、逐项依据和正常组卷可达', async () => {
  const { READING_FRAGMENT_DRILLS, ANALOGY_DRILLS, DEFINITION_DRILLS, COMMON_SENSE_DRILLS, POLITICAL_COMBO_DRILLS, buildAnalogyBatch, buildDefinitionBatch, buildCommonSenseBatch } = await import('../dist/esm/index.js');
  for (const [items, prefix, count] of [
    [READING_FRAGMENT_DRILLS, 'sample_read_', 4], [ANALOGY_DRILLS, 'sample_analogy_', 4],
    [DEFINITION_DRILLS, 'sample_definition_', 4], [COMMON_SENSE_DRILLS, 'sample_common_', 6],
    [POLITICAL_COMBO_DRILLS, 'sample_political_', 4],
  ]) {
    const samples = items.filter((item) => item.id.startsWith(prefix));
    assert.equal(samples.length, count, prefix);
    for (const item of samples) {
      assert.equal(item.review?.status, 'reviewed', item.id);
      assert.ok(item.analysis.length >= 60, item.id);
      assert.ok(item.sourceRefs?.length > 0 || item.sourceCardIds?.length > 0, item.id);
    }
  }
  const pairs = CONFUSABLE_WORD_PAIRS.filter((pair) => pair.id.startsWith('sample_pair_'));
  assert.match(COMMON_SENSE_DRILLS.find((item) => item.id === 'cs_phil_20').rule, /PDF第16页/, '适度原则在该版PDF第16页，书内页码为11');
  for (const item of COMMON_SENSE_DRILLS.filter((item) => item.id.startsWith('sample_common_'))) {
    assert.match(item.rule, /PDF第.+页（讲义第.+页）/, item.id);
  }
  assert.equal(new Set(CONFUSABLE_WORD_PAIRS.map((pair) => [pair.left, pair.right].sort().join('|'))).size, CONFUSABLE_WORD_PAIRS.length, '相同词对反转顺序也只计一组');
  const sourceWords = new Set(JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/sample-word-sources.json'), 'utf8')).map((source) => source.word));
  assert.equal(pairs.length, 20);
  for (const pair of pairs) {
    assert.equal(pair.review?.status, 'reviewed');
    assert.ok(pair.leftNote && pair.rightNote && pair.quickTip);
    assert.ok(sourceWords.has(pair.left) && sourceWords.has(pair.right), pair.id);
    assert.equal(pair.quizEnabled, false, '新增辨析先按阅读验收，不因有例句便自动生成二选一');
  }
  assert.equal(buildAnalogyBatch(ANALOGY_DRILLS.length, 'all').length, ANALOGY_DRILLS.length - ANALOGY_DRILLS.filter((item) => item.review?.status === 'pending').length);
  assert.equal(buildDefinitionBatch(DEFINITION_DRILLS.length).length, DEFINITION_DRILLS.length);
  assert.equal(buildCommonSenseBatch('all', COMMON_SENSE_DRILLS.length).length, COMMON_SENSE_DRILLS.length);
});

test('审核修订：交叠用法保留阅读，参考答案待核题不进入正式组卷', async () => {
  const { PENDING_IDIOM_CONTEXT_DRILLS, summarizeContentReviews } = await import('../dist/esm/index.js');
  for (const id of ['cf_10', 'cf_39', 'cf_43', 'cf_46']) {
    assert.equal(CONFUSABLE_WORD_PAIRS.find((pair) => pair.id === id)?.quizEnabled, false, id);
  }
  assert.equal(PENDING_IDIOM_CONTEXT_DRILLS.length, 20);
  assert.ok(PENDING_IDIOM_CONTEXT_DRILLS.every((drill) => drill.review.status === 'pending'));
  const activeIds = new Set(buildIdiomContextBatch('all', 9999).map((drill) => drill.id));
  assert.ok(PENDING_IDIOM_CONTEXT_DRILLS.every((drill) => !activeIds.has(drill.id)));

  const { ANALOGY_DRILLS, PENDING_ANALOGY_DRILLS, PRACTICE_ANALOGY_DRILLS, buildAnalogyBatch } = await import('../dist/esm/index.js');
  assert.equal(PENDING_ANALOGY_DRILLS.length, 18);
  assert.ok(PENDING_ANALOGY_DRILLS.every((drill) => drill.review?.status === 'pending'));
  assert.equal(PRACTICE_ANALOGY_DRILLS.length, ANALOGY_DRILLS.length - PENDING_ANALOGY_DRILLS.length);
  assert.ok(PRACTICE_ANALOGY_DRILLS.every((drill) => drill.review?.status !== 'pending'));
  const activeAnalogyIds = new Set(buildAnalogyBatch(9999, 'all').map((question) => question.id));
  assert.ok(PENDING_ANALOGY_DRILLS.every((drill) => !activeAnalogyIds.has(drill.id)));
  assert.equal(activeAnalogyIds.size, PRACTICE_ANALOGY_DRILLS.length);

  assert.deepEqual(summarizeContentReviews([
    { review: { status: 'reviewed' } }, { review: { status: 'pending' } }, {},
  ]), { total: 3, reviewed: 1, pending: 1, unreviewed: 1 });
});

test('v0.0.22 类比复核：逐题来源、转录清理、存疑隔离与错题来源保留', async () => {
  const { ANALOGY_DRILLS, buildAnalogyBatch } = await import('../dist/esm/index.js');
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v022-analogy-review.json'), 'utf8'));
  const provided = ANALOGY_DRILLS.filter(item => item.id.startsWith('provided_'));
  assert.equal(ledger.items.length, 62);
  assert.equal(new Set(ledger.items.map(item => item.id)).size, 62);
  assert.equal(provided.filter(item => item.review?.status === 'reviewed').length, 44);
  assert.equal(PRACTICE_ANALOGY_DRILLS.length, 523);
  const newlyAuthored = PRACTICE_ANALOGY_DRILLS.filter(item => item.id.startsWith('v023_analogy_'));
  assert.equal(newlyAuthored.length, 15);
  assert.ok(newlyAuthored.every(item => item.analysis.length >= 48 && item.sourceRef?.kind === 'curated' && item.options.every(option => item.analysis.includes(option.split('∶')[0]))));
  for (const item of provided) {
    const row = ledger.items.find(row => row.id === item.id);
    assert.ok(row, item.id);
    assert.equal(row.status, item.review.status, item.id);
    assert.equal(row.answer, item.options[item.answerIndex], item.id);
    assert.match(row.pdfSha256, /^[a-f0-9]{64}$/);
    assert.ok(row.questionPages.length && row.analysisPages.length, item.id);
    assert.ok(row.reason.length >= 20, item.id);
    assert.match(item.sourceRef.pages, /PDF第\d/);
    assert.ok(!/公众号|免费分享|[ABCD]、[ABCD]|对比[ABCD]/.test(JSON.stringify([item.stem, item.options, item.analysis])), item.id);
    if (item.review.status === 'reviewed') {
      assert.ok(item.review.checks.includes('uniqueness') && item.review.checks.includes('analysis'), item.id);
      assert.ok(item.sourceRefs?.some(source => source.location.includes('PDF第')), item.id);
    }
  }
  for (const id of ['provided_analogy_53', 'provided_analogy_55', 'provided_analogy2_25', 'provided_analogy2_33', 'provided_analogy2_36', 'provided_analogy2_39']) {
    assert.ok(PENDING_ANALOGY_DRILLS.some(item => item.id === id), id);
  }
  for (const question of buildAnalogyBatch(9999)) {
    const item = ANALOGY_DRILLS.find(item => item.id === question.id);
    if (item.sourceRef) {
      assert.ok(question.explanation.includes(item.sourceRef.label), item.id);
      assert.ok(question.explanation.includes(item.sourceRef.pages), item.id);
    }
    for (const option of question.options) {
      assert.equal(gradeAnswer(question, option.id).correct, option.label === item.options[item.answerIndex], item.id);
    }
  }
});

test('v0.0.22 言语精编：词义证据、四项判据和对照辨析随重排及快照保留', () => {
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v022-verbal-review.json'), 'utf8'));
  for (const source of ledger.sources) {
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
    for (const entry of source.entries ?? []) {
      assert.equal(entry.sha256, createHash('sha256').update(JSON.stringify(entry.definitions)).digest('hex'), entry.word);
      assert.ok(entry.definitions.every(definition => definition.trim()), entry.word);
    }
  }
  const fresh = IDIOM_CONTEXT_DRILLS.filter(item => item.id.startsWith('quality_ctx_'));
  assert.equal(fresh.length, 24);
  const batch = buildIdiomContextBatch('语境精练', 99);
  assert.equal(batch.length, IDIOM_CONTEXT_DRILLS.filter(item => item.tag === '语境精练').length);
  for (const item of fresh) {
    assert.equal(item.review?.status, 'reviewed', item.id);
    assert.equal(item.sourceRef?.kind, 'curated', item.id);
    assert.match(item.sourceRef?.note, /原创/);
    const row = ledger.items.find(row => row.id === item.id);
    assert.ok(row, item.id);
    assert.equal(row.answer, item.options[item.answerIndex], item.id);
    assert.equal(row.status, item.review.status, item.id);
    assert.deepEqual(row.comparisons.map(comparison => comparison.word), item.similarWords.map(comparison => comparison.word), item.id);
    for (const comparison of row.comparisons) {
      assert.ok(comparison.evidence.some(evidence => ledger.sources.some(source => source.id === evidence.sourceId && source.entries?.some(entry => entry.word === comparison.word))), item.id);
    }
    assert.ok(item.contextClues.length >= 2 && item.contextClues.every(clue => item.sentence.includes(clue)), item.id);
    assert.equal(item.optionAudit.length, 4, item.id);
    assert.ok(item.optionAudit.every(reason => reason.length >= 25), item.id);
    assert.equal(item.comparisonMode, 'curated', item.id);
    assert.equal(item.similarWords.length, 2, item.id);
    for (const comparison of item.similarWords) {
      assert.ok(item.similarWords.every(other => comparison.diff.includes(other.word)), item.id);
      assert.ok(item.options.some(option => option.split(/\s+/).includes(comparison.word)), item.id);
    }
    const shuffled = batch.find(question => question.id === item.id);
    assert.equal(shuffled.options[shuffled.answerIndex], item.options[item.answerIndex], item.id);
    shuffled.options.forEach((option, index) => assert.equal(shuffled.optionAudit[index], item.optionAudit[item.options.indexOf(option)], item.id));
    const snapshot = idiomDrillToPracticeQuestion(shuffled);
    assert.ok(shuffled.optionAudit.every(reason => snapshot.explanation.includes(reason)), item.id);
    assert.ok(snapshot.explanation.includes(item.review.revision), item.id);
    assert.deepEqual(getSimilarWordsForDrill(item).comparisons.map(word => word.word), item.similarWords.map(word => word.word));
  }
  const pairs = CONFUSABLE_WORD_PAIRS.filter(pair => pair.id.startsWith('quality_pair_'));
  assert.equal(pairs.length, 12);
  for (const pair of pairs) {
    assert.equal(pair.quizEnabled, false, pair.id);
    assert.equal(pair.review?.status, 'reviewed', pair.id);
    assert.ok(pair.leftNote.length >= 10 && pair.rightNote.length >= 10 && pair.quickTip.length >= 30, pair.id);
    assert.ok(pair.miniExample.includes(pair.left) && pair.miniExample.includes(pair.right), pair.id);
    assert.ok(pair.sourceRefs?.length, pair.id);
  }
});

test('v0.0.22 跨科审核：讲义页码、法条依据和组合判断逐项一致', async () => {
  const { COMMON_SENSE_DRILLS, POLITICAL_COMBO_DRILLS, buildCommonSenseBatch, buildPoliticalComboBatch, politicalComboToPracticeQuestion } = await import('../dist/esm/index.js');
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v022-subject-review.json'), 'utf8'));
  const fresh = [...COMMON_SENSE_DRILLS, ...POLITICAL_COMBO_DRILLS].filter(item => item.id.startsWith('quality_common_') || item.id.startsWith('quality_political_'));
  assert.equal(fresh.filter(item => item.id.startsWith('quality_common_')).length, 8);
  assert.equal(fresh.filter(item => item.id.startsWith('quality_political_')).length, 4);
  assert.equal(ledger.items.length, fresh.length);
  for (const source of ledger.sources) {
    assert.match(source.sha256, /^[a-f0-9]{64}$/);
    for (const excerpt of source.excerpts) {
      assert.equal(excerpt.sha256, createHash('sha256').update(excerpt.text).digest('hex'), source.id);
      assert.ok(excerpt.location.length > 0 && excerpt.text.length > 10, source.id);
    }
  }
  for (const item of fresh) {
    const row = ledger.items.find(row => row.id === item.id);
    assert.ok(row && row.reason.length >= 25, item.id);
    assert.equal(row.answer, item.options[item.answerIndex], item.id);
    assert.equal(item.review?.status, 'reviewed', item.id);
    assert.ok(item.review.checks.includes('uniqueness') && item.review.checks.includes('analysis'), item.id);
    assert.ok(row.evidence.length >= 2 && row.evidence.every(evidence => ledger.sources.some(source => source.id === evidence.sourceId && source.excerpts.some(excerpt => excerpt.location === evidence.location))), item.id);
    assert.equal(new Set(item.options).size, 4, item.id);
    assert.ok(item.sourceRefs?.some(source => source.location?.includes('PDF第')), item.id);
    assert.ok(item.sourceRefs?.some(source => source.url?.startsWith('https://')), item.id);
    if (item.statements) {
      assert.ok(item.statements.every(statement => statement.reason.length >= 25), item.id);
      const question = politicalComboToPracticeQuestion(item);
      assert.ok(gradeAnswer(question, question.options[item.answerIndex].id).correct, item.id);
    }
  }
  assert.equal(buildCommonSenseBatch('all', 9999).filter(item => item.id.startsWith('quality_common_')).length, 8);
  assert.equal(buildPoliticalComboBatch(9999).filter(item => item.id.startsWith('quality_political_')).length, 4);
});

test('十年言语语料：年份、题目去重、来源文件指纹与模块题序完整', () => {
  const corpus = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/verbal-corpus.json'), 'utf8'));
  const papers = new Map(corpus.papers.map((paper) => [paper.id, paper]));
  assert.deepEqual([...new Set(corpus.papers.map((paper) => paper.year))].sort(), Array.from({ length: 10 }, (_, index) => 2017 + index));
  assert.equal(new Set(corpus.questions.map((question) => question.id)).size, corpus.questions.length);
  assert.equal(VERBAL_CORPUS_META.uniqueQuestions, corpus.questions.length);
  assert.equal(VERBAL_CORPUS_META.paperCount, corpus.papers.length);
  assert.ok(corpus.questions.length > 1500, '统计语料需要覆盖国考与各地省考');
  for (const paper of corpus.papers) {
    assert.match(paper.gitBlobSha, /^[a-f0-9]{40}$/);
    assert.match(paper.sourceUrl, /^https:\/\/github.com\//);
  }
  for (const question of corpus.questions) {
    // 多空题可能只用三个词排列组合出四项，去重词形数不等于选项数。
    assert.ok(question.words.length >= 2);
    assert.equal(new Set(question.words).size, question.words.length);
    assert.ok(!('options' in question) && !('stem' in question));
    assert.ok((question.answerWords ?? []).every((word) => question.words.includes(word)));
    for (const source of question.sources) {
      assert.ok(papers.has(source.paperId));
      assert.ok(Number.isInteger(source.order) && source.order > 0);
      assert.ok(source.qid);
      assert.ok(source.answerWords === null || (source.answerWords.length > 0 && source.answerWords.every(word => question.words.includes(word))));
    }
  }
  execFileSync(process.execPath, ['scripts/build-verbal-corpus.mjs', '--check'], { cwd: REPO_DIR, stdio: 'pipe' });
});

test('国考词频按卷面来源重算，年度与参考答案不混入省考', () => {
  const corpus = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/verbal-corpus.json'), 'utf8'));
  const nationalPapers = new Map(corpus.papers.filter(paper => paper.region === '国考').map(paper => [paper.id, paper.year]));
  const evidenceDir = path.join(REPO_DIR, 'apps/web/src/data');
  const evidence = Object.assign({}, ...Array.from({ length: 8 }, (_, index) => JSON.parse(fs.readFileSync(path.join(evidenceDir, `verbalFrequencyEvidence${index}.json`), 'utf8'))));
  const expected = new Map();
  for (const question of corpus.questions) {
    const sources = question.sources.filter(source => nationalPapers.has(source.paperId));
    if (!sources.length) continue;
    const answer = sources[0].answerWords;
    const unanimous = answer && sources.every(source => JSON.stringify(source.answerWords) === JSON.stringify(answer));
    const years = new Set(sources.map(source => nationalPapers.get(source.paperId)));
    for (const word of question.words) {
      const row = expected.get(word) ?? { questionCount: 0, answerCount: 0, years: {} };
      row.questionCount++;
      if (unanimous && answer.includes(word)) row.answerCount++;
      for (const year of years) row.years[year] = (row.years[year] ?? 0) + 1;
      expected.set(word, row);
    }
  }
  for (const row of VERBAL_WORD_FREQUENCIES) {
    const national = expected.get(row.word);
    assert.equal(row.nationalCount, national?.questionCount ?? 0, row.word);
    assert.equal(row.nationalAnswerCount, national?.answerCount ?? 0, row.word);
    assert.deepEqual(evidence[row.word].national?.byYear, national?.years, row.word);
    assert.ok((evidence[row.word].national?.examples ?? []).every(source => nationalPapers.has(source.paperId)), row.word);
  }
  assert.ok(VERBAL_WORD_FREQUENCIES.some(row => row.answerCount > row.nationalAnswerCount && row.nationalCount > 0));
});

test('v0.0.23 判断新增资源：参考答案可回指，专项组卷包含加强与削弱新题', async () => {
  const { generateLogicReasoningBatch } = await import('../dist/esm/index.js');
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v023-question-sources.json'), 'utf8'));
  const originals = new Map(ledger.items.map(row => [row.id, row.question]));
  const fresh = generateLogicReasoningBatch(150, 'argument').filter(item => item.id.startsWith('v023_arg_'));
  assert.equal(new Set(fresh.map(item => item.id.split('_lg_')[0])).size, 35);
  assert.ok(fresh.some(item => item.subTypeLabel.includes('加强')) && fresh.some(item => item.subTypeLabel.includes('削弱')));
  for (const item of fresh) {
    const original = originals.get(item.id.split('_lg_')[0]);
    const answer = original.opts.find(option => option.k === original.ans[0]).t.replace(/<[^>]*>/g, '').trim();
    assert.equal(item.options.find(option => gradeAnswer(item, option.id).correct).label, answer, item.id);
    assert.ok(item.explanation.includes('github.com/'), item.id);
  }
});

test('资料分析固定材料：36 份原创统计表共 180 题，答案由表内数据独立验算', async () => {
  const { buildFixedDataAnalysisSet, FIXED_DATA_ANALYSIS_MATERIALS } = await import('../dist/esm/index.js');
  assert.equal(FIXED_DATA_ANALYSIS_MATERIALS.length, 36);
  const ids = new Set();
  for (const material of FIXED_DATA_ANALYSIS_MATERIALS) {
    const set = buildFixedDataAnalysisSet(material.id);
    assert.match(set.sourceStyle, /模拟统计/);
    assert.equal(set.questions.length, 5);
    const [[, lastTotal, thisTotal], [, lastA, thisA], [, lastB, thisB]] = set.materialTable.rows.map(row => row.map((value, index) => index ? Number(value) : value));
    const pct = (value, unit) => `${value.toFixed(1)}${unit}`;
    const answers = [
      `${thisA - lastA}${material.unit}`,
      pct((thisB / lastB - 1) * 100, '%'),
      pct(thisA / thisTotal * 100, '%'),
      pct((thisB / thisTotal - lastB / lastTotal) * 100, ' 个百分点'),
      pct((thisTotal / lastTotal - 1) * 100, '%'),
    ];
    for (const [index, item] of set.questions.entries()) {
      assert.ok(!ids.has(item.id));
      ids.add(item.id);
      assert.equal(new Set(item.options.map(option => option.label)).size, 4);
      assert.equal(item.options.find(option => gradeAnswer(item, option.id).correct)?.label, answers[index], item.id);
    }
  }
  assert.equal(ids.size, 180);
  assert.equal(buildFixedDataAnalysisSet('unknown'), null);
});

test('经济题本精选：题号、答案页与逐题解析保留，正式组卷答案正确映射', async () => {
  const { COMMON_SENSE_DRILLS, buildCommonSenseBatch } = await import('../dist/esm/index.js');
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v023-economics-sources.json'), 'utf8'));
  assert.match(ledger.source.sha256, /^[a-f0-9]{64}$/);
  assert.equal(ledger.items.length, 25);
  const batch = buildCommonSenseBatch('经济', 999);
  for (const row of ledger.items) {
    const id = `v023_econ_pdf_${row.number}`;
    const drill = COMMON_SENSE_DRILLS.find(item => item.id === id);
    const question = batch.find(item => item.id === id);
    assert.ok(drill && question, id);
    assert.equal(drill.answerIndex, 'ABCD'.indexOf(row.answer), id);
    assert.ok(drill.analysis.length >= 50, id);
    assert.match(question.explanation, new RegExp(`第 ${row.number} 题.*答案 PDF 第 ${row.answerPage} 页`, 's'), id);
    assert.equal(question.options.find(option => gradeAnswer(question, option.id).correct).label, drill.options[drill.answerIndex], id);
  }
});

test('政治理论新增哲学组合：每题四项可追溯，选项组合与判定自洽', async () => {
  const { POLITICAL_COMBO_DRILLS, buildPoliticalComboBatch } = await import('../dist/esm/index.js');
  const fresh = POLITICAL_COMBO_DRILLS.filter(item => item.id.startsWith('v023_philosophy_'));
  assert.equal(fresh.length, 25);
  assert.equal(POLITICAL_COMBO_DRILLS.length, 229);
  const runtime = new Set(buildPoliticalComboBatch(POLITICAL_COMBO_DRILLS.length).map(item => item.id));
  for (const item of fresh) {
    assert.ok(runtime.has(item.id) && item.sourceRefs[0]?.location.includes('PDF 第 1 页'), item.id);
    assert.equal(new Set(item.options).size, 4, item.id);
    assert.equal(item.options[item.answerIndex], item.statements.filter(row => row.isCorrect).map(row => row.num).join(''), item.id);
    assert.ok(item.statements.every(row => row.reason.length >= 16), item.id);
  }
});

test('真题词频：同题多卷只计一次，答案频次与年份频次可独立回算', () => {
  const corpus = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/verbal-corpus.json'), 'utf8'));
  const papers = new Map(corpus.papers.map((paper) => [paper.id, paper]));
  for (const word of ['相辅相成', '相得益彰', '凝聚', '融合', '不可或缺']) {
    const containing = corpus.questions.filter((question) => question.words.includes(word));
    const frequency = getVerbalWordFrequency(word);
    assert.ok(frequency, word);
    assert.equal(frequency.questionCount, containing.length, word);
    assert.equal(frequency.answerCount, containing.filter((question) => question.answerWords?.includes(word)).length, word);
    for (const year of Array.from({ length: 10 }, (_, index) => 2017 + index)) {
      const expected = containing.filter((question) => question.sources.some((source) => papers.get(source.paperId).year === year)).length;
      assert.equal(frequency.byYear[year] ?? 0, expected, `${word} ${year}`);
    }
  }
  assert.ok(VERBAL_WORD_FREQUENCIES.length > 1000);
  assert.equal(getVerbalWordFrequency('不存在于语料的测试词'), null);
});

test('词频专项原创题：逐项判据随选项重排，线索与选词依据可以追溯', () => {
  const drills = allDrills().filter((drill) => drill.tag === '十年高频专项');
  assert.equal(drills.length, 40);
  for (const drill of drills) {
    assert.equal(drill.optionAudit.length, 4);
    assert.ok(drill.optionAudit.every((reason) => reason.length >= 18));
    assert.ok(drill.contextClues.length > 0);
    assert.equal(drill.sourceRef.kind, 'curated');
    assert.ok(drill.sourceRef.url.startsWith('https://github.com/'));
    assert.ok(drill.evidenceWords.every((word) => getVerbalWordFrequency(word)?.questionCount >= 3));
    assert.ok(drill.analysis.length >= 80);
    assert.ok(drill.similarWords?.length > 0);
    const relevantWords = new Set([...drill.options.flatMap((option) => option.split(/\s+/)), ...drill.similarWords.map((word) => word.word)]);
    assert.ok(getSimilarWordsForDrill(drill).comparisons.every((word) => relevantWords.has(word.word)), `${drill.id} 不应推荐仅同组但无关的词`);
  }
  for (const runtime of buildIdiomContextBatch('all', allDrills().length).filter((drill) => drill.optionAudit)) {
    const original = allDrills().find((drill) => drill.id === runtime.id);
    assert.equal(runtime.options[runtime.answerIndex], original.options[original.answerIndex]);
    for (let index = 0; index < 4; index += 1) {
      assert.equal(runtime.optionAudit[index], original.optionAudit[original.options.indexOf(runtime.options[index])]);
    }
  }
});

test('高频词扩充：词形去重、释义搭配和易混比较完整，新成语能进入正常记忆词库', () => {
  assert.equal(IDIOM_LIBRARY.length, 4410);
  assert.equal(HIGH_FREQ_TWO_CHAR_LEXICON.length, 160);
  assert.equal(new Set(HIGH_FREQ_TWO_CHAR_LEXICON.map((entry) => entry.word)).size, 160);
  assert.equal(CONFUSABLE_WORD_PAIRS.length, 633);
  const additions = IDIOM_LIBRARY.filter((entry) => entry.groupIndex === 74);
  assert.equal(additions.length, 30);
  for (const entry of additions) {
    assert.ok(entry.explanation.length >= 15 && entry.collocation && entry.distinction);
    assert.ok(getVerbalWordFrequency(entry.word)?.questionCount >= 3, entry.word);
  }
});

test('v0.0.23 词典扩展：1500 个可练词条有出处和逐条来源摘要', () => {
  const ledger = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v023-word-sources.json'), 'utf8'));
  const entries = new Map(IDIOM_LIBRARY.filter(word => word.id.startsWith('v023_word_')).map(word => [word.word, word]));
  const examples = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/v023-word-examples.json'), 'utf8'));
  const corpus = JSON.parse(fs.readFileSync(path.join(REPO_DIR, 'packages/core/data/verbal-corpus.json'), 'utf8'));
  assert.equal(entries.size, 1500);
  assert.equal(ledger.entries.length, entries.size);
  assert.equal(new Set(ledger.entries.map(row => row.word)).size, entries.size);
  for (const row of ledger.entries) {
    const word = entries.get(row.word);
    assert.ok(word?.sourceRefs?.[0]?.location.includes(row.originalTitle), row.word);
    assert.equal(word.sourceRefs[0].url, ledger.dictionary.url);
    const edited = IDIOM_CLARITY_OVERRIDES[row.word];
    assert.ok(edited ? word.explanation === edited.explanation : word.dictionaryExcerpts.includes(word.explanation), row.word);
    assert.ok(word.explanation.trim().length >= 8, row.word);
    assert.equal(createHash('sha256').update(JSON.stringify(word.dictionaryExcerpts)).digest('hex'), row.definitionsSha256);
    const frequency = getVerbalWordFrequency(row.word);
    assert.ok(frequency && frequency.questionCount === row.questionCount, row.word);
    assert.equal(frequency.nationalCount, row.nationalCount, row.word);
    assert.equal(frequency.answerCount, row.answerCount, row.word);
  }
  assert.equal(new Set(examples.map(row => row.word)).size, 180);
  for (const row of examples) {
    const entry = entries.get(row.word);
    assert.ok(row.phrase.includes(row.word), row.word);
    assert.ok(corpus.questions.some(question => question.answerWords?.includes(row.word) && question.sources.some(source => source.paperId === row.paperId && source.qid === row.qid)), row.word);
    assert.ok(entry.sourceRefs.some(source => source.url === row.url && source.location.includes(`第 ${row.order} 题`)), row.word);
    assert.equal(entry.exampleSentence, row.phrase, row.word);
  }
});

test('v0.0.23 语境题：题干、逐项判据、词义证据与关联辨析一起入库', () => {
  assert.equal(IDIOM_CONTEXT_DRILLS.length, CONTENT_STATS.logicFillDrills);
  assert.ok(IDIOM_CONTEXT_DRILLS.length >= 1877);
  const recalled = IDIOM_CONTEXT_DRILLS.filter(item => item.id.startsWith('major_v023_ctx_'));
  assert.equal(recalled.length, 170);
  assert.ok(recalled.every(item => item.sourceRef.kind === 'public_recollection' && item.contextClues.every(clue => item.sentence.includes(clue))));
  const drills = IDIOM_CONTEXT_DRILLS.filter(item => item.id.startsWith('v023_context_'));
  const pairs = CONFUSABLE_WORD_PAIRS.filter(item => item.id.startsWith('v023_pair_'));
  assert.ok(drills.length >= 30);
  assert.equal(drills.length, pairs.length);
  const linkedPairs = CONFUSABLE_WORD_PAIRS.filter(item => item.id.startsWith('v023_linked_pair_'));
  assert.equal(linkedPairs.length, 50);
  for (const pair of linkedPairs) {
    const [leftExample, rightExample] = pair.miniExample.split('\n');
    assert.ok(leftExample.includes(pair.left) && rightExample.includes(pair.right), pair.id);
    assert.ok(IDIOM_CONTEXT_DRILLS.some(drill => drill.id === pair.relatedQuestionId && drill.options.includes(pair.left) && drill.options.includes(pair.right)), pair.id);
  }
  const stems = new Set(IDIOM_CONTEXT_DRILLS.filter(item => !item.id.startsWith('v023_context_')).map(item => normalizeStem(item.sentence)));
  for (const drill of drills) {
    assert.equal(new Set(drill.options).size, 4, drill.id);
    assert.equal(drill.sentence.split('______').length, 2, drill.id);
    assert.equal(drill.optionAudit.length, 4, drill.id);
    const stem = normalizeStem(drill.sentence);
    assert.ok(!stems.has(stem), drill.id);
    stems.add(stem);
    const pair = pairs.find(item => item.id === drill.id.replace('context', 'pair'));
    assert.ok(pair && pair.sourceRefs.length === 2, drill.id);
    assert.equal(pair.left, drill.options[drill.answerIndex], drill.id);
    assert.ok(drill.similarWords.some(word => word.word === pair.right), drill.id);
    assert.ok(pair.miniExample.includes(pair.right) && pair.miniExample.includes(pair.left), drill.id);
  }
  function normalizeStem(sentence) {
    return sentence.normalize('NFKC').replace(/[^\p{Script=Han}\d]/gu, '');
  }
});

/** 全库：IDIOM_CONTEXT_DRILLS 已在内部合并了 IDIOM_CONTEXT_DRILLS_MORE（入口只导出前者）。 */
function allDrills() {
  return IDIOM_CONTEXT_DRILLS;
}

/** 题干前 40 字做去重 key：去掉空白与标点，避免「同一批题换个说法再上一遍」。 */
export function stemKey(sentence) {
  return String(sentence)
    .replace(/[\s　]/g, '')
    .replace(/[，。、；：？！“”‘’（）《》【】…—\-~`'".,;:?!()[\]]/g, '')
    .trim();
}

/**
 * 纯判定：sourceTag 是否符合「年份 安徽省考（网友回忆版）Q题号」。
 * 口径来源：五套卷 PDF 正文标题均为「（网友回忆版）」，2026 那份仅文件名漏标。
 * 不允许出现「真题」「官方」这类把回忆版说成原卷的措辞。
 * @param {string} tag
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkSourceTag(tag) {
  const text = String(tag ?? '');
  const m = text.match(/^(20\d{2}) 安徽省考（网友回忆版）Q(\d+)$/);
  if (!m) {
    return {
      ok: false,
      reason: `sourceTag 格式应为「YYYY 安徽省考（网友回忆版）QNN」，实际：${text}`,
    };
  }
  const year = Number(m[1]);
  if (year < 2022 || year > 2026) {
    return { ok: false, reason: `年份 ${year} 不在 2022–2026 范围内：${text}` };
  }
  for (const banned of ['真题', '官方', '原卷', '权威']) {
    if (text.includes(banned)) {
      return { ok: false, reason: `sourceTag 不得含「${banned}」（会把回忆版说成原卷）：${text}` };
    }
  }
  return { ok: true, reason: '' };
}

/**
 * 纯判定：四个选项必须 trim 后非空且互不相同。
 * 语句排序题的选项是「①④②③」这类序列，字符串去重恰好够用。
 * @param {string[]} options
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkOptions(options) {
  if (!Array.isArray(options) || options.length !== 4) {
    return { ok: false, reason: `必须是 4 个选项，实际 ${Array.isArray(options) ? options.length : '非数组'}` };
  }
  const trimmed = options.map((o) => String(o ?? '').trim());
  for (let i = 0; i < trimmed.length; i += 1) {
    if (!trimmed[i]) return { ok: false, reason: `第 ${i + 1} 个选项为空` };
  }
  if (new Set(trimmed).size !== 4) {
    return { ok: false, reason: `选项有重复：${trimmed.join(' / ')}` };
  }
  return { ok: true, reason: '' };
}

test('内容断言 1：安徽真题的 sourceTag 必须可核验（年份+回忆版+题号）', () => {
  const anhui = allDrills().filter((d) => d.tag === '安徽真题');
  assert.ok(anhui.length > 0, '没有标记为安徽真题的题，断言失去意义');
  const bad = [];
  for (const d of anhui) {
    if (!d.sourceTag) {
      bad.push(`${d.id}：缺 sourceTag`);
      continue;
    }
    const r = checkSourceTag(d.sourceTag);
    if (!r.ok) bad.push(`${d.id}：${r.reason}`);
  }
  assert.deepEqual(
    bad,
    [],
    `这些 sourceTag 不可核验或措辞把回忆版说成原卷：\n  ${bad.join('\n  ')}`,
  );
});

test('反向夹具：sourceTag 违规写法必须被判出来', () => {
  // 缺「网友回忆版」
  assert.equal(checkSourceTag('2026 安徽省考 Q46').ok, false);
  // 带过程性描述（本轮刚清掉的那种）
  assert.equal(checkSourceTag('2026 安徽省考 Q46（已逐题核对）').ok, false);
  // 把回忆版说成原卷
  assert.equal(checkSourceTag('2026 安徽省考（真题）Q46').ok, false);
  assert.equal(checkSourceTag('2026 安徽省考（官方原卷）Q46').ok, false);
  // 年份越界
  assert.equal(checkSourceTag('2019 安徽省考（网友回忆版）Q46').ok, false);
  assert.equal(checkSourceTag('2027 安徽省考（网友回忆版）Q46').ok, false);
  // 缺题号
  assert.equal(checkSourceTag('2026 安徽省考（网友回忆版）').ok, false);
  // 空值
  assert.equal(checkSourceTag(undefined).ok, false);
  // 正确写法放行
  assert.equal(checkSourceTag('2026 安徽省考（网友回忆版）Q46').ok, true);
  assert.equal(checkSourceTag('2022 安徽省考（网友回忆版）Q16').ok, true);
});

test('内容断言 2：全库题干唯一（不许把同一批题换个说法再上一遍）', () => {
  const seen = new Map();
  const dup = [];
  for (const d of allDrills()) {
    const key = stemKey(d.sentence);
    if (seen.has(key)) {
      dup.push(`${d.id} 与 ${seen.get(key)} 题干前 40 字相同`);
    } else {
      seen.set(key, d.id);
    }
  }
  assert.deepEqual(dup, [], `题干重复：\n  ${dup.join('\n  ')}`);
});

test('反向夹具：题干去重 key 必须忽略空白与标点差异', () => {
  // 只差标点/空白 → 必须视为同一题
  assert.equal(stemKey('中国有着悠久灿烂的文明，同时开创了'), stemKey('中国有着悠久灿烂的文明 同时开创了'));
  assert.equal(stemKey('未来，数字科技将会持续'), stemKey('未来数字科技将会持续'));
  // 真正不同的题干 → 必须不同
  assert.notEqual(stemKey('中国有着悠久灿烂的文明'), stemKey('《永乐大典》成书于明永乐六年'));
  // 完整规范化题干作为唯一键，避免同一材料的不同题被错误合并。
  const a = '甲'.repeat(40) + '乙';
  const b = '甲'.repeat(40) + '丙';
  assert.notEqual(stemKey(a), stemKey(b));
});

test('内容断言 3：四个选项必须非空且互不相同', () => {
  const bad = [];
  for (const d of allDrills()) {
    const r = checkOptions(d.options);
    if (!r.ok) bad.push(`${d.id}：${r.reason}`);
  }
  assert.deepEqual(bad, [], `选项不自洽：\n  ${bad.join('\n  ')}`);

  // 高频词辨析批次必须带可追溯的资料引用与逐项排除判据，避免只增加一组
  // “看词义就能蒙”的题，却没有留下教研复核所需的证据链。
  const highFrequency = allDrills().filter((d) => d.tag === '高频词辨析');
  assert.equal(highFrequency.length, 24, '高频词辨析首批应有 24 题');
  for (const d of highFrequency) {
    assert.equal(d.answerIndex, 0, `${d.id} 静态正确项应放在 options[0]，组卷时再打乱`);
    assert.equal(d.sourceRef?.kind, 'provided_handout', `${d.id} 缺少用户资料引用类型`);
    assert.ok(d.sourceRef?.label && d.sourceRef.pages, `${d.id} 缺少资料名称或页码`);
    assert.ok(d.skill, `${d.id} 缺少考查维度`);
    assert.ok(Array.isArray(d.optionAudit) && d.optionAudit.length === 4, `${d.id} 缺少四项排除判据`);
    assert.ok(d.optionAudit.every((item) => String(item).trim().length >= 8), `${d.id} 存在过短的选项判据`);
    assert.ok(d.analysis.length >= 80, `${d.id} 解析过短，无法支撑逐项复盘`);
    assert.ok((d.similarWords?.length ?? 0) > 0, `${d.id} 缺少易混词辨析卡`);
  }
});

test('反向夹具：选项为空/重复/数量不对必须被判出来', () => {
  assert.equal(checkOptions(['甲', '乙', '丙', '丁']).ok, true);
  // 语句排序题的序列选项（真实形态）必须放行
  assert.equal(checkOptions(['①④②③', '②①④③', '③②①④', '④③②①']).ok, true);
  // 数量不对
  assert.equal(checkOptions(['甲', '乙', '丙']).ok, false);
  assert.equal(checkOptions(['甲', '乙', '丙', '丁', '戊']).ok, false);
  assert.equal(checkOptions(null).ok, false);
  // 有空选项（含只有空白的）
  assert.equal(checkOptions(['甲', '  ', '丙', '丁']).ok, false);
  assert.equal(checkOptions(['甲', '乙', '丙', '']).ok, false);
  // 重复
  assert.equal(checkOptions(['甲', '乙', '甲', '丁']).ok, false);
  // trim 后相同也算重复
  assert.equal(checkOptions(['甲', ' 甲 ', '丙', '丁']).ok, false);
});

test('内容断言 4：组卷后答案位置必须真的被打散（不能蒙 A 就全对）', () => {
  // 静态数据里答案统一在 options[0] 是**有意的**（便于追溯原卷字母，见
  // idiomContextDrills.ts 文件头注释），所以不能拿静态 answerIndex 分布当约束。
  // 真正的风险在渲染层：buildIdiomContextBatch 必须打乱选项并重算 answerIndex。
  // 这条断言量的是「用户实际看到的分布」。
  const batch = buildIdiomContextBatch('安徽真题', 50);
  assert.equal(batch.length, 30, '应取满 30 道正式题，20 道待核参考题另存');
  const counts = [0, 0, 0, 0];
  for (const d of batch) {
    assert.ok(
      Number.isInteger(d.answerIndex) && d.answerIndex >= 0 && d.answerIndex < 4,
      `${d.id} 组卷后 answerIndex 越界：${d.answerIndex}`,
    );
    counts[d.answerIndex] += 1;
  }
  // 50 道 ÷ 4 位 ≈ 12/13；「每位 ≥2」对未来的 15 道片段阅读也成立（15÷4≈4）。
  for (let i = 0; i < 4; i += 1) {
    assert.ok(
      counts[i] >= 2,
      `组卷后答案位置 ${'ABCD'[i]} 只有 ${counts[i]} 道（全部计数：${counts.join('/')}）。` +
        '选项没打散就等于「蒙同一个字母就能对」。',
    );
  }
});

test('反向夹具：打乱机制失效（退化成原顺序）时必须被判出来', () => {
  // 模拟「buildIdiomContextBatch 不再打乱」：直接用静态数据当组卷结果。
  // 此时答案全在 A，断言 4 的口径必然判失败——证明这条守卫真的在防「打乱失效」。
  const staticAnhui = allDrills().filter((d) => d.tag === '安徽真题');
  const counts = [0, 0, 0, 0];
  for (const d of staticAnhui) counts[d.answerIndex] += 1;
  assert.ok(
    counts[1] < 2 && counts[2] < 2 && counts[3] < 2,
    `静态数据本就全在 A 位（${counts.join('/')}），所以「打乱失效」会让断言 4 红——守卫有效`,
  );
  // 同时确认：静态数据确实全在 A（这是设计，不是 bug）
  assert.equal(counts[0], staticAnhui.length, '静态数据应全部 answerIndex=0（便于追溯原卷）');
});

test('内容断言 5（守护）：CONTENT_STATS.anhuiDrills 必须等于安徽真题实际条数', () => {
  // 这是现有唯一能挡住「改了数字没加题」的守卫，本轮靠它兜住过一次。
  // 新增题库时必须同步加对应断言，否则新数组就是零覆盖。
  assert.equal(
    CONTENT_STATS.anhuiDrills,
    allDrills().filter((d) => d.tag === '安徽真题').length,
    'CONTENT_STATS.anhuiDrills 与实际安徽真题条数不一致：改数字没加题，或加了题没改数字',
  );
});

test('内容断言 6（守护）：安徽真题条数与文件数一致，来源 PDF 存在', () => {
  // 把「来源标注不是机制」变成机制：断言考情分析/ 下真有对应年份的 PDF，
  // 且文件名带「网友回忆版」（2026 那份是例外，正文可证，故单独放行并注明）。
  const dir = path.join(REPO_DIR, '..', '考情分析');
  if (!fs.existsSync(dir)) {
    // 仓库外目录不存在时不阻塞门禁（不同机器检出位置不同），但要留下痕迹
    assert.ok(true, '考情分析/ 不在本机，跳过 PDF 存在性检查');
    return;
  }
  const files = fs.readdirSync(dir);
  const years = new Set(
    allDrills()
      .filter((d) => d.tag === '安徽真题')
      .map((d) => Number(String(d.sourceTag ?? '').slice(0, 4)))
      .filter((y) => Number.isInteger(y) && y > 0),
  );
  const missing = [];
  for (const y of years) {
    const hit = files.some((f) => f.includes(String(y)) && f.endsWith('.pdf'));
    if (!hit) missing.push(String(y));
  }
  assert.deepEqual(missing, [], `这些年份的安徽卷 PDF 在考情分析/ 下找不到：${missing.join(', ')}`);
});

// 逻辑填空错题必须能被「重练」：ReviewPage 的重练队列只收带 questionSnapshot 的错题
// （filter((m) => !m.mastered && m.questionSnapshot)）。此前 IdiomContextRunner 建的错题不带 snapshot，
// 于是逻辑填空答错的题永远进不了重练队列——记进了错题本却无法重练。
// 这条钉死「合成的 snapshot 是合法且可判分的选择题」，判据用 gradeAnswer 真判一次，不看形状。
test('逻辑填空错题快照：idiomDrillToPracticeQuestion 必须产出可被重练判分的选择题', () => {
  const drills = allDrills();
  assert.ok(drills.length > 0, '应有逻辑填空题');

  for (const d of drills) {
    const q = idiomDrillToPracticeQuestion(d);

    // 1. 形状：选择题、四选项、id 为 A/B/C/D、expectedValue 指向正确选项 id
    assert.equal(q.answerType, 'choice', `${d.id} snapshot 必须是选择题`);
    assert.equal(q.options.length, 4, `${d.id} snapshot 必须 4 个选项`);
    assert.deepEqual(q.options.map((o) => o.id), ['A', 'B', 'C', 'D'], `${d.id} 选项 id 必须是 A/B/C/D`);
    const correctId = q.options[d.answerIndex].id;
    assert.equal(q.expectedValue, correctId, `${d.id} expectedValue 必须等于正确选项 id`);

    // 2. 真判分（这才是重练能用的关键）：选对判对、选错判错
    const right = gradeAnswer(q, correctId);
    assert.equal(right.correct, true, `${d.id} 选正确项必须判对`);
    assert.equal(
      right.expectedDisplay,
      q.options[d.answerIndex].label,
      `${d.id} 判分后应回显正确选项原文`
    );
    const wrongId = q.options[(d.answerIndex + 1) % 4].id;
    const wrong = gradeAnswer(q, wrongId);
    assert.equal(wrong.correct, false, `${d.id} 选错误项必须判错`);

    // 3. 还原度：prompt / 解析必须与原题一致（重练要看到原题）
    assert.equal(q.prompt, d.sentence, `${d.id} snapshot 的题干必须等于原句`);
    assert.ok(q.explanation.startsWith(d.analysis), `${d.id} snapshot 必须保留完整原解析`);
    for (const reason of d.optionAudit ?? []) assert.ok(q.explanation.includes(reason), `${d.id} 重练须保留逐项判据`);
  }
});

// 反向夹具：把 expectedValue 指向错误选项（模拟「合成时用错答案」），上一条的判分断言必须判红。
test('反向夹具：snapshot 的 expectedValue 指错选项时，判分断言必须判红', () => {
  const d = allDrills()[0];
  const q = idiomDrillToPracticeQuestion(d);
  // 构造「答案指向错误选项」的坏快照
  const bad = { ...q, expectedValue: q.options[(d.answerIndex + 1) % 4].id };
  const rightId = q.options[d.answerIndex].id;
  // 用坏快照去判「正确选项」——必须判错，证明上一条的判分判据真的锁住了「答案正确」这个性质
  assert.equal(
    gradeAnswer(bad, rightId).correct,
    false,
    'expectedValue 指错时，选真正确项必须判错——否则上一条判据是假的'
  );
});
