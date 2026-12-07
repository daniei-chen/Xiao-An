import { VERBAL_CORPUS_META, VERBAL_WORD_FREQUENCIES } from './verbalCorpusData.js';

export { VERBAL_CORPUS_META, VERBAL_WORD_FREQUENCIES };
export type { VerbalWordFrequency } from './verbalCorpusData.js';
import type { VerbalWordFrequency } from './verbalCorpusData.js';

const WORD_FREQUENCIES = new Map(VERBAL_WORD_FREQUENCIES.map((row) => [row.word, row]));

export function getVerbalWordFrequency(word: string): VerbalWordFrequency | null {
  return WORD_FREQUENCIES.get(word.trim()) ?? null;
}
