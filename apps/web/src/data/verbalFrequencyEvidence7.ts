// Generated evidence partition 7.
import evidence from './verbalFrequencyEvidence7.json';
type Evidence = { byYear: Record<number, number>; examples: { paperId: string; order: number; qid: string }[] };
export const VERBAL_EVIDENCE: Record<string, Evidence & { national?: Evidence }> = evidence;
