// Generated evidence partition 6.
import evidence from './verbalFrequencyEvidence6.json';
type Evidence = { byYear: Record<number, number>; examples: { paperId: string; order: number; qid: string }[] };
export const VERBAL_EVIDENCE: Record<string, Evidence & { national?: Evidence }> = evidence;
