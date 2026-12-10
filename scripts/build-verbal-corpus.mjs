import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const corpusPath = path.join(repo, 'packages/core/data/verbal-corpus.json');
const generatedPath = path.join(repo, 'packages/core/src/verbalCorpusData.ts');
const sourceIndex = process.argv.indexOf('--source-dir');
const normalize = (text) => String(text).normalize('NFKC').replace(/<[^>]*>/g, '').replace(/\s+/gu, ' ').trim();
const tokens = (option) => normalize(option).split(/[\s、/／,，;；]+/u);
const hash = (text) => crypto.createHash('sha256').update(text).digest('hex');
const referenceAnswer = (sources) => {
  if (sources.length === 0) return { words: null, status: 'missing' };
  const first = sources[0].answerWords;
  if (sources.some((source) => JSON.stringify(source.answerWords) !== JSON.stringify(first))) {
    return { words: null, status: 'conflict' };
  }
  return { words: first, status: first ? 'reference' : 'missing' };
};

if (sourceIndex >= 0) {
  const sourceDir = path.resolve(process.argv[sourceIndex + 1]);
  const manifest = JSON.parse(fs.readFileSync(path.join(sourceDir, 'papers-manifest.json'), 'utf8'));
  if (manifest.errors.length) throw new Error('Source download has unresolved errors');
  const papers = [];
  const unique = new Map();
  const excluded = [];
  let appearances = 0;
  for (const paper of manifest.papers) {
    // 市考不计入“国考与省考”口径，保留普通省考及其分级、专项职位卷。
    if (paper.year < 2017 || paper.year > 2026 || paper.region.includes('市考')) continue;
    const file = path.join(sourceDir, 'papers', `${paper.id}.json`);
    const bytes = fs.readFileSync(file);
    const blobSha = crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    if (blobSha !== paper.gitBlobSha) throw new Error(`${paper.id} source fingerprint changed`);
    const source = JSON.parse(bytes);
    let accepted = 0;
    for (const group of source.groups) {
      for (const question of group.qs) {
        const options = question.opts.map((option) => tokens(option.t).join(' '));
        if (question.tag !== '逻辑填空') continue;
        const wordOptions = options.length === 4 && options.every((option) => tokens(option).every((word) => /^[\u4e00-\u9fff]{2,8}$/u.test(word)));
        const sameSlots = new Set(options.map((option) => tokens(option).length)).size === 1;
        const reason = question.missing || question.type !== 'single' || new Set(options).size !== 4 || !wordOptions || !sameSlots
          ? '题目缺失、选项非四个互异词组或填空数不一致'
          : null;
        if (reason) {
          excluded.push({ paperId: paper.id, qid: question.qid, reason });
          continue;
        }
        const canonical = [...options].sort();
        const stem = normalize(question.stem).replace(/[^\u4e00-\u9fff\d]/gu, '');
        const id = hash(`${stem}|${canonical.join('|')}`).slice(0, 24);
        const selected = question.opts.findIndex((option) => question.ans.length === 1 && option.k === question.ans[0]);
        const answerWords = selected < 0 ? null : [...new Set(tokens(options[selected]))].sort();
        const reference = { paperId: paper.id, order: question.n, qid: question.qid, answerWords };
        const existing = unique.get(id);
        if (existing) {
          existing.sources.push(reference);
        } else {
          // 证据清单只保留无序词形及答案词形标记，不保存原题、原解析或选项组合。
          unique.set(id, {
            id,
            words: [...new Set(options.flatMap(tokens))].sort(),
            sources: [reference],
          });
        }
        accepted += 1;
        appearances += 1;
      }
    }
    if (accepted) papers.push({ id: paper.id, year: paper.year, region: paper.region, title: paper.paper, gitBlobSha: paper.gitBlobSha, sourceUrl: `https://github.com/Sireneason/xingce-quiz/blob/${manifest.treeSha}/data/papers/${paper.id}.json` });
  }
  const questions = [...unique.values()].map((question) => {
    const { words, status } = referenceAnswer(question.sources);
    return { ...question, answerWords: words, answerStatus: status };
  });
  const corpus = { format: 3, startYear: 2017, endYear: 2026, source: { repository: manifest.source, treeSha: manifest.treeSha, generated: manifest.indexGenerated }, appearances, papers, questions, excluded };
  fs.mkdirSync(path.dirname(corpusPath), { recursive: true });
  fs.writeFileSync(corpusPath, `${JSON.stringify(corpus)}\n`);
}

