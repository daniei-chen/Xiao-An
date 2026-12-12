import React, { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import {
  SHENLUN_16SET_HIGH_RISK_CASES,
  SHENLUN_BUDGET_PRESETS,
  SHENLUN_DIALECTICAL_ESSAYS,
  SHENLUN_ERROR_DIAGNOSIS_CASES,
  SHENLUN_EXAM_REDLINES,
  SHENLUN_POINT_SPOT_DRILLS,
  SHENLUN_SUPERORDINATE_DRILLS,
  ShenlunErrorCase,
  ShenlunExamRedline,
  buildSuperordinateBatch,
  computeShenlunSpaceBudget,
} from '@xingce/core';
import { PaginationBar } from '../../components/ui/PaginationBar';
import { triggerHaptic } from '../../utils/nativeBridge';

/**
 * Extracted interactive sub-views for ShenlunPage's redlines/diagnosis/cases/superordinate/budget/dialectical panels.
 */
export const ShenlunPracticePanels: React.FC = () => {
  const [redlineGroup, setRedlineGroup] = useState<'全部' | ShenlunExamRedline['group']>('全部');
  const [checkedRedlines, setCheckedRedlines] = useState<Set<string>>(() => new Set());
  const [redlineSubView, setRedlineSubView] = useState<
    'rules' | 'diagnosis' | 'spot' | 'cases' | 'superordinate' | 'budget' | 'dialectical'
  >('rules');
  const [diagRootFilter, setDiagRootFilter] = useState<'全部' | ShenlunErrorCase['rootCause']>('全部');
  const [diagPage, setDiagPage] = useState(0);
  const [diagRevealed, setDiagRevealed] = useState<Set<string>>(() => new Set());
  const [spotIdx, setSpotIdx] = useState(0);
  const [supDomain, setSupDomain] = useState<
    '全部' | '民生服务' | '数字治理' | '产业发展' | '法治监管' | '文化生态' | '基层减负'
  >('全部');
  const [supPage, setSupPage] = useState(0);
  const [supQuiz, setSupQuiz] = useState<ReturnType<typeof buildSuperordinateBatch> | null>(null);
  const [supIdx, setSupIdx] = useState(0);
  const [supPicked, setSupPicked] = useState<number | null>(null);
  const [supHits, setSupHits] = useState(0);
  const [supDone, setSupDone] = useState(false);
  const [budgetPresetId, setBudgetPresetId] = useState(SHENLUN_BUDGET_PRESETS[0].id);
  const [budgetIntroPct, setBudgetIntroPct] = useState(28);
  const [spotPickedMap, setSpotPickedMap] = useState<Record<string, string[]>>({});
  const [spotRevealedAll, setSpotRevealedAll] = useState(false);

  const diagFiltered = SHENLUN_ERROR_DIAGNOSIS_CASES.filter(
    (c) => diagRootFilter === '全部' || c.rootCause === diagRootFilter
  );
  const diagPageCount = Math.max(1, Math.ceil(diagFiltered.length / 10));
  const safeDiagPage = Math.min(diagPage, diagPageCount - 1);
  const curSpot = SHENLUN_POINT_SPOT_DRILLS[Math.min(spotIdx, SHENLUN_POINT_SPOT_DRILLS.length - 1)];
  const pickedSpanIds = curSpot ? (spotPickedMap[curSpot.id] ?? []) : [];
  const pickedSet = new Set(pickedSpanIds);
  const totalPointSpans = curSpot ? curSpot.spans.filter((s) => s.isPoint).length : 0;
  const hitPointSpans = curSpot ? curSpot.spans.filter((s) => s.isPoint && pickedSet.has(s.id)).length : 0;

  return (
    <>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {([
          { id: 'rules', label: '10条死规矩' },
          { id: 'diagnosis', label: '50例诊断' },
          { id: 'spot', label: '20题划点' },
          { id: 'cases', label: '14题真题病历' },
          { id: 'superordinate', label: '60上位词特训' },
          { id: 'budget', label: '篇幅预算器' },
          { id: 'dialectical', label: '12辩证立意' },
        ] as const).map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`chip ${redlineSubView === opt.id ? 'chip--active' : ''}`}
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setRedlineSubView(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {redlineSubView === 'rules' && (
        <>
          <div className="card card-blue" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  考场 10 条死规矩 · 改写对照
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  源自 16 套真卷 80 题共性掉分复盘 · 点卡片标记自查完成
                </div>
              </div>
              {checkedRedlines.size > 0 ? (
                <button
                  type="button"
                  className="chip"
                  style={{ padding: '4px 10px', fontSize: 11 }}
                  onClick={() => setCheckedRedlines(new Set())}
                >
                  重置
                </button>
              ) : null}
            </div>
            <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(0, 122, 255, 0.14)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.round((checkedRedlines.size / SHENLUN_EXAM_REDLINES.length) * 100)}%`,
                    background: 'var(--good)',
                    borderRadius: 99,
                    transition: 'width 0.25s ease',
                  }}
                />
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                已自查 {checkedRedlines.size} / {SHENLUN_EXAM_REDLINES.length}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['全部', '小题六条', '大作文四条'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip ${redlineGroup === g ? 'active' : ''}`}
                  style={{ padding: '5px 12px', fontSize: 12 }}
                  onClick={() => setRedlineGroup(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="tablet-2col" style={{ gap: 10 }}>
            {SHENLUN_EXAM_REDLINES.filter((r) => redlineGroup === '全部' || r.group === redlineGroup).map((item) => {
              const checked = checkedRedlines.has(item.id);
              return (
                <div
                  key={item.id}
                  className="card"
                  style={{
                    padding: 16,
                    borderRadius: 24,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    borderColor: checked ? 'rgba(52, 199, 89, 0.45)' : undefined,
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    setCheckedRedlines((prev) => {
                      const next = new Set(prev);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      return next;
                    });
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#ffffff',
                          background: item.group === '小题六条' ? '#007AFF' : '#5856D6',
                          padding: '2px 8px',
                          borderRadius: 999,
                          flexShrink: 0,
                        }}
                      >
                        {item.code}
                      </span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{item.title}</span>
                    </div>
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 999,
                        border: checked ? 'none' : '1.5px solid var(--border-strong)',
                        background: checked ? 'var(--good)' : 'transparent',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {checked ? <Check size={13} /> : null}
                    </span>
                  </div>

                  <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                    {item.rule}
                  </div>

                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--bad)', background: 'rgba(255, 59, 48, 0.08)', padding: '8px 10px', borderRadius: 14 }}>
                    <strong>失分写法：</strong>{item.badSample}
                  </div>

                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--good)', background: 'rgba(52, 199, 89, 0.1)', padding: '8px 10px', borderRadius: 14 }}>
                    <strong>改写示范：</strong>{item.goodSample}
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
                    {item.checkpoint}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {redlineSubView === 'diagnosis' && (
        <>
          <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
              申论常见 50 例错因对比诊断
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              点击卡片先识别丢分病灶，再翻看高分改写对照
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['全部', '先细后粗', '缺上位词', '脱离材料', '格式串位', '立意跑偏'] as const).map((rc) => (
                <button
                  key={rc}
                  type="button"
                  className={`chip ${diagRootFilter === rc ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => {
                    setDiagRootFilter(rc);
                    setDiagPage(0);
                  }}
                >
                  {rc}
                </button>
              ))}
            </div>
          </div>
          <div className="tablet-2col" style={{ gap: 10 }}>
            {diagFiltered.slice(safeDiagPage * 10, safeDiagPage * 10 + 10).map((item) => {
              const open = diagRevealed.has(item.id);
              return (
                <div
                  key={item.id}
                  className="card"
                  style={{ padding: 14, borderRadius: 24, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }}
                  onClick={() => {
                    triggerHaptic('light');
                    setDiagRevealed((prev) => {
                      const next = new Set(prev);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      return next;
                    });
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 8px', borderRadius: 999 }}>
                      {item.rootCause} · {item.questionType}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.paperRef}</span>
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--bad)', background: 'rgba(255, 59, 48, 0.08)', padding: '8px 10px', borderRadius: 14 }}>
                    <strong>失分作答：</strong>{item.flawedDraft}
                  </div>
                  {open ? (
                    <>
                      <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)', padding: '4px 6px' }}>
                        <strong>错因诊断：</strong>{item.diagnosis}
                      </div>
                      <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--good)', background: 'rgba(52, 199, 89, 0.1)', padding: '8px 10px', borderRadius: 14 }}>
                        <strong>高分改写：</strong>{item.upgradedDraft}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
                      点击查看错因诊断与高分改写
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <PaginationBar
            page={safeDiagPage}
            pageCount={diagPageCount}
            totalItems={diagFiltered.length}
            unitLabel="例"
            ariaLabel="错因诊断分页"
            onChangePage={setDiagPage}
          />
        </>
      )}

      {redlineSubView === 'spot' && curSpot && (
        <>
          <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                {curSpot.sourceTag} · 第 {spotIdx + 1}/{SHENLUN_POINT_SPOT_DRILLS.length} 题
              </span>
              <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--good)' }}>
                已划出得分点 {hitPointSpans} / {totalPointSpans}
              </span>
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{curSpot.title}</div>
            <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
              {curSpot.questionPrompt}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => setSpotRevealedAll((v) => !v)}
              >
                {spotRevealedAll ? '收起解析答案' : '全部揭晓解析'}
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => {
                  setSpotRevealedAll(false);
                  setSpotPickedMap((prev) => ({ ...prev, [curSpot.id]: [] }));
                }}
              >
                重置本题
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {curSpot.spans.map((sp) => {
              const chosen = pickedSet.has(sp.id) || spotRevealedAll;
              return (
                <button
                  key={sp.id}
                  type="button"
                  className="card"
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: 18,
                    border: chosen
                      ? `1.5px solid ${sp.isPoint ? 'var(--good)' : 'var(--bad)'}`
                      : '0.5px solid var(--border)',
                    background: chosen
                      ? sp.isPoint
                        ? 'rgba(52, 199, 89, 0.1)'
                        : 'rgba(255, 59, 48, 0.08)'
                      : 'var(--surface-elevated)',
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    setSpotPickedMap((prev) => {
                      const cur = prev[curSpot.id] ?? [];
                      const next = cur.includes(sp.id) ? cur.filter((x) => x !== sp.id) : [...cur, sp.id];
                      return { ...prev, [curSpot.id]: next };
                    });
                  }}
                >
                  <div style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text)', fontWeight: 600 }}>
                    {sp.text}
                  </div>
                  {chosen ? (
                    <div style={{ fontSize: 12, lineHeight: 1.5, marginTop: 6, color: sp.isPoint ? 'var(--good)' : 'var(--bad)' }}>
                      <strong>{sp.isPoint ? '✓ 得分点：' : '× 干扰/背景句：'}</strong>
                      {sp.reason}
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 4 }}>
                      点击判定是否为核心得分点
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <PaginationBar
            page={spotIdx}
            pageCount={SHENLUN_POINT_SPOT_DRILLS.length}
            totalItems={SHENLUN_POINT_SPOT_DRILLS.length}
            unitLabel="题"
            ariaLabel="材料划点题目翻页"
            onChangePage={(p) => {
              setSpotIdx(p);
              setSpotRevealedAll(false);
            }}
          />
        </>
      )}

      {redlineSubView === 'cases' && (
        <>
          <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
              16 套真题档案 · 14 道低分重灾区病历复盘
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              全部源于 2025.10–11 完成的 16 套真卷（均分地市 75.25 / 执法 74.00 / 副省 70.00）得分率 ≤ 61.4% 题单，定位高频丢分根因。
            </div>
          </div>
          <div className="tablet-2col" style={{ gap: 10 }}>
            {SHENLUN_16SET_HIGH_RISK_CASES.map((cs) => (
              <div key={cs.id} className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="chip chip--active" style={{ fontSize: 11, padding: '3px 8px' }}>
                    {cs.setCode} · {cs.paperName} {cs.questionNo}
                  </span>
                  <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--bad)' }}>
                    {cs.score}/{cs.fullScore}（{cs.ratePct}%）
                  </span>
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                  病根标签：{cs.rootCauseTag} · {cs.questionType}
                </div>
                <div style={{ fontSize: 12, color: 'var(--bad)', background: 'rgba(255,59,48,0.08)', padding: '8px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                  <strong>病灶：</strong>{cs.symptomSummary}
                </div>
                <div style={{ fontSize: 12, color: 'var(--good)', background: 'rgba(52,199,89,0.1)', padding: '8px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                  <strong>止血方案：</strong>{cs.fixRule}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {redlineSubView === 'superordinate' && (() => {
        const supFiltered = SHENLUN_SUPERORDINATE_DRILLS.filter(
          (d) => supDomain === '全部' || d.domain === supDomain,
        );
        const supPageCount = Math.max(1, Math.ceil(supFiltered.length / 8));
        const safeSupPage = Math.min(supPage, supPageCount - 1);
        const curQ = supQuiz?.[supIdx];

        return (
          <>
            <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                    60 组「材料具体做法 → 4~6 字上位总括词」特训
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    专治「只抄表层、不戴小标题」每题固定丢 2–4 分难题
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ fontSize: 12, padding: '8px 14px' }}
                  onClick={() => {
                    triggerHaptic('light');
                    setSupQuiz(buildSuperordinateBatch(8, supDomain));
                    setSupIdx(0);
                    setSupPicked(null);
                    setSupHits(0);
                    setSupDone(false);
                  }}
                >
                  <Sparkles size={14} /> 8 题上位词快测
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['全部', '民生服务', '数字治理', '产业发展', '法治监管', '文化生态', '基层减负'] as const).map((dm) => (
                  <button
                    key={dm}
                    type="button"
                    className={`chip ${supDomain === dm ? 'chip--active' : ''}`}
                    style={{ fontSize: 12, padding: '5px 10px' }}
                    onClick={() => {
                      setSupDomain(dm);
                      setSupPage(0);
                    }}
                  >
                    {dm}
                  </button>
                ))}
              </div>
            </div>

            {supQuiz ? (
              <div className="card" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {supDone ? (
                  <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>
                      本轮命中 {supHits} / {supQuiz.length} 组上位词
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      记住「申4」铁律：4~6 字动宾上位小标题定位踩分，原词具体抓落实！
                    </div>
                    <button type="button" className="btn btn-primary btn-pill" style={{ padding: '10px 16px' }} onClick={() => setSupQuiz(null)}>
                      返回 60 组列表
                    </button>
                  </div>
                ) : curQ ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                        {curQ.domain} · 第 {supIdx + 1}/{supQuiz.length}
                      </span>
                      <button type="button" className="chip" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => setSupQuiz(null)}>
                        退出测验
                      </button>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
                      材料原句：{curQ.materialCue}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--bad)' }}>低分平铺抄法：{curQ.naiveCopy}</div>
                    <div className="tablet-2col" style={{ gap: 8 }}>
                      {curQ.options.map((opt, oi) => {
                        const picked = supPicked !== null;
                        const isAns = oi === curQ.answerIndex;
                        const isSelected = supPicked === oi;
                        return (
                          <button
                            key={opt}
                            type="button"
                            className="card"
                            style={{
                              padding: 12,
                              borderRadius: 14,
                              textAlign: 'left',
                              fontSize: 14,
                              fontWeight: 700,
                              border: picked
                                ? `1.5px solid ${isAns ? 'var(--good)' : isSelected ? 'var(--bad)' : 'var(--border)'}`
                                : '1px solid var(--border)',
                            }}
                            onClick={() => {
                              if (supPicked !== null) return;
                              setSupPicked(oi);
                              if (oi === curQ.answerIndex) {
                                setSupHits((h) => h + 1);
                                triggerHaptic('success');
                              } else {
                                triggerHaptic('error');
                              }
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {supPicked !== null && (
                      <>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{curQ.reason}</div>
                        <button
                          type="button"
                          className="btn btn-primary btn-pill"
                          style={{ padding: '10px 16px' }}
                          onClick={() => {
                            if (supIdx + 1 >= supQuiz.length) setSupDone(true);
                            else {
                              setSupIdx((i) => i + 1);
                              setSupPicked(null);
                            }
                          }}
                        >
                          {supIdx + 1 >= supQuiz.length ? '查看成绩' : '下一题'}
                        </button>
                      </>
                    )}
                  </>
                ) : null}
              </div>
            ) : (
              <>
                <div className="tablet-2col" style={{ gap: 10 }}>
                  {supFiltered.slice(safeSupPage * 8, safeSupPage * 8 + 8).map((item) => (
                    <div key={item.id} className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>{item.domain}</span>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>{item.materialCue}</div>
                      <div style={{ fontSize: 12, color: 'var(--bad)' }}>× 直抄：{item.naiveCopy}</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--good)' }}>✓ 上位词：{item.heading4to6}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{item.reason}</div>
                    </div>
                  ))}
                </div>
                <PaginationBar
                  page={safeSupPage}
                  pageCount={supPageCount}
                  totalItems={supFiltered.length}
                  unitLabel="组"
                  ariaLabel="上位词特训分页"
                  onChangePage={setSupPage}
                />
              </>
            )}
          </>
        );
      })()}

      {redlineSubView === 'budget' && (() => {
        const preset = SHENLUN_BUDGET_PRESETS.find((p) => p.id === budgetPresetId) ?? SHENLUN_BUDGET_PRESETS[0];
        const dynamicModules = preset.modules.map((m, idx) =>
          idx === 0
            ? { ...m, weight: budgetIntroPct }
            : { ...m, weight: Math.max(10, Math.round((100 - budgetIntroPct) / Math.max(1, preset.modules.length - 1))) },
        );
        const result = computeShenlunSpaceBudget(preset.totalLimit, dynamicModules, preset.includeTitle);
        return (
          <div className="card card-blue" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
              复合题「写前算格子」篇幅预算分配器
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              执行「申1」铁律：背景/成效超过 35% 即预警，强制给后半段「问题+具体建议」留足格子！
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {SHENLUN_BUDGET_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip ${budgetPresetId === p.id ? 'chip--active' : ''}`}
                  style={{ fontSize: 12, padding: '6px 12px' }}
                  onClick={() => {
                    setBudgetPresetId(p.id);
                    setBudgetIntroPct(p.modules[0]?.weight ?? 28);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                <span>调节「{preset.modules[0]?.label}」占比测试预警线</span>
                <span className="tabular" style={{ color: result.introSharePct > 35 ? 'var(--bad)' : 'var(--good)' }}>
                  {result.introSharePct}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={65}
                value={budgetIntroPct}
                onChange={(e) => setBudgetIntroPct(Number(e.target.value))}
              />
            </div>
            <div className="tablet-2col" style={{ gap: 8 }}>
              {result.allocations.map((al) => (
                <div key={al.id} className="card" style={{ padding: 12, borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{al.label}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>占净字数 {al.pct}%</div>
                  </div>
                  <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
                    {al.allocatedChars} 字
                  </div>
                </div>
              ))}
            </div>
            {result.warnings.length > 0 ? (
              <div style={{ fontSize: 12, color: 'var(--bad)', background: 'rgba(255,59,48,0.08)', padding: '10px 12px', borderRadius: 14, lineHeight: 1.5 }}>
                {result.warnings.join('；')}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--good)', fontWeight: 700 }}>
                配额合理：背景铺垫受控，安全写满 {result.safeMaxChars}/{result.totalLimit} 字（留足后半段建议格子）。
              </div>
            )}
          </div>
        );
      })()}

      {redlineSubView === 'dialectical' && (
        <>
          <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
              12 组抽象辩证大作文立意拆解（高半层 1:2:2）
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              拒绝「故事复述 + 重复名言」掉档，直接对照三个抽象层面写 230–250 字黄金段落。
            </div>
          </div>
          <div className="tablet-2col" style={{ gap: 10 }}>
            {SHENLUN_DIALECTICAL_ESSAYS.map((de) => (
              <div key={de.id} className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 14, color: 'var(--text)' }}>{de.title}</strong>
                  <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>{de.paperOrigin}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--bad)' }}>易掉档误区：{de.trapAngle}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', lineHeight: 1.5 }}>
                  总论点：{de.centralThesis}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div>1. {de.dim1}</div>
                  <div>2. {de.dim2}</div>
                  <div>3. {de.dim3}</div>
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--good)' }}>{de.ratioGuide}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
};
