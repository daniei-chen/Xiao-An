// Generated evidence partition 3.
import evidence from './verbalFrequencyEvidence3.json';
type Evidence = { byYear: Record<number, number>; examples: { paperId: string; order: number; qid: string }[] };
export const VERBAL_EVIDENCE: Record<string, Evidence & { national?: Evidence }> = evidence;
