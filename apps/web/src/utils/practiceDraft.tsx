import { createContext, useContext, useState } from 'react';
import { parsePracticeDraft } from '@xingce/core';
import { readLearningStorage, removeLearningStorage, writeLearningStorage } from './learningStorage';

export const PracticeDraftScope = createContext('local:0');

export function usePracticeDraft<T>(kind: string, validate: (state: unknown) => state is T) {
  const scope = useContext(PracticeDraftScope);
  const key = `xiaoan_practice_draft_v1:${kind}:${encodeURIComponent(scope)}`;
  const [saved, setSaved] = useState<T | null>(() => {
    try {
      const envelope = parsePracticeDraft(readLearningStorage(key), scope);
      return envelope && validate(envelope.state) ? envelope.state : null;
    } catch {
      return null;
    }
  });
  const [warning, setWarning] = useState('');

  const save = (state: T) => {
    try {
      writeLearningStorage(key, JSON.stringify({ schema: 1, scope, updatedAt: Date.now(), state }));
      setSaved(state);
      setWarning('');
    } catch {
      setWarning('本机存储空间不足，本轮进度暂未写入，请保留此页面。');
    }
  };
  const clear = () => {
    try {
      removeLearningStorage(key);
      setSaved(null);
      setWarning('');
    } catch {
      setWarning('暂时无法清除本轮存档。');
    }
  };
  return { saved, save, clear, warning };
}