// Fingerprint the Git LF representation consistently across platforms.
const corpusText = fs.readFileSync(corpusPath, 'utf8').replace(/\r\n/g, '\n');
const corpus = JSON.parse(corpusText);
if (corpus.format !== 3) throw new Error('Regenerate source-level answers with --source-dir');
const papers = new Map(corpus.papers.map((paper) => [paper.id, paper]));
const frequencies = new Map();
const years = Array.from({ length: 10 }, (_, index) => 2017 + index);
const byYear = Object.fromEntries(years.map((year) => [year, 0]));
for (const question of corpus.questions) {
  const answer = referenceAnswer(question.sources);
  if (JSON.stringify(answer.words) !== JSON.stringify(question.answerWords) || answer.status !== question.answerStatus) {
    throw new Error(`Reference answers differ from the source ledger for ${question.id}`);
  }
  const questionYears = new Set(question.sources.map((source) => papers.get(source.paperId).year));
  const nationalSources = question.sources.filter((source) => papers.get(source.paperId).region === '国考');
  const nationalYears = new Set(nationalSources.map((source) => papers.get(source.paperId).year));
  const nationalAnswers = new Set(referenceAnswer(nationalSources).words ?? []);
  for (const year of questionYears) byYear[year] += 1;
  const allWords = question.words;
  const answerWords = new Set(question.answerWords ?? []);
  for (const word of allWords) {
    if (!frequencies.has(word)) frequencies.set(word, { word, questionCount: 0, answerCount: 0, nationalCount: 0, nationalAnswerCount: 0, byYear: {}, examples: [], nationalByYear: {}, nationalExamples: [] });
    const row = frequencies.get(word);
    row.questionCount += 1;
    if (answerWords.has(word)) row.answerCount += 1;
    if (nationalSources.length) row.nationalCount += 1;
    if (nationalAnswers.has(word)) row.nationalAnswerCount += 1;
    for (const year of questionYears) row.byYear[year] = (row.byYear[year] ?? 0) + 1;
    for (const year of nationalYears) row.nationalByYear[year] = (row.nationalByYear[year] ?? 0) + 1;
    if (row.examples.length < 3) row.examples.push(question.sources[0]);
    if (nationalSources.length && row.nationalExamples.length < 3) row.nationalExamples.push(nationalSources[0]);
  }
}
const rows = [...frequencies.values()].sort((left, right) => right.questionCount - left.questionCount || (left.word < right.word ? -1 : 1));
const meta = {
  startYear: 2017,
  endYear: 2026,
  paperCount: corpus.papers.length,
  regionCount: new Set(corpus.papers.map((paper) => paper.region)).size,
  provincialRegionCount: new Set(corpus.papers.filter((paper) => paper.region !== '国考').map((paper) => paper.region)).size,
  nationalPaperCount: corpus.papers.filter((paper) => paper.region === '国考').length,
  nationalQuestions: corpus.questions.filter((question) => question.sources.some((source) => papers.get(source.paperId).region === '国考')).length,
  appearances: corpus.appearances,
  uniqueQuestions: corpus.questions.length,
  excludedQuestions: corpus.excluded.length,
  wordCount: rows.length,
  recurrentWordCount: rows.filter((row) => row.questionCount >= 3).length,
  answerUncertainQuestions: corpus.questions.filter((question) => question.answerWords === null).length,
  byYear,
  papersByYear: Object.fromEntries(years.map((year) => [year, corpus.papers.filter((paper) => paper.year === year).length])),
  sourceUrl: corpus.source.repository,
  sourceRevision: corpus.source.treeSha,
  corpusSha256: hash(corpusText),
  note: '2017—2026 年国考及各地省考公开回忆资料样本，覆盖 31 个省级地区。题干去标点、选项排序后去重，同词同题只计一次。词频指选项出现题数，参考答案词频另计。词形不合并，含多字短语。题序为言语模块内题序。样本并非全国历年全部试卷，未收录题目和文字变体可能影响统计。',
};
const sourceLookup = Object.fromEntries(corpus.papers.map((paper) => [paper.id, { year: paper.year, title: paper.title }]));
const compactExamples = (examples) => examples.map(({ paperId, order, qid }) => ({ paperId, order, qid }));
const compactRows = rows.map((row) => ({ ...row, examples: compactExamples(row.examples), nationalExamples: compactExamples(row.nationalExamples) }));
const generated = `// Generated by scripts/build-verbal-corpus.mjs from the bundled source ledger.
export interface VerbalWordFrequency {
  word: string;
  questionCount: number;
  answerCount: number;
  nationalCount: number;
  nationalAnswerCount: number;
  byYear: Record<number, number>;
  examples: { year: number; title: string; order: number; qid: string; url: string }[];
}

export const VERBAL_CORPUS_META = ${JSON.stringify(meta, null, 2)};

const papers: Record<string, { year: number; title: string }> = ${JSON.stringify(sourceLookup)};
const rawRows: (Omit<VerbalWordFrequency, 'examples'> & { examples: { paperId: string; order: number; qid: string }[] })[] = JSON.parse(${JSON.stringify(JSON.stringify(compactRows.map(({ nationalByYear, nationalExamples, ...row }) => row)))});

export const VERBAL_WORD_FREQUENCIES: VerbalWordFrequency[] = rawRows.map((row) => ({
  ...row,
  examples: row.examples.map(({ paperId, order, qid }) => ({
    ...papers[paperId], order, qid,
    url: VERBAL_CORPUS_META.sourceUrl + '/blob/' + VERBAL_CORPUS_META.sourceRevision + '/data/papers/' + paperId + '.json',
  })),
}));
`;
const webData = path.join(repo, 'apps/web/src/data');
const generatedFiles = new Map([[generatedPath, generated]]);
generatedFiles.set(path.join(webData, 'verbalFrequencyIndex.ts'), `// Generated from verbal-corpus.json. Evidence is loaded only for an expanded word.
import indexRows from './verbalFrequencyIndex.json';
export const VERBAL_CORPUS_META = ${JSON.stringify(meta, null, 2)};
export interface VerbalFrequencySummary { word: string; questionCount: number; answerCount: number; nationalCount: number; nationalAnswerCount: number; }
const rows = indexRows as [string, number, number, number, number][];
export const VERBAL_FREQUENCY_INDEX: VerbalFrequencySummary[] = rows.map(([word, questionCount, answerCount, nationalCount, nationalAnswerCount]) => ({ word, questionCount, answerCount, nationalCount, nationalAnswerCount }));
`);
generatedFiles.set(path.join(webData, 'verbalFrequencyIndex.json'), JSON.stringify(rows.map(row => [row.word, row.questionCount, row.answerCount, row.nationalCount, row.nationalAnswerCount])) + '\n');
generatedFiles.set(path.join(webData, 'verbalFrequencyPapers.ts'), `// Generated source-paper titles for the evidence reader.
export const VERBAL_SOURCE_PAPERS: Record<string, { year: number; title: string }> = ${JSON.stringify(sourceLookup)};
`);
const buckets = Array.from({ length: 8 }, () => ({}));
for (const row of compactRows) {
  const evidence = { byYear: row.byYear, examples: row.examples };
  if (row.nationalCount) evidence.national = { byYear: row.nationalByYear, examples: row.nationalExamples };
  buckets[row.word.codePointAt(0) % 8][row.word] = evidence;
}
for (const [index, bucket] of buckets.entries()) {
  generatedFiles.set(path.join(webData, `verbalFrequencyEvidence${index}.ts`), `// Generated evidence partition ${index}.
import evidence from './verbalFrequencyEvidence${index}.json';
type Evidence = { byYear: Record<number, number>; examples: { paperId: string; order: number; qid: string }[] };
export const VERBAL_EVIDENCE: Record<string, Evidence & { national?: Evidence }> = evidence;
`);
  generatedFiles.set(path.join(webData, `verbalFrequencyEvidence${index}.json`), JSON.stringify(bucket) + '\n');
}
for (const [filename, text] of generatedFiles) {
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(filename) || fs.readFileSync(filename, 'utf8').replace(/\r\n/g, '\n') !== text.replace(/\r\n/g, '\n')) throw new Error(`Verbal corpus statistics are stale: ${path.relative(repo, filename)}. Run node scripts/build-verbal-corpus.mjs`);
  } else {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    fs.writeFileSync(filename, text);
  }
}
console.log(JSON.stringify(meta, null, 2));
