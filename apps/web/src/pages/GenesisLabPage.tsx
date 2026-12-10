import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  CheckCircle2,
  ChevronLeft,
  Compass,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CustomClozeNote,
  DATA_CHART_FINDER_SETS,
  ESSAY_BUILDER_BLOCKS,
  GraphClusterId,
  KNOWLEDGE_GRAPH_EDGES,
  KNOWLEDGE_GRAPH_NODES,
  LAW_SCENARIO_DRILLS,
  PITFALL_MUSEUM,
  POLITICAL_CONFUSABLE_DRILLS,
  PROVINCE_SHENLUN_PACKS,
  QUANT_INSTANT_KILL_DRILLS,
  SHENLUN_FOUR_STEP_CASES,
  VERBAL_XRAY_CASES,
  generateCubeFoldQuestion,
  parseCustomClozeNote,
  uid,
} from '@xingce/core';
import { SegmentedControl } from '../components/SegmentedControl';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface GenesisLabPageProps {
  customClozeNotes: CustomClozeNote[];
  onSaveClozeNote: (note: CustomClozeNote) => void;
  onDeleteClozeNote: (id: string) => void;
  onBack: () => void;
}

type LabTab = 'cube' | 'charts' | 'xray_quant' | 'law_hotspots' | 'graph_museum' | 'cloze_import';

interface HotspotItem {
  id: string;
  title: string;
  dateTag: string;
  summary: string;
  examAngle: string;
  quizPrompt: string;
  quizOptions: string[];
  answerIndex: number;
  explanation: string;
}

