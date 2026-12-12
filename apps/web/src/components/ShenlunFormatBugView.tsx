import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, FileWarning, Flag, RotateCcw, XCircle } from 'lucide-react';
import { SHENLUN_FORMAT_BUG_CASES, evaluateFormatBugSelection } from '@xingce/core';
import { ErrataInlineBanner } from './RunnerParityBars';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface ShenlunFormatBugViewProps {
  soundEnabled: boolean;
  passedBugIds?: string[];
  onPassBugId?: (id: string) => void;
  onBack: () => void;
}

const FORMAT_BUG_PASS_KEY = 'xiaoan_shenlun_format_bugs_v1';

function loadPassedBugIds(): string[] {
  try {
    const raw = localStorage.getItem(FORMAT_BUG_PASS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export const ShenlunFormatBugView: React.FC<ShenlunFormatBugViewProps> = ({
  soundEnabled,
  passedBugIds,
  onPassBugId,
  onBack,
}) => {
  const [passedIds, setPassedIds] = useState<string[]>(() =>
    passedBugIds && passedBugIds.length > 0 ? passedBugIds : loadPassedBugIds()
  );
  const [onlyUnpassed, setOnlyUnpassed] = useState(false);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [caseIdx, setCaseIdx] = useState<number>(() => {
    const initialPassed = passedBugIds && passedBugIds.length > 0 ? passedBugIds : loadPassedBugIds();
    const firstUnpassed = SHENLUN_FORMAT_BUG_CASES.findIndex((c) => !initialPassed.includes(c.id));
    return firstUnpassed >= 0 ? firstUnpassed : 0;
  });

  useEffect(() => {
    if (!passedBugIds) return;
    setPassedIds((prev) => Array.from(new Set([...prev, ...passedBugIds])));
  }, [passedBugIds]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    scrollPageToTop(false);
  }, [caseIdx]);

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  const cur = SHENLUN_FORMAT_BUG_CASES[caseIdx] ?? SHENLUN_FORMAT_BUG_CASES[0];
  const bugCount = cur.segments.filter((s) => s.isBug).length;
  const evaluation = submitted ? evaluateFormatBugSelection(cur, selectedIds) : null;

  const selectCase = (idx: number) => {
    setCaseIdx(idx);
    setSelectedIds([]);
    setSubmitted(false);
  };

  const toggleSeg = (id: string) => {
    if (submitted) return;
    triggerHaptic('light');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = () => {
    if (submitted) return;
    const res = evaluateFormatBugSelection(cur, selectedIds);
    setSubmitted(true);
    if (res.passed) {
      playCorrectSound(soundEnabled);
      triggerHaptic('success');
      onPassBugId?.(cur.id);
      setPassedIds((prev) => {
        if (prev.includes(cur.id)) return prev;
        const next = [...prev, cur.id];
        try {
          localStorage.setItem(FORMAT_BUG_PASS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
  };

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={20} /> 返回格式
        </button>
        <span className="subject-nav__title">公文格式找茬 · {caseIdx + 1}/{SHENLUN_FORMAT_BUG_CASES.length}</span>
        <span className="chip" style={{ fontSize: 12, padding: '4px 10px' }}>
          已通关 {passedIds.length}
        </span>
      </div>

      <div className="pill-scroll">
        <button
          type="button"
          className={`chip ${onlyUnpassed ? 'chip--active' : ''}`}
          style={{ fontSize: 12, padding: '5px 10px' }}
          onClick={() => setOnlyUnpassed((v) => !v)}
        >
          只看未通关 ({SHENLUN_FORMAT_BUG_CASES.length - passedIds.length})
        </button>
        {SHENLUN_FORMAT_BUG_CASES.map((item, idx) => {
          const isCur = idx === caseIdx;
          const passed = passedIds.includes(item.id);
          if (onlyUnpassed && passed) return null;
          return (
            <button
              key={item.id}
              type="button"
              className={`chip ${isCur ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => selectCase(idx)}
            >
              {passed ? '✓ ' : ''}{idx + 1}. {item.docType}
            </button>
          );
        })}
      </div>

      <div className="card" style={{ padding: 14, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="chip chip--active" style={{ fontSize: 11, padding: '3px 10px' }}>
            {cur.docType}
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
            本篇共 {bugCount} 处硬伤
          </span>
        </div>
        <strong style={{ fontSize: 16, lineHeight: 1.4 }}>{cur.title}</strong>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
          {cur.sceneHint}
        </p>
      </div>

      <div className="doc-paper" role="group" aria-label="公文格式排查区域">
        <div className="doc-paper__redhead">党政机关公文 · {cur.docType}格式核查</div>
        {cur.segments.map((seg) => {
          const isPicked = selectedIds.includes(seg.id);
          let cls = 'doc-hotspot';
          if (submitted) {
            if (seg.isBug && isPicked) cls += ' doc-hotspot--hit';
            else if (seg.isBug || isPicked) cls += ' doc-hotspot--miss';
          } else if (isPicked) {
            cls += ' doc-hotspot--selected';
          }

          return (
            <button
              key={seg.id}
              type="button"
              className={cls}
              disabled={submitted}
              aria-pressed={isPicked}
              onClick={() => toggleSeg(seg.id)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  [{seg.label}]
                </span>
                {submitted ? (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: seg.isBug
                        ? isPicked
                          ? 'var(--good)'
                          : 'var(--bad)'
                        : isPicked
                          ? 'var(--bad)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {seg.isBug ? (isPicked ? '命中硬伤' : '漏选硬伤') : isPicked ? '误判正确项' : '格式合规'}
                  </span>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 600, color: isPicked ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {isPicked ? '已标错' : '点此标错'}
                  </span>
                )}
              </div>
              <div
                className={
                  /标题|发文字号/.test(seg.label)
                    ? 'doc-hotspot__body--center'
                    : /落款|日期|署名/.test(seg.label)
                      ? 'doc-hotspot__body--right'
                      : undefined
                }
                style={{ fontSize: 14, lineHeight: 1.5 }}
              >
                {seg.text}
              </div>
              {submitted && seg.isBug && seg.fixNote ? (
                <div
                  style={{
                    marginTop: 8,
                    padding: '6px 10px',
                    borderRadius: 10,
                    background: 'var(--surface-alt)',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                  }}
                >
                  {seg.fixNote}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>

      {evaluation ? (
        <div
          className="card"
          style={{
            padding: 14,
            borderRadius: 18,
            border: `1px solid ${evaluation.passed ? 'var(--good)' : 'var(--bad)'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 14,
              fontWeight: 700,
              color: evaluation.passed ? 'var(--good)' : 'var(--bad)',
            }}
          >
            {evaluation.passed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
            <span>
              {evaluation.passed
                ? `全部命中 ${evaluation.totalBugs} 处格式硬伤！`
                : `命中 ${evaluation.hits}/${evaluation.totalBugs} · 漏选 ${evaluation.missed} · 误选 ${evaluation.falsePositives}`}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ flex: 1, fontSize: 13 }}
              onClick={() => selectCase(caseIdx)}
            >
              <RotateCcw size={14} /> 重做本篇
            </button>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ fontSize: 12, padding: '6px 12px' }}
              onClick={() =>
                setErrataTarget({
                  questionId: cur.id,
                  moduleTitle: '公文格式找茬',
                  prompt: cur.title,
                })
              }
            >
              <Flag size={13} /> 纠错
            </button>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ flex: 1, fontSize: 13 }}
              onClick={() =>
                selectCase((caseIdx + 1) % SHENLUN_FORMAT_BUG_CASES.length)
              }
            >
              下一篇 <ChevronRight size={14} />
            </button>
          </div>
          <ErrataInlineBanner questionId={cur.id} moduleKey="shenlun_format_bug" />
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ width: '100%', fontSize: 14 }}
          onClick={handleSubmit}
        >
          <FileWarning size={16} /> 提交找茬核对（已标 {selectedIds.length} 处）
        </button>
      )}
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
