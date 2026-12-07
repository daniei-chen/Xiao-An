import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  Clock3,
  Eye,
  Flame,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  FsrsRating,
  SyncPayload,
  computeCircadianRhythm,
  computeScorePrediction,
  computeUrgentRescueQueue,
  scheduleFsrsCard,
} from '@xingce/core';
import { triggerHaptic, registerBackHandler } from '../utils/nativeBridge';

interface CognitiveRadarPageProps {
  payload: SyncPayload;
  onSaveFsrsState: (state: ReturnType<typeof scheduleFsrsCard>) => void;
  onBack: () => void;
}

export const CognitiveRadarPage: React.FC<CognitiveRadarPageProps> = ({
  payload,
  onSaveFsrsState,
  onBack,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  const rescueQueue = useMemo(
    () =>
      computeUrgentRescueQueue(
        payload.idiomProgress,
        payload.mistakes,
        payload.theoryProgress,
        payload.fsrsStates,
        nowMs,
        8
      ),
    [payload.idiomProgress, payload.mistakes, payload.theoryProgress, payload.fsrsStates, nowMs]
  );

  const prediction = useMemo(
    () => computeScorePrediction(payload.records, payload.mistakes, payload.mockExams),
    [payload.records, payload.mistakes, payload.mockExams]
  );

  const circadian = useMemo(
    () => computeCircadianRhythm(payload.records, payload.focusSessions),
    [payload.records, payload.focusSessions]
  );

  const topCard = rescueQueue[0];

  const handleRateCard = (rating: FsrsRating) => {
    if (!topCard) return;
    triggerHaptic('light');
    const prev = payload.fsrsStates?.[topCard.id];
    const next = scheduleFsrsCard(prev, rating, Date.now(), topCard.id);
    onSaveFsrsState(next);
    setRevealed(false);
    setNowMs(Date.now());
  };

  // Build SVG 6-axis radar coordinates
  const radarPoints = useMemo(() => {
    const cx = 120;
    const cy = 110;
    const maxR = 78;
    return prediction.axes.map((ax, i) => {
      const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      const ratio = Math.max(0.15, Math.min(1, ax.score / 100));
      return {
        ...ax,
        x: cx + Math.cos(angle) * maxR * ratio,
        y: cy + Math.sin(angle) * maxR * ratio,
        lx: cx + Math.cos(angle) * (maxR + 22),
        ly: cy + Math.sin(angle) * (maxR + 18),
      };
    });
  }, [prediction]);

  const polygonStr = radarPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="app-shell app-shell--no-tab">
      <div className="ios-nav-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          type="button"
          className="btn"
          style={{ background: 'transparent', color: 'var(--accent)', padding: '4px 6px', fontSize: 14, boxShadow: 'none' }}
          onClick={onBack}
        >
          <ChevronLeft size={18} /> 返回
        </button>
        <span style={{ fontSize: 16, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Activity size={16} color="var(--accent)" /> FSRS-5 抢救 &amp; 分数预测
        </span>
        <span style={{ width: 48 }} />
      </div>

      {/* 1. FSRS-5 90-Second Rescue Card */}
      <div className="card card-blue" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Flame size={15} color="var(--warn)" /> 90 秒临界遗忘抢救队列
          </strong>
          <span className="chip active tabular" style={{ fontSize: 11, padding: '4px 10px' }}>
            待抢救 {rescueQueue.length} 项
          </span>
        </div>

        {topCard ? (
          <>
            <div style={{ background: 'var(--surface-elevated)', padding: 14, borderRadius: 14, border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                <span>{topCard.kindLabel} · {topCard.dueLabel}</span>
                <span className="tabular">提取率 {Math.round(topCard.retrievability * 100)}%</span>
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>{topCard.title}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{topCard.subtitle}</div>
              {revealed ? (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 13, lineHeight: 1.5, color: 'var(--accent)', fontWeight: 600 }}>
                  {topCard.answer}
                </div>
              ) : null}
            </div>

            {!revealed ? (
              <button type="button" className="btn btn-primary btn-pill" style={{ width: '100%', padding: 11, fontSize: 14 }} onClick={() => setRevealed(true)}>
                <Eye size={15} /> 回忆并翻开答案
              </button>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {(
                  [
                    { r: 1 as FsrsRating, label: '重来', color: 'var(--bad)' },
                    { r: 2 as FsrsRating, label: '困难', color: 'var(--warn)' },
                    { r: 3 as FsrsRating, label: '良好', color: 'var(--accent)' },
                    { r: 4 as FsrsRating, label: '秒记', color: 'var(--good)' },
                  ]
                ).map((btn) => (
                  <button
                    key={btn.r}
                    type="button"
                    className="btn btn-tonal btn-pill"
                    style={{ fontSize: 12, padding: '9px 6px', color: btn.color }}
                    onClick={() => handleRateCard(btn.r)}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* 2. 6-Subject Radar + Score Predictor + ROI Prescription */}
      <div className="tablet-2col" style={{ gap: 12 }}>
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14 }}>六科能力雷达图</strong>
            <span className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
              预估 {prediction.estimatedScore} 分
            </span>
          </div>

          <svg viewBox="0 0 240 220" style={{ width: '100%', maxWidth: 260 }}>
            {[0.4, 0.7, 1].map((scale) => (
              <circle key={scale} cx="120" cy="110" r={78 * scale} fill="none" stroke="var(--border-strong)" strokeDasharray="3 3" />
            ))}
            <polygon points={polygonStr} fill="var(--accent-soft-strong)" stroke="var(--accent)" strokeWidth="2" />
            {radarPoints.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={p.y} r="3.5" fill="var(--accent)" />
                <text x={p.lx} y={p.ly} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)">
                  {p.label} {p.score}%
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={15} color="var(--accent)" /> AI 每周提分处方（ROI Top 3）
          </strong>
          {prediction.topRoiTargets.map((t) => (
            <div key={t.axisId} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
                <span>{t.label}（{t.currentAcc}%）</span>
                <span style={{ color: 'var(--good)' }}>+{t.potentialGain} 分潜力</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>{t.reason}</div>
            </div>
          ))}
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {prediction.weeklyPrescription[0]}
          </div>
        </div>
      </div>

      {/* 3. 24-Hour Circadian Learning Rhythm */}
      <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Clock3 size={15} color="var(--accent)" /> 24 小时个人生物钟节律
          </strong>
          <span className="chip active" style={{ fontSize: 11, padding: '4px 10px' }}>
            黄金时段：{circadian.goldenStudyLabel}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} className="tabular">
          {circadian.slots.map((s) => (
            <div key={s.id} className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{s.label} <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{s.hoursHint}</span></div>
              <div style={{ fontSize: 14, fontWeight: 800, color: s.accuracy >= 75 ? 'var(--good)' : 'var(--accent)', marginTop: 2 }}>
                {s.questions > 0 ? `${s.accuracy}% · ${s.questions}题` : '暂无样本'}
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <TrendingUp size={14} color="var(--accent)" />
          <span>{circadian.advice}</span>
        </div>
      </div>
    </div>
  );
};