export const GenesisLabPage: React.FC<GenesisLabPageProps> = ({
  customClozeNotes,
  onSaveClozeNote,
  onDeleteClozeNote,
  onBack,
}) => {
  const [tab, setTab] = useState<LabTab>('cube');

  // 1. 3D Cube fold state
  const [cubeSeed, setCubeSeed] = useState(0);
  const cubeQ = useMemo(() => generateCubeFoldQuestion(cubeSeed), [cubeSeed]);
  const [cubePicked, setCubePicked] = useState<number | null>(null);

  // 2. Data Chart Finder state
  const [chartIdx, setChartIdx] = useState(0);
  const [chartAns, setChartAns] = useState<number | null>(null);
  const activeChart = DATA_CHART_FINDER_SETS[chartIdx];

  // 3. Verbal X-ray + Quant Instant Kill
  const [xqSub, setXqSub] = useState<'xray' | 'quant'>('xray');
  const [xrayIdx, setXrayIdx] = useState(0);
  const [qkIdx, setQkIdx] = useState(0);
  const [qkAns, setQkAns] = useState<number | null>(null);

  // 4. Political Red/Blue + Law Scenario + Hotspots
  const [lhpSub, setLhpSub] = useState<'politics' | 'law' | 'hotspots'>('politics');
  const [pcIdx, setPcIdx] = useState(0);
  const [pcPick, setPcPick] = useState<boolean | null>(null);
  const [lawIdx, setLawIdx] = useState(0);
  const [lawAns, setLawAns] = useState<number | null>(null);
  const [hotspots, setHotspots] = useState<HotspotItem[]>([]);
  const [hotVer, setHotVer] = useState('内置月报');
  const [graphCluster, setGraphCluster] = useState<'all' | GraphClusterId>('all');
  const [hotAnsMap, setHotAnsMap] = useState<Record<string, number>>({});

  // 5. Knowledge Graph + Pitfall Museum + Shenlun Multi-Province
  const [gmSub, setGmSub] = useState<'graph' | 'pitfall' | 'shenlun_pro'>('graph');
  const [selectedNodeId, setSelectedNodeId] = useState(KNOWLEDGE_GRAPH_NODES[0].id);
  const [pitfallCat, setPitfallCat] = useState<string>('全部');
  const [provIdx, setProvIdx] = useState(0);

  // 6. Custom Notes -> Interactive Blue Self-Test Card
  const [noteTitle, setNoteTitle] = useState('二十届三中全会核心速记');
  const [noteRaw, setNoteRaw] = useState(
    '全会提出，进一步全面深化改革，要聚焦构建**高水平社会主义市场经济体制**，发挥==市场在资源配置中的决定性作用==，更好发挥【政府作用】。'
  );
  const [revealedBlanks, setRevealedBlanks] = useState<Record<number, boolean>>({});
  const parsedPreview = useMemo(() => parseCustomClozeNote(noteRaw, noteTitle), [noteRaw, noteTitle]);

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/content/hotspots')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; packVersion?: string; items?: HotspotItem[] } | null) => {
        if (!cancelled && d?.ok && Array.isArray(d.items)) {
          setHotspots(d.items);
          if (d.packVersion) setHotVer(d.packVersion);
        }
      })
      .catch(() => {
        // offline clean fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedNode = useMemo(
    () => KNOWLEDGE_GRAPH_NODES.find((n) => n.id === selectedNodeId) ?? KNOWLEDGE_GRAPH_NODES[0],
    [selectedNodeId]
  );

  const filteredPitfalls = useMemo(
    () => (pitfallCat === '全部' ? PITFALL_MUSEUM : PITFALL_MUSEUM.filter((p) => p.category === pitfallCat)),
    [pitfallCat]
  );

  const maxBar = useMemo(() => Math.max(...activeChart.bars, 1), [activeChart]);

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
          <Zap size={16} color="var(--accent)" /> 创世纪硬核实验室
        </span>
        <span style={{ width: 48 }} />
      </div>

      <div className="pill-scroll">
        {(
          [
            { id: 'cube', label: '六面体空间折叠' },
            { id: 'charts', label: '真图表找数' },
            { id: 'xray_quant', label: '言语X光 & 数量秒杀' },
            { id: 'law_hotspots', label: '政治找茬 / 法律 / 时政' },
            { id: 'graph_museum', label: '图谱 / 坑点 / 多省申论' },
            { id: 'cloze_import', label: '自建蓝字自测卡' },
          ] as { id: LabTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            className={`chip ${tab === t.id ? 'active' : ''}`}
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. 3D Cube Net Folding */}
      {tab === 'cube' && (
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Box size={16} color="var(--accent)" /> 1-4-1 立体六面体折叠
            </strong>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => {
                setCubeSeed((s) => s + 1);
                setCubePicked(null);
              }}
            >
              <RefreshCw size={12} /> 换一题
            </button>
          </div>
          <div style={{ fontSize: 13 }}>{cubeQ.prompt}</div>

          {/* 3x4 Net SVG-Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 46px)', gap: 4, alignSelf: 'center', padding: 12, background: 'var(--surface)', borderRadius: 14 }}>
            {[0, 1, 2, 3].flatMap((r) =>
              [0, 1, 2].map((c) => {
                const cell = cubeQ.netCells.find((x) => x.row === r && x.col === c);
                return (
                  <div
                    key={`${r}-${c}`}
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 6,
                      border: cell ? '1px solid var(--border-strong)' : 'none',
                      background: cell ? 'var(--bg)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 20,
                      color: 'var(--accent)',
                    }}
                  >
                    {cell?.face.glyph ?? ''}
                  </div>
                );
              })
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {cubeQ.options.map((opt, oi) => {
              const isPicked = cubePicked === oi;
              const isCorrect = cubePicked !== null && opt.isCorrect;
              const isWrong = isPicked && !opt.isCorrect;
              return (
                <button
                  key={oi}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setCubePicked(oi);
                  }}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    border: isCorrect ? '2px solid var(--good)' : isWrong ? '2px solid var(--bad)' : '1px solid var(--border-strong)',
                    background: 'var(--surface)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <svg width="92" height="78" viewBox="0 0 92 78">
                    <polygon points="46,6 82,22 46,38 10,22" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
                    <polygon points="10,22 46,38 46,72 10,56" fill="var(--surface-elevated)" stroke="var(--border-strong)" strokeWidth="1.5" />
                    <polygon points="46,38 82,22 82,56 46,72" fill="var(--bg)" stroke="var(--border-strong)" strokeWidth="1.5" />
                    <text x="46" y="26" textAnchor="middle" fontSize="14" fill="var(--accent)">{opt.faces[0].glyph}</text>
                    <text x="28" y="51" textAnchor="middle" fontSize="14" fill="var(--text)">{opt.faces[1].glyph}</text>
                    <text x="64" y="51" textAnchor="middle" fontSize="14" fill="var(--text)">{opt.faces[2].glyph}</text>
                  </svg>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>选项 {['A', 'B', 'C', 'D'][oi]}</span>
                </button>
              );
            })}
          </div>

          {cubePicked !== null ? (
            <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
              <strong>{cubePicked === cubeQ.answerIndex ? '折叠正确！' : '触发相对面冲突：'}</strong>
              {cubeQ.explanation}
            </div>
          ) : null}
        </div>
      )}

      {/* 2. Composite Bar + Line SVG Data Charts */}
      {tab === 'charts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="pill-scroll">
            {DATA_CHART_FINDER_SETS.map((c, i) => (
              <button
                key={c.id}
                type="button"
                className={`chip ${chartIdx === i ? 'active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  setChartIdx(i);
                  setChartAns(null);
                }}
              >
                图表 {i + 1}
              </button>
            ))}
          </div>

          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 14 }}>{activeChart.title}</strong>
              <span className="chip" style={{ fontSize: 10 }}>{activeChart.unit}</span>
            </div>

            <svg viewBox="0 0 360 170" style={{ width: '100%', background: 'var(--surface)', borderRadius: 14 }}>
              {activeChart.bars.map((val, idx) => {
                const bw = 34;
                const gap = 360 / activeChart.bars.length;
                const cx = gap * idx + gap / 2;
                const h = Math.max(12, Math.round((val / maxBar) * 95));
                const y = 135 - h;
                return (
                  <g key={idx}>
                    <rect x={cx - bw / 2} y={y} width={bw} height={h} rx="6" fill="var(--accent)" opacity="0.82" />
                    <text x={cx} y={y - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)">{val}</text>
                    <text x={cx} y="154" textAnchor="middle" fontSize="10" fill="var(--text-secondary)">{activeChart.labels[idx]}</text>
                    <text x={cx} y={y - 17} textAnchor="middle" fontSize="10" fill="var(--warn)">{activeChart.linePct[idx]}%</text>
                  </g>
                );
              })}
            </svg>

            <div style={{ fontSize: 11, color: 'var(--warn)', fontWeight: 700 }}>坑点提醒：{activeChart.trapTag}</div>
            <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.5 }}>{activeChart.question}</div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {activeChart.options.map((opt, oi) => (
                <button
                  key={oi}
                  type="button"
                  className={`tile-btn ${chartAns === oi ? 'active' : ''}`}
                  style={{ padding: '10px 12px', justifyContent: 'flex-start' }}
                  onClick={() => setChartAns(oi)}
                >
                  <strong className="tabular">{['A', 'B', 'C', 'D'][oi]}.</strong> {opt}
                </button>
              ))}
            </div>

            {chartAns !== null ? (
              <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                <strong style={{ color: chartAns === activeChart.answerIndex ? 'var(--good)' : 'var(--bad)' }}>
                  {chartAns === activeChart.answerIndex ? '找数精准！' : `参考正解：${activeChart.options[activeChart.answerIndex]}。`}
                </strong>{' '}
                {activeChart.explanation}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* 3. Verbal X-Ray & Quant Instant Kill */}
      {tab === 'xray_quant' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SegmentedControl
            value={xqSub}
            onChange={setXqSub}
            options={[
              { id: 'xray', label: `言语 X 光透视 (${VERBAL_XRAY_CASES.length})` },
              { id: 'quant', label: `数量 1 分钟秒杀 (${QUANT_INSTANT_KILL_DRILLS.length})` },
            ]}
          />

          {xqSub === 'xray' ? (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="pill-scroll">
                {VERBAL_XRAY_CASES.map((vx, i) => (
                  <button
                    key={vx.id}
                    type="button"
                    className={`chip ${xrayIdx === i ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => setXrayIdx(i)}
                  >
                    {vx.title}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                {VERBAL_XRAY_CASES[xrayIdx].questionType}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.8 }}>
                {VERBAL_XRAY_CASES[xrayIdx].spans.map((sp, i) => {
                  const styleMap = {
                    context: { color: 'var(--text-muted)', background: 'transparent' },
                    pivot: { color: '#fff', background: 'var(--warn)', padding: '1px 6px', borderRadius: 6, fontWeight: 700 },
                    thesis: { color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 4px', borderRadius: 6, fontWeight: 700 },
                    evidence: { color: 'var(--text-secondary)', background: 'transparent' },
                    echo: { color: 'var(--good)', background: 'rgba(52,199,89,0.14)', padding: '2px 4px', borderRadius: 6, fontWeight: 700 },
                  }[sp.role];
                  return (
                    <span key={i} style={styleMap}>{sp.text}</span>
                  );
                })}
              </div>
              <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                <strong>透视规律：</strong>{VERBAL_XRAY_CASES[xrayIdx].keyTakeaway}
              </div>
            </div>
          ) : (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="chip active" style={{ fontSize: 11, padding: '4px 10px' }}>
                  {QUANT_INSTANT_KILL_DRILLS[qkIdx].methodTag}
                </span>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    setQkIdx((i) => (i + 1) % QUANT_INSTANT_KILL_DRILLS.length);
                    setQkAns(null);
                  }}
                >
                  下一题 ({qkIdx + 1}/{QUANT_INSTANT_KILL_DRILLS.length})
                </button>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.5 }}>{QUANT_INSTANT_KILL_DRILLS[qkIdx].prompt}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {QUANT_INSTANT_KILL_DRILLS[qkIdx].options.map((opt, oi) => (
                  <button
                    key={oi}
                    type="button"
                    className={`tile-btn ${qkAns === oi ? 'active' : ''}`}
                    style={{ padding: '10px 12px' }}
                    onClick={() => setQkAns(oi)}
                  >
                    {['A', 'B', 'C', 'D'][oi]}. {opt}
                  </button>
                ))}
              </div>
              {qkAns !== null ? (
                <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                  <div style={{ fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
                    秒杀绝招：{QUANT_INSTANT_KILL_DRILLS[qkIdx].instantTrick}
                  </div>
                  {QUANT_INSTANT_KILL_DRILLS[qkIdx].explanation}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* 4. Political Red/Blue + Law Scenario + Hotspots */}
      {tab === 'law_hotspots' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SegmentedControl
            value={lhpSub}
            onChange={setLhpSub}
            options={[
              { id: 'politics', label: `政治找茬 (${POLITICAL_CONFUSABLE_DRILLS.length})` },
              { id: 'law', label: `法律情景 (${LAW_SCENARIO_DRILLS.length})` },
              { id: 'hotspots', label: `时政月报 (${hotspots.length || 4})` },
            ]}
          />

          {lhpSub === 'politics' && (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>红蓝易混表述快判（防偷换主语/定位）</strong>
                <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>{pcIdx + 1}/{POLITICAL_CONFUSABLE_DRILLS.length}</span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, background: 'var(--surface)', padding: 14, borderRadius: 14 }}>
                “{POLITICAL_CONFUSABLE_DRILLS[pcIdx].statement}”
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button type="button" className="btn btn-tonal btn-pill" style={{ padding: 11, color: 'var(--good)' }} onClick={() => setPcPick(true)}>
                  <CheckCircle2 size={15} /> 表述准确
                </button>
                <button type="button" className="btn btn-tonal btn-pill" style={{ padding: 11, color: 'var(--bad)' }} onClick={() => setPcPick(false)}>
                  <XCircle size={15} /> 存在偷换错误
                </button>
              </div>
              {pcPick !== null ? (
                <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                  <strong>{pcPick === POLITICAL_CONFUSABLE_DRILLS[pcIdx].isCorrect ? '判断正确！' : '掉进命题坑啦！'}</strong>
                  <div>规范原话：{POLITICAL_CONFUSABLE_DRILLS[pcIdx].rightText}</div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{POLITICAL_CONFUSABLE_DRILLS[pcIdx].trapPoint}</div>
                </div>
              ) : null}
              <button
                type="button"
                className="btn btn-soft btn-pill"
                onClick={() => {
                  setPcIdx((i) => (i + 1) % POLITICAL_CONFUSABLE_DRILLS.length);
                  setPcPick(null);
                }}
              >
                下一句快判
              </button>
            </div>
          )}

          {lhpSub === 'law' && (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="chip active" style={{ fontSize: 11, padding: '4px 10px' }}>{LAW_SCENARIO_DRILLS[lawIdx].lawTag}</span>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    setLawIdx((i) => (i + 1) % LAW_SCENARIO_DRILLS.length);
                    setLawAns(null);
                  }}
                >
                  下一案 ({lawIdx + 1}/{LAW_SCENARIO_DRILLS.length})
                </button>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.5 }}>{LAW_SCENARIO_DRILLS[lawIdx].scenario}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {LAW_SCENARIO_DRILLS[lawIdx].options.map((opt, oi) => (
                  <button
                    key={oi}
                    type="button"
                    className={`tile-btn ${lawAns === oi ? 'active' : ''}`}
                    style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
                    onClick={() => setLawAns(oi)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {lawAns !== null ? (
                <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                  <strong>{LAW_SCENARIO_DRILLS[lawIdx].legalBasis}：</strong>
                  {LAW_SCENARIO_DRILLS[lawIdx].analysis}
                </div>
              ) : null}
            </div>
          )}

          {lhpSub === 'hotspots' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>时政热更包版本：{hotVer}（服务端免发版直推）</div>
              {hotspots.map((h) => (
                <div key={h.id} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 14 }}>{h.title}</strong>
                    <span className="chip active" style={{ fontSize: 10 }}>{h.dateTag}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{h.summary}</div>
                  <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>考向：{h.examAngle}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>{h.quizPrompt}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {h.quizOptions.map((opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        className={`chip ${hotAnsMap[h.id] === oi ? 'active' : ''}`}
                        style={{ fontSize: 11, padding: '5px 10px' }}
                        onClick={() => setHotAnsMap((m) => ({ ...m, [h.id]: oi }))}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {hotAnsMap[h.id] !== undefined ? (
                    <div style={{ fontSize: 12, color: hotAnsMap[h.id] === h.answerIndex ? 'var(--good)' : 'var(--bad)' }}>
                      {hotAnsMap[h.id] === h.answerIndex ? '命中！' : '再琢磨：'} {h.explanation}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Knowledge Graph + Pitfall Museum + Shenlun Multi-Province */}
      {tab === 'graph_museum' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SegmentedControl
            value={gmSub}
            onChange={setGmSub}
            options={[
              { id: 'graph', label: '交互知识图谱' },
              { id: 'pitfall', label: `坑点博物馆 (${PITFALL_MUSEUM.length})` },
              { id: 'shenlun_pro', label: '多省包 / 四步提炼' },
            ]}
          />

          {gmSub === 'graph' && (
            <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                点击图谱任意节点，透视政治理论、经济、法律与申论之间的政策脉络关联（共 {KNOWLEDGE_GRAPH_NODES.length} 节点 · {KNOWLEDGE_GRAPH_EDGES.length} 连边）
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {([
                  { id: 'all', label: '全部簇' },
                  { id: 'politics', label: '政治纲领' },
                  { id: 'economy', label: '经济体制' },
                  { id: 'law', label: '法治执法' },
                  { id: 'governance', label: '基层治理' },
                  { id: 'shenlun', label: '申论立意' },
                ] as const).map((cl) => (
                  <button
                    key={cl.id}
                    type="button"
                    className={`chip ${graphCluster === cl.id ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '4px 10px' }}
                    onClick={() => setGraphCluster(cl.id)}
                  >
                    {cl.label}
                  </button>
                ))}
              </div>
              <svg viewBox="0 0 100 100" style={{ width: '100%', maxHeight: 320, background: 'var(--surface)', borderRadius: 14 }}>
                {KNOWLEDGE_GRAPH_EDGES.map((e, i) => {
                  const a = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === e.from);
                  const b = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === e.to);
                  if (!a || !b) return null;
                  const hi = a.id === selectedNode.id || b.id === selectedNode.id;
                  const visible = graphCluster === 'all' || a.cluster === graphCluster || b.cluster === graphCluster;
                  return (
                    <line
                      key={i}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={hi ? 'var(--accent)' : 'var(--border-strong)'}
                      strokeOpacity={visible ? 1 : 0.2}
                      strokeWidth={hi ? '0.8' : '0.35'}
                    />
                  );
                })}
                {KNOWLEDGE_GRAPH_NODES.map((n) => {
                  const active = n.id === selectedNode.id;
                  const highlightedCluster = graphCluster === 'all' || n.cluster === graphCluster;
                  return (
                    <g key={n.id} style={{ cursor: 'pointer', opacity: highlightedCluster ? 1 : 0.3 }} onClick={() => setSelectedNodeId(n.id)}>
                      <circle cx={n.x} cy={n.y} r={active ? 4.2 : 3} fill={active ? 'var(--accent)' : 'var(--surface-elevated)'} stroke="var(--accent)" strokeWidth="0.6" />
                      <text x={n.x} y={n.y + 5.6} textAnchor="middle" fontSize="2.7" fontWeight={active ? '700' : '500'} fill="var(--text)">
                        {n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="card card-blue" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Compass size={15} color="var(--accent)" /> {selectedNode.label}
                </strong>
                <div style={{ fontSize: 12, lineHeight: 1.5 }}>{selectedNode.summary}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {selectedNode.relatedTerms.map((t) => (
                    <span key={t} className="chip active" style={{ fontSize: 11, padding: '3px 8px' }}>{t}</span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {gmSub === 'pitfall' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="pill-scroll">
                {['全部', '资料分析', '言语理解与表达', '判断推理', '数量关系', '申论', '政治与常识'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`chip ${pitfallCat === c ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => setPitfallCat(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {filteredPitfalls.map((pf) => (
                <div key={pf.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <ShieldAlert size={14} color="var(--bad)" /> {pf.title}
                    </strong>
                    <span className="chip" style={{ fontSize: 10 }}>{pf.category}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{pf.miniCase}</div>
                  <div style={{ fontSize: 12, color: 'var(--good)', fontWeight: 700 }}>破局口诀：{pf.counterSpell}</div>
                </div>
              ))}
            </div>
          )}

          {gmSub === 'shenlun_pro' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="pill-scroll">
                {PROVINCE_SHENLUN_PACKS.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`chip ${provIdx === i ? 'active' : ''}`}
                    style={{ fontSize: 12, padding: '5px 10px' }}
                    onClick={() => setProvIdx(i)}
                  >
                    {p.badge}
                  </button>
                ))}
              </div>
              <div className="card card-blue" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{PROVINCE_SHENLUN_PACKS[provIdx].name}</strong>
                {PROVINCE_SHENLUN_PACKS[provIdx].focusAreas.map((fa, i) => (
                  <div key={i} style={{ fontSize: 12, lineHeight: 1.5 }}>• {fa}</div>
                ))}
                {PROVINCE_SHENLUN_PACKS[provIdx].goldenQuotes.map((gq, i) => (
                  <div key={i} className="surface-pill" style={{ padding: 8, borderRadius: 10, fontSize: 12 }}>
                    <strong>金句：</strong>{gq.quote} <span style={{ color: 'var(--text-muted)' }}>（{gq.scene}）</span>
                  </div>
                ))}
              </div>

              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Layers size={15} color="var(--accent)" /> 5 分钟大作文积木破题器
                </strong>
                {ESSAY_BUILDER_BLOCKS.map((eb) => (
                  <div key={eb.id} className="surface-pill" style={{ padding: 10, borderRadius: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{eb.themeTag} · {eb.stanceTitle}</div>
                    {eb.subPoints.map((sp, i) => (
                      <div key={i} style={{ fontSize: 12, marginTop: 4 }}>{i + 1}. {sp}</div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={15} color="var(--good)" /> 真题「四步提炼演变」精拆
                </strong>
                {SHENLUN_FOUR_STEP_CASES.slice(0, 2).map((c) => (
                  <div key={c.id} className="surface-pill" style={{ padding: 10, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{c.questionType}：{c.prompt}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>原文摘录：{c.step1RawExcerpt}</div>
                    <div style={{ fontSize: 12, color: 'var(--good)', lineHeight: 1.5 }}>满分终稿：{c.step4FullAnswer}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Custom Markdown/Note Blue Self-Test Card */}
      {tab === 'cloze_import' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <BookOpen size={15} color="var(--accent)" /> 自定义机构笔记 → 蓝字自测卡
            </strong>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              用 <code style={{ fontWeight: 700 }}>**重点**</code>、<code style={{ fontWeight: 700 }}>==重点==</code> 或 <code style={{ fontWeight: 700 }}>【重点】</code> 标记考点词，实时转化为可点按翻开的蓝字记忆卡！
            </div>
            <input className="input-field" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="笔记标题" />
            <textarea
              className="input-field"
              rows={4}
              value={noteRaw}
              onChange={(e) => {
                setNoteRaw(e.target.value);
                setRevealedBlanks({});
              }}
              style={{ fontSize: 13, lineHeight: 1.5 }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ flex: 1, fontSize: 13, padding: 10 }}
                onClick={() => {
                  const now = Date.now();
                  onSaveClozeNote({
                    id: uid('cloze'),
                    title: noteTitle.trim() || '自建蓝字讲义',
                    rawText: noteRaw,
                    createdAt: now,
                    updatedAt: now,
                  });
                }}
              >
                <Plus size={14} /> 保存到我的讲义库 ({parsedPreview.blankCount} 处考点)
              </button>
            </div>
          </div>

          <div className="card card-blue" style={{ padding: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 8 }}>
              互动蓝字自测预览（点击蓝色胶囊翻开/合上）
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.8 }}>
              {parsedPreview.segments.map((seg, i) =>
                seg.isBlank ? (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setRevealedBlanks((m) => ({ ...m, [seg.index]: !m[seg.index] }))}
                    style={{
                      border: 'none',
                      borderRadius: 10,
                      padding: '2px 8px',
                      margin: '0 2px',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: revealedBlanks[seg.index] ? 'rgba(52,199,89,0.16)' : 'var(--accent)',
                      color: revealedBlanks[seg.index] ? 'var(--good)' : '#ffffff',
                    }}
                  >
                    {revealedBlanks[seg.index] ? seg.text : '点按回忆'}
                  </button>
                ) : (
                  <span key={i}>{seg.text}</span>
                )
              )}
            </div>
          </div>

          {customClozeNotes.length > 0 ? (
            <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>已保存的个人自测卡 ({customClozeNotes.length})</strong>
              {customClozeNotes.map((n) => (
                <div key={n.id} className="surface-pill" style={{ padding: '8px 12px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    style={{ background: 'transparent', border: 'none', textAlign: 'left', flex: 1, cursor: 'pointer', color: 'var(--text)', fontSize: 13, fontWeight: 600 }}
                    onClick={() => {
                      setNoteTitle(n.title);
                      setNoteRaw(n.rawText);
                      setRevealedBlanks({});
                    }}
                  >
                    {n.title}
                  </button>
                  <button type="button" className="btn btn-icon" style={{ width: 28, height: 28, color: 'var(--bad)' }} onClick={() => onDeleteClozeNote(n.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
