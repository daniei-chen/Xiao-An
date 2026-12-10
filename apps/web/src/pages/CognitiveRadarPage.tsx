import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Flame,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  FsrsRating,
  PracticeRecord,
  SyncPayload,
  buildIdiomTransferPlan,
  computeCircadianRhythm,
  computeScorePrediction,
  computeUrgentRescueQueue,
  scheduleFsrsCard,
} from '@xingce/core';
import { triggerHaptic, registerBackHandler } from '../utils/nativeBridge';

interface CognitiveRadarPageProps {
  payload: SyncPayload;
  onSaveFsrsState: (state: ReturnType<typeof scheduleFsrsCard>) => void;
  onOpenMistakes?: () => void;
  onOpenFirstAid?: () => void;
  onBack: () => void;
}

const QUANT_CATS = new Set(['basic_calc', 'data_analysis', 'one_table', 'number_series', 'quant_templates']);
const VERBAL_CATS = new Set(['idioms', 'common_sense', 'theory', 'shenlun']);
const CIRCADIAN_SLOTS = [
  { label: '清晨', hoursHint: '05–08时', test: (h: number) => h >= 5 && h < 8 },
  { label: '上午', hoursHint: '08–12时', test: (h: number) => h >= 8 && h < 12 },
  { label: '午间', hoursHint: '12–14时', test: (h: number) => h >= 12 && h < 14 },
  { label: '下午', hoursHint: '14–18时', test: (h: number) => h >= 14 && h < 18 },
  { label: '晚间', hoursHint: '18–22时', test: (h: number) => h >= 18 && h < 22 },
  { label: '深夜', hoursHint: '22–05时', test: (h: number) => h >= 22 || h < 5 },
];

function findBestSlotLabel(records: PracticeRecord[], cats: Set<string>): string {
  const scored = CIRCADIAN_SLOTS.map((slot) => {
    const list = records.filter((r) => cats.has(r.category) && slot.test(new Date(r.timestamp).getHours()));
    const questions = list.reduce((s, r) => s + r.totalCount, 0);
    const correct = list.reduce((s, r) => s + r.correctCount, 0);
    return {
      label: slot.label,
      hoursHint: slot.hoursHint,
      questions,
      acc: questions > 0 ? Math.round((correct / questions) * 100) : 0,
    };
  })
    .filter((s) => s.questions >= 3)
    .sort((a, b) => b.acc - a.acc || b.questions - a.questions);
  if (scored.length === 0) return '样本积累中';
  const top = scored[0];
  return `${top.label} (${top.hoursHint}) · ${top.acc}%`;
}

export const CognitiveRadarPage: React.FC<CognitiveRadarPageProps> = ({
  payload,
  onSaveFsrsState,
  onOpenMistakes,
  onOpenFirstAid,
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

  const dueMistakesCount = useMemo(
    () => payload.mistakes.filter((m) => !m.mastered && (!m.nextReviewAt || m.nextReviewAt <= nowMs)).length,
    [payload.mistakes, nowMs]
  );

  const dueTransferCount = useMemo(
    () => buildIdiomTransferPlan(payload.mistakes, nowMs).queue.length,
    [payload.mistakes, nowMs]
  );

  const quantBestSlot = useMemo(() => findBestSlotLabel(payload.records, QUANT_CATS), [payload.records]);
  const verbalBestSlot = useMemo(() => findBestSlotLabel(payload.records, VERBAL_CATS), [payload.records]);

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
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const ratio = Math.max(0.15, Math.min(1, ax.score / 100));
      const textAnchor: 'start' | 'middle' | 'end' = cos > 0.25 ? 'start' : cos < -0.25 ? 'end' : 'middle';
      return {
        ...ax,
        x: cx + cos * maxR * ratio,
        y: cy + sin * maxR * ratio,
        lx: cx + cos * (maxR + (Math.abs(cos) > 0.25 ? 10 : 0)),
        ly: cy + sin * (maxR + (Math.abs(cos) > 0.25 ? 8 : 16)),
        textAnchor,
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
        {onOpenFirstAid ? (
          <button
            type="button"
            className="btn"
            style={{ background: 'transparent', color: 'var(--accent)', padding: '4px 6px', fontSize: 13, boxShadow: 'none' }}
            onClick={() => {
              triggerHaptic('light');
              onOpenFirstAid();
            }}
          >
            急救包
          </button>
        ) : (
          <span style={{ width: 48 }} />
        )}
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
        ) : (
          <div style={{ background: 'var(--surface-elevated)', padding: 14, borderRadius: 14, border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>当前没有到达遗忘临界线的卡片</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              保持当前节奏即可；新的练习记录和错题会自动进入 FSRS 记忆调度。
            </div>
            {onOpenMistakes ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ alignSelf: 'flex-start', padding: '8px 14px', fontSize: 13 }}
                onClick={onOpenMistakes}
              >
                去复盘错题本 <ChevronRight size={14} />
              </button>
            ) : null}
          </div>
        )}

        {onOpenMistakes && (dueMistakesCount > 0 || dueTransferCount > 0) ? (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              borderRadius: 14,
              background: 'var(--surface-elevated)',
              border: '1px solid var(--border)',
            }}
          >
            <span className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
              复盘联动：到期错题 {dueMistakesCount} · 新题复测 {dueTransferCount}
            </span>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '5px 11px', fontSize: 12, flexShrink: 0 }}
              onClick={onOpenMistakes}
            >
              去处理
            </button>
          </div>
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

          <svg viewBox="-30 0 300 220" style={{ width: '100%', maxWidth: 300 }}>
            {[0.4, 0.7, 1].map((scale) => (
              <circle key={scale} cx="120" cy="110" r={78 * scale} fill="none" stroke="var(--border-strong)" strokeDasharray="3 3" />
            ))}
            <polygon points={polygonStr} fill="var(--accent-soft-strong)" stroke="var(--accent)" strokeWidth="2" />
            {radarPoints.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={p.y} r="3.5" fill="var(--accent)" />
                <text x={p.lx} y={p.ly} textAnchor={p.textAnchor} dominantBaseline="central" fontSize="10" fontWeight="700" fill="var(--text)">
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

        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>理科速算最佳时段</div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{quantBestSlot}</div>
          </div>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>文科记忆最佳时段</div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{verbalBestSlot}</div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <TrendingUp size={14} color="var(--accent)" />
          <span>{circadian.advice}</span>
        </div>
      </div>
    </div>
  );
};
