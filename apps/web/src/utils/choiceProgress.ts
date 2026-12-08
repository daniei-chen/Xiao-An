import { useRef } from 'react';
import {
  GraphicReasoningQuestion, MistakeCauseTag, MistakeItem, ModuleCategory,
  PoliticalComboQuestion, PracticeQuestion, PracticeRecord, gradeAnswer, uid,
} from '@xingce/core';
import { usePracticeDraft } from './practiceDraft';

interface ChoiceProgress {
  roundId: string;
  startedAt: number;
  elapsedMs?: number;
  category: ModuleCategory;
  subType: string;
  label: string;
  questions: PracticeQuestion[];
  graphics?: GraphicReasoningQuestion[];
  politics?: PoliticalComboQuestion[];
  answers: string[];
  cursor: number;
}

function validProgress(value: unknown): value is ChoiceProgress {
  if (!value || typeof value !== 'object') return false;
  const round = value as ChoiceProgress;
  if (typeof round.roundId !== 'string' || !round.roundId.startsWith('round_')
    || !Number.isFinite(round.startedAt) || typeof round.category !== 'string'
    || (round.elapsedMs !== undefined && (!Number.isFinite(round.elapsedMs) || round.elapsedMs < 0))
    || typeof round.label !== 'string' || typeof round.subType !== 'string'
    || !Array.isArray(round.questions) || round.questions.length < 1 || round.questions.length > 400
    || !Array.isArray(round.answers) || !Number.isInteger(round.cursor)
    || round.cursor < 0 || round.cursor >= round.questions.length
    || (round.answers.length !== round.cursor && round.answers.length !== round.cursor + 1)) return false;
  if (!round.questions.every(question => question && typeof question.id === 'string'
    && typeof question.prompt === 'string' && typeof question.explanation === 'string'
    && question.answerType === 'choice' && question.options?.length === 4
    && question.options.every(option => option && typeof option.id === 'string' && typeof option.label === 'string')
    && new Set(question.options.map(option => option.id)).size === 4
    && question.options.some(option => option.id === question.expectedValue || option.label === question.expectedValue))) return false;
  if (!round.answers.every((answer, index) => round.questions[index].options!.some(option => option.id === answer))) return false;
  if (round.politics && (!Array.isArray(round.politics) || round.politics.length !== round.questions.length
    || !round.politics.every((question, index) => question && question.id === round.questions[index].id
      && typeof question.stem === 'string' && Array.isArray(question.statements) && question.statements.length === 4
      && question.statements.every(statement => statement && typeof statement.text === 'string' && typeof statement.reason === 'string' && typeof statement.isCorrect === 'boolean')
      && Array.isArray(question.options) && question.options.length === 4
      && question.options.every((option, position) => option === round.questions[index].options![position].label)
      && Number.isInteger(question.answerIndex) && question.answerIndex >= 0 && question.answerIndex < 4))) return false;
  return !round.graphics || (Array.isArray(round.graphics) && round.graphics.length === round.questions.length && round.graphics.every(question =>
    question && Array.isArray(question.panels) && question.options?.length === 4
    && Number.isInteger(question.answerIndex) && question.answerIndex >= 0 && question.answerIndex < 4));
}

/** Stores the exact question snapshot and option order, with one ID per round. */
export function useChoiceProgress(
  kind: string,
  category: ModuleCategory,
  onRecord: (record: PracticeRecord, mistakes: MistakeItem[]) => void,
  onMistake?: (mistake: MistakeItem) => void,
) {
  const draft = usePracticeDraft<ChoiceProgress>(kind, (value): value is ChoiceProgress => validProgress(value) && value.category === category);
  const active = useRef<ChoiceProgress | null>(null);

  const recordFor = (round: ChoiceProgress): PracticeRecord => ({
    id: round.roundId, timestamp: Date.now(), category,
    subType: round.subType,
    subTypeLabel: `${round.label}${round.answers.length < round.questions.length ? ' · 部分完成' : ''}`,
    totalCount: round.answers.length,
    correctCount: round.answers.filter((answer, index) => gradeAnswer(round.questions[index], answer).correct).length,
    durationMs: Math.max(1000, Date.now() - round.startedAt), evaluationKind: 'objective',
  });

  const mistakeFor = (round: ChoiceProgress, index: number, uncertain = false, causeTag?: MistakeCauseTag): MistakeItem => {
    const question = round.questions[index];
    const result = gradeAnswer(question, round.answers[index]);
    return {
      id: `${round.roundId}:${index}`, timestamp: Date.now(), category,
      subType: question.subType, subTypeLabel: question.subTypeLabel,
      prompt: question.prompt, materialText: question.materialText,
      userAnswer: result.userAnswer, expectedAnswer: result.expectedDisplay,
      formula: question.formula, explanation: question.explanation,
      questionSnapshot: question, mastered: false, uncertain, causeTag,
    };
  };

  const checkpoint = (round: ChoiceProgress) => {
    const next = { ...round, elapsedMs: Math.max(0, Date.now() - round.startedAt) };
    active.current = next;
    draft.save(next);
    if (next.answers.length) onRecord(recordFor(next), []);
  };

  const begin = (questions: PracticeQuestion[], label: string, subType: string, material?: Pick<ChoiceProgress, 'graphics' | 'politics'>) => {
    const round: ChoiceProgress = { roundId: uid('round'), startedAt: Date.now(), category,
      subType, label, questions, ...material, answers: [], cursor: 0 };
    checkpoint(round);
  };

  const resume = () => {
    const saved = draft.saved;
    if (!saved) return null;
    const round = { ...saved, startedAt: Date.now() - (saved.elapsedMs ?? 0) };
    active.current = round;
    draft.save(round);
    const mistakes = round.answers.flatMap((answer, index) => gradeAnswer(round.questions[index], answer).correct ? [] : [mistakeFor(round, index)]);
    if (round.answers.length) onRecord(recordFor(round), mistakes);
    return round;
  };

  const answer = (index: number, optionId: string) => {
    const round = active.current;
    if (!round || index !== round.cursor || round.answers.length !== index
      || !round.questions[index].options!.some(option => option.id === optionId)) return false;
    const next = { ...round, answers: [...round.answers, optionId] };
    const correct = gradeAnswer(round.questions[index], optionId).correct;
    checkpoint(next);
    if (!correct) {
      const mistake = mistakeFor(next, index);
      if (onMistake) onMistake(mistake);
      else onRecord(recordFor(next), [mistake]);
    }
    return true;
  };

  const advance = () => {
    const round = active.current;
    if (!round || round.answers.length !== round.cursor + 1) return undefined;
    if (round.cursor + 1 >= round.questions.length) {
      draft.clear();
      active.current = null;
      return null;
    }
    const cursor = round.cursor + 1;
    checkpoint({ ...round, cursor });
    return cursor;
  };

  const keep = (uncertain: boolean, causeTag?: MistakeCauseTag) => {
    const round = active.current;
    if (!round || round.answers.length <= round.cursor) return;
    const mistake = mistakeFor(round, round.cursor, uncertain, causeTag);
    if (onMistake) onMistake(mistake);
    else onRecord(recordFor(round), [mistake]);
  };

  return { ...draft, begin, resume, answer, advance, keep, record: () => active.current ? recordFor(active.current) : null };
}
