import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  PenTool,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  MICRO_MOCK_SECTIONS,
  MicroMockPaper,
  MicroMockReport,
  MistakeItem,
  MockExamEntry,
  PracticeRecord,
  UserPreferences,
  evaluatePace,
  generateMicroMockPaper,
  scoreMicroMockPaper,
  uid,
} from '@xingce/core';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playStageChime, playTilePopSound } from '../utils/sound';

interface MicroMockPageProps {
  preferences: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onAddMockExam: (entry: MockExamEntry) => void;
  onBack: () => void;
}

function formatClockMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const MicroMockPage: React.FC<MicroMockPageProps> = ({
  preferences,
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onAddMockExam,
  onBack,
}) => {
  const [stage, setStage] = useState<'ready' | 'exam' | 'report'>('ready');
  const [paper, setPaper] = useState<MicroMockPaper>(() => generateMicroMockPaper());
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [report, setReport] = useState<MicroMockReport | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    return registerBackHandler(() => {
      if (stage === 'exam') {
        setStage('ready');
        return true;
      }
      onBack();
      return true;
    });
  }, [stage, onBack]);

  useEffect(() => {
    if (stage !== 'exam') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  const handleSubmitPaper = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const durationSec = Math.max(5, Math.round((Date.now() - startTimeRef.current) / 1000));
    const scored = scoreMicroMockPaper(paper, answers, durationSec);
    setReport(scored);
    setStage('report');
    playStageChime(preferences.soundEnabled);
    triggerHaptic('success');

    const bySection = new Map(scored.sectionStats.map((s) => [s.sectionId, s.accuracyPct]));
    onAddMockExam({
      id: uid('mock'),
      timestamp: Date.now(),
      title: '小岸 25 题全科微模考',
      totalScore: scored.accuracyPct,
      verbalAcc: bySection.get('verbal'),
      quantAcc: bySection.get('quant'),
      logicAcc: bySection.get('judgment'),
      dataAcc: bySection.get('data_analysis'),
      commonAcc: bySection.get('common_sense'),
      note: scored.advice,
    });

    const mistakes: MistakeItem[] = scored.wrongItems
      .filter((w) => w.userAnswer !== '未作答')
      .map((w) => ({
        id: uid('mis'),
        timestamp: Date.now(),
        category: w.item.question.category,
        subType: w.item.question.subType,
        subTypeLabel: `微模考·${w.item.sectionLabel}`,
        prompt: w.item.question.prompt,
        materialText: w.item.question.materialText,
        userAnswer: w.userAnswer,
        expectedAnswer: w.expectedAnswer,
        formula: w.item.question.formula,
        explanation: w.item.question.explanation,
        mastered: false,
        questionSnapshot: w.item.question,
      }));

    const rec: PracticeRecord = {
      id: uid('rec'),
      timestamp: Date.now(),
      category: 'data_analysis',
      subType: 'micro_mock_25',
      subTypeLabel: '25 题全科微模考',
      totalCount: scored.totalCount,
      correctCount: scored.correctCount,
      durationMs: durationSec * 1000,
      paceGrade: evaluatePace(durationSec * 1000, scored.totalCount),
      evaluationKind: 'objective',
    };
    onCompleteSession(rec, mistakes);
  };

  useEffect(() => {
    if (stage === 'exam' && secondsLeft === 0 && !submittedRef.current) {
      handleSubmitPaper();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, secondsLeft]);

  const startFreshExam = () => {
    triggerHaptic('light');
    submittedRef.current = false;
    setPaper(generateMicroMockPaper());
    setAnswers({});
    setIdx(0);
    setSecondsLeft(25 * 60);
    setReport(null);
    startTimeRef.current = Date.now();
    setStage('exam');
  };

  // ==================== 1. READY SCREEN ====================
  if (stage === 'ready') {
    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={onBack}>
            <ChevronLeft size={20} /> 学习
          </button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>全科 25 题微模考</span>
          <span style={{ width: 54 }} />
        </div>

        <div className="card card-blue" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            <Award size={15} /> 便携考场模拟 · 五大行测模块全覆盖
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>25 分钟浓缩整卷</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.7 }}>
            每个板块随机抽选 5 道高频母题，考完生成五维能力雷达图，自动记入模考台账并收集已答错题。
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
            {MICRO_MOCK_SECTIONS.map((s) => (
              <div
                key={s.id}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700 }}>{s.label}</span>
                <span className="tabular" style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>
                  {s.count} 题
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '13px', fontSize: 16, marginTop: 18 }}
            onClick={startFreshExam}
          >
            进入考场开始计时（25:00）
          </button>
        </div>
      </div>
    );
  }

  // ==================== 2. REPORT SCREEN ====================
  if (stage === 'report' && report) {
    // Compute 5-axis SVG pentagon points
    const cx = 110;
    const cy = 110;
    const maxR = 72;
    const radarPolygon = report.sectionStats
      .map((st, i) => {
        const angle = (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
        const r = (Math.max(12, st.accuracyPct) / 100) * maxR;
        return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
      })
      .join(' ');

    const outerPolygon = [0, 1, 2, 3, 4]
      .map((i) => {
        const angle = (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
        return `${(cx + maxR * Math.cos(angle)).toFixed(1)},${(cy + maxR * Math.sin(angle)).toFixed(1)}`;
      })
      .join(' ');

    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={onBack}>
            <ChevronLeft size={20} /> 返回首页
          </button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>微模考诊断战报</span>
          <button
            type="button"
            className="btn btn-soft btn-pill"
            style={{ fontSize: 12, padding: '5px 10px' }}
            onClick={startFreshExam}
          >
            <RotateCcw size={13} /> 重测一套
          </button>
        </div>

        <div className="card card-blue" style={{ padding: 18, textAlign: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>综合正确率</div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 800, color: 'var(--text)', marginTop: 4 }}>
            {report.accuracyPct}%
          </div>
          <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            答对 {report.correctCount} / {report.totalCount} 题 · 耗时 {formatClockMmSs(report.durationSeconds)}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 10, lineHeight: 1.5, background: 'var(--surface)', padding: '10px 12px', borderRadius: 14 }}>
            {report.advice}
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <strong style={{ fontSize: 16 }}>五大板块能力雷达</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', gap: 12, marginTop: 10 }}>
            <svg width="220" height="220" viewBox="0 0 220 220" aria-label="五大板块能力雷达图">
              <polygon points={outerPolygon} fill="var(--surface-alt)" stroke="var(--border-strong)" strokeWidth="1.5" />
              <polygon points={radarPolygon} fill="rgba(0, 122, 255, 0.25)" stroke="var(--accent)" strokeWidth="2.5" />
              {report.sectionStats.map((st, i) => {
                const angle = (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
                const lx = cx + (maxR + 22) * Math.cos(angle);
                const ly = cy + (maxR + 22) * Math.sin(angle);
                return (
                  <text
                    key={st.sectionId}
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="var(--text)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {st.sectionLabel.slice(0, 2)} {st.accuracyPct}%
                  </text>
                );
              })}
            </svg>

            <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {report.sectionStats.map((st) => (
                <div key={st.sectionId} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                    <span>{st.sectionLabel}</span>
                    <span className="tabular" style={{ color: st.accuracyPct >= 80 ? 'var(--good)' : st.accuracyPct < 60 ? 'var(--bad)' : 'var(--accent)' }}>
                      {st.correctCount}/{st.totalCount} ({st.accuracyPct}%)
                    </span>
                  </div>
                  <div style={{ height: 6, borderRadius: 999, background: 'var(--surface-alt)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${st.accuracyPct}%`,
                        height: '100%',
                        background: st.accuracyPct >= 80 ? 'var(--good)' : st.accuracyPct < 60 ? 'var(--bad)' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ fontSize: 16 }}>
            错题与未答核查（{report.wrongItems.length} 题）
          </strong>
          {report.wrongItems.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--good)', fontWeight: 600 }}>
              全卷 25 题全部满分通过！
            </div>
          ) : (
            report.wrongItems.map((w) => (
              <div
                key={w.item.question.id}
                style={{
                  border: '1px solid var(--border-strong)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>
                  第 {w.item.index + 1} 题 · {w.item.sectionLabel}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
                  {w.item.question.prompt}
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 12, marginTop: 2 }}>
                  <span style={{ color: 'var(--bad)' }}>
                    <XCircle size={12} /> 你的作答：{w.userAnswer}
                  </span>
                  <span style={{ color: 'var(--good)' }}>
                    <CheckCircle2 size={12} /> 正解：{w.expectedAnswer}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {w.item.question.explanation}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // ==================== 3. EXAM SCREEN ====================
  const currentItem = paper.items[idx];
  const q = currentItem.question;
  const pickedId = answers[idx];
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 10 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={() => setStage('ready')}>
          <ChevronLeft size={20} /> 退出
        </button>
        <span
          className="tabular"
          style={{
            fontSize: 14,
            fontWeight: 800,
            color: secondsLeft <= 120 ? 'var(--bad)' : 'var(--accent)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Clock3 size={14} /> {formatClockMmSs(secondsLeft)}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 32, height: 32 }}
            onClick={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
            aria-label="音效开关"
          >
            {preferences.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenCheatsheet} aria-label="速查">
            <BookOpen size={14} />
          </button>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenScratchpad} aria-label="草稿">
            <PenTool size={14} />
          </button>
        </div>
      </div>

      {/* 25-Question Compact Navigator */}
      <div className="card" style={{ padding: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)', gap: 4 }}>
          {paper.items.map((it, i) => {
            const done = answers[i] !== undefined;
            const active = i === idx;
            return (
              <button
                key={it.question.id}
                type="button"
                className="tabular"
                onClick={() => setIdx(i)}
                style={{
                  borderRadius: 10,
                  padding: '5px 0',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
                  background: active
                    ? 'var(--accent-soft)'
                    : done
                      ? 'var(--accent)'
                      : 'var(--surface)',
                  color: active ? 'var(--accent)' : done ? '#ffffff' : 'var(--text)',
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
            第 {idx + 1}/25 题 · {currentItem.sectionLabel}
          </span>
          <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            已答 {answeredCount}/25
          </span>
        </div>

        {q.materialText && (
          <div
            style={{
              background: 'var(--surface-alt)',
              borderRadius: 14,
              padding: '10px 12px',
              fontSize: 13,
              color: 'var(--text-secondary)',
              lineHeight: 1.7,
              marginBottom: 10,
              whiteSpace: 'pre-line',
            }}
          >
            {q.materialText}
          </div>
        )}

        {q.materialTable && (
          <div style={{ overflowX: 'auto', marginBottom: 10 }}>
            <table className="tabular" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, border: '1px solid var(--border-strong)' }}>
              <thead>
                <tr style={{ background: 'var(--surface-alt)' }}>
                  {q.materialTable.headers.map((h) => (
                    <th key={h} style={{ padding: '6px 8px', textAlign: 'left', borderBottom: '1px solid var(--border-strong)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.materialTable.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci} style={{ padding: '5px 8px', borderBottom: '1px solid var(--border)' }}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
          {q.prompt}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {(q.options ?? []).map((opt) => {
            const isPicked = pickedId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playTilePopSound(preferences.soundEnabled, idx);
                  triggerHaptic('light');
                  setAnswers((prev) => ({ ...prev, [idx]: opt.id }));
                }}
                style={{
                  border: isPicked ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
                  background: isPicked ? 'var(--accent-soft)' : 'var(--surface)',
                  borderRadius: 14,
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    background: isPicked ? 'var(--accent)' : 'var(--surface-alt)',
                    color: isPicked ? '#ffffff' : 'var(--text)',
                    fontSize: 12,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {opt.id}
                </span>
                <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.5 }}>
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '11px', fontSize: 14 }}
            disabled={idx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
          >
            上一题
          </button>
          {idx + 1 < paper.items.length ? (
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ padding: '11px', fontSize: 14 }}
              onClick={() => setIdx((i) => Math.min(paper.items.length - 1, i + 1))}
            >
              下一题
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ padding: '11px', fontSize: 14 }}
              onClick={handleSubmitPaper}
            >
              交卷出报告（{answeredCount}/25）
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
