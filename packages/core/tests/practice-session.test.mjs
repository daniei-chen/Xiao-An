import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { parsePracticeDraft, getMistakeCauseTags, buildRelatedIdiomBatch, formatContentSources, IDIOM_CONTEXT_DRILLS, createEmptyPayload, mergeSyncPayloads, READING_FRAGMENT_DRILLS, POLITICAL_COMBO_DRILLS, readingFragmentToPracticeQuestion, politicalComboToPracticeQuestion, gradeAnswer } from '../dist/esm/index.js';

const learningStorageSource = ts.transpileModule(
  fs.readFileSync(new URL('../../../apps/web/src/utils/learningStorage.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }
).outputText;

function loadLearningStorage(bridge, storage) {
  const module = { exports: {} };
  vm.runInNewContext(learningStorageSource, { exports: module.exports, module, window: { XingceNative: bridge }, localStorage: storage });
  return module.exports;
}

test('原生学习存档：同步写入优先，镜像失败仍能恢复，清除后旧镜像不能复活', () => {
  const key = 'xiaoan_practice_draft_v1:logic-fill:local%3A0';
  const native = new Map();
  const mirror = new Map([[key, '{"answers":[]}']]);
  let mirrorUnavailable = false;
  const storage = {
    getItem: key => mirror.get(key) ?? null,
    setItem: (key, value) => { if (mirrorUnavailable) throw new Error('quota'); mirror.set(key, value); },
    removeItem: key => { if (mirrorUnavailable) throw new Error('unavailable'); mirror.delete(key); },
  };
  const bridge = {
    readLearningStorage: key => native.get(key) ?? null,
    writeLearningStorage: (key, value) => { native.set(key, value); return true; },
    removeLearningStorage: key => { native.set(key, ''); return true; },
  };
  const api = loadLearningStorage(bridge, storage);
  assert.equal(api.readLearningStorage(key), '{"answers":[]}');
  api.writeLearningStorage(key, '{"answers":[2]}');
  assert.equal(native.get(key), '{"answers":[2]}');
  mirrorUnavailable = true;
  api.writeLearningStorage(key, '{"answers":[2,1]}');
  assert.equal(mirror.get(key), '{"answers":[2]}');
  assert.equal(api.readLearningStorage(key), '{"answers":[2,1]}');
  api.removeLearningStorage(key);
  assert.equal(api.readLearningStorage(key), '');
  assert.equal(mirror.get(key), '{"answers":[2]}');
  bridge.writeLearningStorage = () => false;
  bridge.removeLearningStorage = () => false;
  assert.throws(() => api.writeLearningStorage(key, 'new'), /写入失败/);
  assert.throws(() => api.removeLearningStorage(key), /清除失败/);
  assert.equal(native.get(key), '');
});

test('学习存档兼容：网页与旧原生接口沿用本地存储，配额失败继续抛出供页面提示', () => {
  const values = new Map([['payload', 'old']]);
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  for (const bridge of [undefined, { haptic() {} }, { readLearningStorage() { throw new Error('bridge unavailable'); } }]) {
    const api = loadLearningStorage(bridge, storage);
    assert.equal(api.readLearningStorage('payload'), 'old');
    api.writeLearningStorage('draft', 'saved');
    assert.equal(values.get('draft'), 'saved');
    api.removeLearningStorage('draft');
    assert.equal(values.has('draft'), false);
  }
  storage.setItem = () => { throw new Error('quota'); };
  storage.removeItem = () => { throw new Error('unavailable'); };
  const api = loadLearningStorage(undefined, storage);
  assert.throws(() => api.writeLearningStorage('draft', 'new'), /quota/);
  assert.throws(() => api.removeLearningStorage('draft'), /unavailable/);
});

test('练习存档：用户和清空水位隔离，损坏、过期及未来时间安全回落', () => {
  const now = Date.UTC(2026, 11, 8);
  const raw = JSON.stringify({ schema: 1, scope: 'user1:0', updatedAt: now, state: { ids: ['one'], answer: 2 } });
  assert.deepEqual(parsePracticeDraft(raw, 'user1:0', now)?.state, { ids: ['one'], answer: 2 });
  for (const scope of ['user2:0', 'user1:123']) assert.equal(parsePracticeDraft(raw, scope, now), null);
  assert.equal(parsePracticeDraft('{broken', 'user1:0', now), null);
  assert.equal(parsePracticeDraft(raw, 'user1:0', now + 31 * 86400_000), null);
  assert.equal(parsePracticeDraft(raw, 'user1:0', now - 120_000), null);
  assert.equal(parsePracticeDraft(raw.replace('"schema":1', '"schema":2'), 'user1:0', now), null);
});

test('错因：各科使用可解释的标签，旧计算错因保持可读', () => {
  assert.ok(getMistakeCauseTags('idioms').includes('搭配对象'));
  assert.ok(getMistakeCauseTags('judgment').includes('关系方向'));
  assert.ok(getMistakeCauseTags('common_sense').includes('时间节点'));
  assert.ok(getMistakeCauseTags('theory').includes('原文表述'));
  assert.ok(getMistakeCauseTags('basic_calc').includes('公式记混'));
});

test('片段与政治快照：参考答案为选项原文时，点击选项 ID 仍正确判分并兼容旧存档', () => {
  for (const item of POLITICAL_COMBO_DRILLS) {
    const snapshot = politicalComboToPracticeQuestion(item);
    if (!item.id.startsWith('major_political_combo_')) {
      for (const statement of item.statements) assert.ok(snapshot.explanation.includes(statement.reason), item.id);
    }
    if (item.statements.every(statement => item.analysis.includes(statement.reason))) {
      assert.equal(snapshot.explanation, item.analysis + formatContentSources(item), `${item.id} 已有的逐项依据只展示一次`);
    }
    if (item.id.startsWith('major_political_combo_')) {
      assert.equal(snapshot.explanation, item.analysis + formatContentSources(item), `${item.id} 数字编号和原选项原文不能导致相同解析重复`);
    }
  }
  for (const question of [
    ...READING_FRAGMENT_DRILLS.map(readingFragmentToPracticeQuestion),
    ...POLITICAL_COMBO_DRILLS.map(politicalComboToPracticeQuestion),
  ]) {
    for (const option of question.options) {
      const result = gradeAnswer(question, option.id);
      assert.equal(result.correct, option.label === question.expectedValue || option.id === question.expectedValue, question.id);
      assert.equal(result.userAnswer, option.label, question.id);
      assert.ok(question.options.some(candidate => candidate.label === result.expectedDisplay), question.id);
    }
  }
});

test('中途成绩同步：旧轮次不能覆盖已答更多的成绩，不确定标记与快照保留', () => {
  const first = createEmptyPayload();
  const second = createEmptyPayload();
  const complete = { id: 'round_regression', timestamp: 1000, category: 'common_sense', subType: 'all', subTypeLabel: '综合', totalCount: 10, correctCount: 7, durationMs: 10000 };
  first.records = [complete];
  second.records = [{ ...complete, timestamp: 2000, totalCount: 3, correctCount: 1 }];
  const mistake = { id: 'round_regression:0', timestamp: 1000, category: 'common_sense', subType: 'all', subTypeLabel: '综合', prompt: '题目快照', userAnswer: '甲', expectedAnswer: '甲', mastered: false, uncertain: true, causeTag: '概念混淆' };
  first.mistakes = [mistake];
  second.mistakes = [{ ...mistake, timestamp: 2000, uncertain: false, causeTag: undefined }];
  for (const [local, remote] of [[first, second], [second, first]]) {
    const result = mergeSyncPayloads(local, remote);
    assert.deepEqual(result.records, [complete]);
    assert.equal(result.mistakes[0].uncertain, true);
    assert.equal(result.mistakes[0].causeTag, '概念混淆');
    assert.equal(result.mistakes[0].prompt, '题目快照');
  }
});

test('练习快照：来源名称、定位与链接一同保留，旧题无来源时保持可读', () => {
  assert.equal(formatContentSources({}), '');
  const text = formatContentSources({ sourceRefs: [{ label: '原资料', location: '第 3 题', url: 'https://example.org/source' }] });
  for (const expected of ['原资料', '第 3 题', 'https://example.org/source']) assert.ok(text.includes(expected));
});

test('同考点补练：排除原题、只选有技能或词语关联的题，选项答案对应', () => {
  const seed = IDIOM_CONTEXT_DRILLS.find(drill => drill.skill === '搭配对象');
  const words = new Set(seed.options.flatMap(option => option.split(/\s+/)));
  const related = buildRelatedIdiomBatch([seed.id], 5);
  assert.ok(related.length > 0 && related.length <= 5);
  assert.equal(new Set(related.map(drill => drill.id)).size, related.length);
  for (const drill of related) {
    assert.notEqual(drill.id, seed.id);
    assert.ok(drill.skill === seed.skill || drill.options.some(option => option.split(/\s+/).some(word => words.has(word))));
    const original = IDIOM_CONTEXT_DRILLS.find(item => item.id === drill.id);
    assert.equal(drill.options[drill.answerIndex], original.options[original.answerIndex]);
  }
  assert.deepEqual(buildRelatedIdiomBatch(['不存在的题目'], 5), []);
  assert.deepEqual(buildRelatedIdiomBatch([seed.id], 5, IDIOM_CONTEXT_DRILLS.map(drill => drill.id)), []);
  for (const count of [-1, NaN, 1.1]) assert.throws(() => buildRelatedIdiomBatch([seed.id], count));
});
