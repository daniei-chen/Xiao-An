import { VERBAL_CORPUS_META } from '../data/verbalFrequencyIndex';
import { VERBAL_SOURCE_PAPERS } from '../data/verbalFrequencyPapers';

const loaders = [
  () => import('../data/verbalFrequencyEvidence0'), () => import('../data/verbalFrequencyEvidence1'),
  () => import('../data/verbalFrequencyEvidence2'), () => import('../data/verbalFrequencyEvidence3'),
  () => import('../data/verbalFrequencyEvidence4'), () => import('../data/verbalFrequencyEvidence5'),
  () => import('../data/verbalFrequencyEvidence6'), () => import('../data/verbalFrequencyEvidence7'),
];

export async function getVerbalEvidence(word: string, scope: 'all' | 'national') {
  const first = word.codePointAt(0);
  if (first === undefined) return null;
  const module = await loaders[first % loaders.length]();
  const entry = module.VERBAL_EVIDENCE[word];
  const row = scope === 'national' ? entry?.national : entry;
  if (!row) return null;
  return {
    byYear: row.byYear,
    examples: row.examples.map(reference => ({
      ...VERBAL_SOURCE_PAPERS[reference.paperId], order: reference.order, qid: reference.qid,
      url: `${VERBAL_CORPUS_META.sourceUrl}/blob/${VERBAL_CORPUS_META.sourceRevision}/data/papers/${reference.paperId}.json`,
    })),
  };
}
