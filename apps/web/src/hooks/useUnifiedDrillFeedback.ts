import { TouchEvent, useCallback, useRef, useState } from 'react';
import { triggerHaptic } from '../utils/nativeBridge';

export interface UnifiedFsrsOutcome {
  correct: boolean;
  elapsedSec: number;
  elimClicks?: number;
}

export type UnifiedFsrsRecorder = (cardId: string, outcome: UnifiedFsrsOutcome) => void;

export interface CommittedOutcomeStats {
  elapsedSec: number;
  elimClicks: number;
  isFlash: boolean;
  flashCombo: number;
}

/**
 * 全站 7 大刷题器共享的答题心流引擎 Hook：
 * - 单题反应时统计
 * - 选项排雷集合 + 犹疑次数追踪
 * - 移动端选项左滑（> 42px）一划排雷手势
 * - 秒杀连击计数（Combo）与 FSRS 自动写回
 */
export function useUnifiedDrillFeedback(onRecordFsrs?: UnifiedFsrsRecorder) {
  const questionStartRef = useRef<number>(Date.now());
  const swipeStartRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const swipeHandledRef = useRef<boolean>(false);

  const [eliminatedIds, setEliminatedIds] = useState<Set<string>>(() => new Set());
  const [elimClicks, setElimClicks] = useState(0);
  const [flashCombo, setFlashCombo] = useState(0);

  const resetForQuestion = useCallback(() => {
    questionStartRef.current = Date.now();
    setEliminatedIds(new Set());
    setElimClicks(0);
  }, []);

  const resetCombo = useCallback(() => {
    setFlashCombo(0);
  }, []);

  const toggleEliminate = useCallback((optId: string) => {
    triggerHaptic('light');
    setEliminatedIds((prev) => {
      const next = new Set(prev);
      if (next.has(optId)) next.delete(optId);
      else next.add(optId);
      return next;
    });
    setElimClicks((n) => n + 1);
  }, []);

  const bindOptionSwipe = useCallback(
    (optId: string, disabled = false) => ({
      onTouchStart: (e: TouchEvent<HTMLElement>) => {
        if (disabled || e.touches.length !== 1) return;
        swipeHandledRef.current = false;
        swipeStartRef.current = {
          id: optId,
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      },
      onTouchMove: (e: TouchEvent<HTMLElement>) => {
        if (disabled || swipeHandledRef.current || !swipeStartRef.current || e.touches.length !== 1) {
          return;
        }
        if (swipeStartRef.current.id !== optId) return;
        const dx = e.touches[0].clientX - swipeStartRef.current.x;
        const dy = e.touches[0].clientY - swipeStartRef.current.y;
        if (dx < -42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          swipeHandledRef.current = true;
          swipeStartRef.current = null;
          toggleEliminate(optId);
        }
      },
      onTouchEnd: () => {
        swipeStartRef.current = null;
      },
    }),
    [toggleEliminate]
  );

  const shouldSuppressClickAfterSwipe = useCallback(() => {
    if (swipeHandledRef.current) {
      swipeHandledRef.current = false;
      return true;
    }
    return false;
  }, []);

  const commitOutcome = useCallback(
    (cardId: string, correct: boolean, fastThresholdSec = 6): CommittedOutcomeStats => {
      const elapsedSec = Math.max(0.1, Math.round((Date.now() - questionStartRef.current) / 100) / 10);
      const isFlash = correct && elapsedSec <= fastThresholdSec && elimClicks === 0;
      const nextCombo = isFlash ? flashCombo + 1 : 0;
      setFlashCombo(nextCombo);
      if (cardId && onRecordFsrs) {
        onRecordFsrs(cardId, { correct, elapsedSec, elimClicks });
      }
      return {
        elapsedSec,
        elimClicks,
        isFlash,
        flashCombo: nextCombo,
      };
    },
    [elimClicks, flashCombo, onRecordFsrs]
  );

  return {
    eliminatedIds,
    elimClicks,
    flashCombo,
    resetForQuestion,
    resetCombo,
    toggleEliminate,
    bindOptionSwipe,
    shouldSuppressClickAfterSwipe,
    commitOutcome,
  };
}
