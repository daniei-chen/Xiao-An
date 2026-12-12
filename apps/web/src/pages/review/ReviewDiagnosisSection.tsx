import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Download, Play, Plus, Share2, Trash2, TrendingUp } from 'lucide-react';
import {
  SyncPayload,
  TargetedMicroRecommendation,
  UserPreferences,
  buildPocketFoldableHtml,
  computeDailyTrends,
  computeDualSubjectTrends,
  computeExamPhaseStrategy,
  computeExamTimeSavingsLedger,
  computeHeatmap28Days,
  computeReviewSummary,
  computeSubjectSpeedAccuracyMatrix,
  computeWeaknessRanking,
  computeWeeklyComparison,
  computeWeeklyGrowthSnapshot,
  computeWeeklyStudyReport,
  formatMistakesCsv,
  formatWeeklyReportMarkdown,
} from '@xingce/core';
import { Heatmap28 } from '../../components/Heatmap28';
import { SegmentedControl } from '../../components/SegmentedControl';
import { TrendChart } from '../../components/TrendChart';
import type { PracticeRoute } from '../PracticeHome';

const StudyReportCardModal = lazy(() =>
  import('../../components/StudyReportCardModal').then((m) => ({ default: m.StudyReportCardModal }))
);

export interface ReviewDiagnosisSectionProps {
  payload: SyncPayload;
  preferences: UserPreferences;
  summary: ReturnType<typeof computeReviewSummary>;
  overviewDueTotal: number;
  overviewDueMistakes: number;
  overviewDueTransfer: number;
  examLedger: ReturnType<typeof computeExamTimeSavingsLedger>;
  targetedRec: TargetedMicroRecommendation;
  weeklyGrowth: ReturnType<typeof computeWeeklyGrowthSnapshot>;
  weeklyProReport: ReturnType<typeof computeWeeklyStudyReport>;
  trends: ReturnType<typeof computeDailyTrends>;
  dualTrends: ReturnType<typeof computeDualSubjectTrends>;
  heatmapCells: ReturnType<typeof computeHeatmap28Days>;
  speedAccMatrix: ReturnType<typeof computeSubjectSpeedAccuracyMatrix>;
  weakness: ReturnType<typeof computeWeaknessRanking>;
  dueRetryCount: number;
  onOpenCognitiveRadar?: () => void;
  onLaunchTargetedMicro: (rec: TargetedMicroRecommendation) => void;
  onPreviewCheatbook: () => void;
  onDownloadCheatbook: () => void;
  onJumpPracticeRoute?: (route: PracticeRoute) => void;
  onOpenMockSheet: () => void;
  onDeleteMockExam: (id: string) => void;
  onStartDueRetry: () => void;
  onToast: (msg: string) => void;
}

export const ReviewDiagnosisSection: React.FC<ReviewDiagnosisSectionProps> = ({
  payload,
  preferences,
  summary,
  overviewDueTotal,
  overviewDueMistakes,
  overviewDueTransfer,
  examLedger,
  targetedRec,
  weeklyGrowth,
  weeklyProReport,
  trends,
  dualTrends,
  heatmapCells,
  speedAccMatrix,
  weakness,
  dueRetryCount,
  onOpenCognitiveRadar,
  onLaunchTargetedMicro,
  onPreviewCheatbook,
  onDownloadCheatbook,
  onJumpPracticeRoute,
  onOpenMockSheet,
  onDeleteMockExam,
  onStartDueRetry,
  onToast,
}) => {
  const [chartTab, setChartTab] = useState<'weekly' | 'trend' | 'heatmap' | 'weakness' | 'mocks'>('weekly');
  const [selectedHeatKey, setSelectedHeatKey] = useState<string | null>(null);
  const [reportCardOpen, setReportCardOpen] = useState(false);

  const weeklyComparison = useMemo(
    () => computeWeeklyComparison(payload.records, payload.focusSessions),
    [payload.records, payload.focusSessions]
  );
  const phaseStrategy = useMemo(
    () => computeExamPhaseStrategy(preferences.targetExamDate),
    [preferences.targetExamDate]
  );

  const exportPocketFoldable = () => {
    const cards = payload.auxiliaryState?.customMemoryCards ?? [];
    const html = buildPocketFoldableHtml({
      cards,
      mistakes: payload.mistakes,
      examName: preferences.targetExamName,
      targetDate: preferences.targetExamDate,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `小岸考前A4双栏口袋折页-${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast('已生成可打印 A4 双栏口袋折页 (.html)');
  };

  return (
    <>
      <div
        className="card tabular"
        style={{
          padding: '12px 8px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          textAlign: 'center',
          gap: 4,
        }}
      >
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>累计做题</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{summary.totalQuestions}</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>正确率</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2, color: 'var(--accent)' }}>{summary.overallAccuracy}%</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>单题均耗</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{summary.avgSecPerQuestion}s</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>累计专注</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{summary.totalFocusMinutes}m</div>
        </div>
      </div>

      {onOpenCognitiveRadar ? (
        <button
          type="button"
          className="card card-blue card-interactive"
          style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', textAlign: 'left' }}
          onClick={onOpenCognitiveRadar}
        >
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>FSRS-5 临界抢救 &amp; 六科分数预测</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              {overviewDueTotal > 0
                ? `到期错题 ${overviewDueMistakes} · 隔天复测 ${overviewDueTransfer} · 查看 24h 节律与抢救队列`
                : '查看 24h 学习节律、Top-3 提分处方与 90 秒遗忘抢救'}
            </div>
          </div>
          <span className="chip active tabular" style={{ fontSize: 11, padding: '4px 10px', flexShrink: 0 }}>
            {overviewDueTotal > 0 ? `待复 ${overviewDueTotal}` : '打开雷达'}
          </span>
        </button>
      ) : null}

      <div className="card tabular" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 14 }}>考场提分 &amp; 省时账本</strong>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>近 7 日 {examLedger.recent7dCount} 题</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>单题提速</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: examLedger.savedSecPerQuestion > 0 ? 'var(--good)' : 'var(--text)', marginTop: 2 }}>
              {examLedger.savedSecPerQuestion > 0 ? `-${examLedger.savedSecPerQuestion}s` : '累积对比中'}
            </div>
          </div>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>130 题折算省时</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)', marginTop: 2 }}>
              {examLedger.projectedExamMinutesSaved > 0 ? `${examLedger.projectedExamMinutesSaved} 分` : '0 分'}
            </div>
          </div>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>伪掌握排查</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: examLedger.pseudoMasteredCount > 0 ? 'var(--warn)' : 'var(--good)', marginTop: 2 }}>
              {examLedger.pseudoMasteredCount} 项
            </div>
          </div>
        </div>
        {examLedger.topWeaknesses[0] ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              第一短板：<strong>{examLedger.topWeaknesses[0].label}</strong>（正确率 {examLedger.topWeaknesses[0].avgAccuracy}%）
            </span>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ fontSize: 11, padding: '5px 10px', flexShrink: 0 }}
              onClick={() => onLaunchTargetedMicro(targetedRec)}
            >
              一键补漏
            </button>
          </div>
        ) : null}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4, borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            考前 7 天专属手册（错题/记忆卡/词条/讲义）
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={onPreviewCheatbook}
            >
              预览手册
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={onDownloadCheatbook}
            >
              <Download size={12} /> 导出 .md
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={exportPocketFoldable}
            >
              <Download size={12} /> A4 折页
            </button>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={() => setReportCardOpen(true)}
            >
              <Share2 size={12} /> 生成战报图
            </button>
          </div>
        </div>
      </div>

      {reportCardOpen ? (
        <Suspense fallback={null}>
          <StudyReportCardModal
            open={reportCardOpen}
            payload={payload}
            onClose={() => setReportCardOpen(false)}
            onToast={onToast}
          />
        </Suspense>
      ) : null}

      {/* Wave 6: Rolling 7d vs previous 7d comparison */}
      <div className="card tabular" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 14 }}>本周 vs 上周同环比</strong>
          <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>{phaseStrategy.label}</span>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          {weeklyComparison.verdict}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          <div className="surface-pill" style={{ padding: '7px 8px', borderRadius: 14 }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>刷题量</div>
            <div style={{ fontSize: 14, fontWeight: 800, marginTop: 2 }}>{weeklyComparison.thisWeek.questions}</div>
            <div style={{ fontSize: 10.5, color: weeklyComparison.deltaQuestions >= 0 ? 'var(--good)' : 'var(--warn)' }}>
              {weeklyComparison.deltaQuestions >= 0 ? `+${weeklyComparison.deltaQuestions}` : weeklyComparison.deltaQuestions}
            </div>
          </div>
          <div className="surface-pill" style={{ padding: '7px 8px', borderRadius: 14 }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>正确率</div>
            <div style={{ fontSize: 14, fontWeight: 800, marginTop: 2 }}>{weeklyComparison.thisWeek.accuracy}%</div>
            <div style={{ fontSize: 10.5, color: weeklyComparison.deltaAccuracy >= 0 ? 'var(--good)' : 'var(--bad)' }}>
              {weeklyComparison.deltaAccuracy >= 0 ? `+${weeklyComparison.deltaAccuracy}%` : `${weeklyComparison.deltaAccuracy}%`}
            </div>
          </div>
          <div className="surface-pill" style={{ padding: '7px 8px', borderRadius: 14 }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>均耗时</div>
            <div style={{ fontSize: 14, fontWeight: 800, marginTop: 2 }}>{weeklyComparison.thisWeek.avgSec}s</div>
            <div style={{ fontSize: 10.5, color: weeklyComparison.deltaAvgSec <= 0 ? 'var(--good)' : 'var(--warn)' }}>
              {weeklyComparison.deltaAvgSec > 0 ? `+${weeklyComparison.deltaAvgSec}s` : `${weeklyComparison.deltaAvgSec}s`}
            </div>
          </div>
          <div className="surface-pill" style={{ padding: '7px 8px', borderRadius: 14 }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>专注</div>
            <div style={{ fontSize: 14, fontWeight: 800, marginTop: 2 }}>{weeklyComparison.thisWeek.focusMinutes}m</div>
            <div style={{ fontSize: 10.5, color: weeklyComparison.deltaFocusMinutes >= 0 ? 'var(--good)' : 'var(--text-muted)' }}>
              {weeklyComparison.deltaFocusMinutes >= 0 ? `+${weeklyComparison.deltaFocusMinutes}m` : `${weeklyComparison.deltaFocusMinutes}m`}
            </div>
          </div>
        </div>
      </div>

      {speedAccMatrix.length > 0 ? (
        <div className="card tabular" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 14 }}>全科「速度 × 正确率」四象限诊断</strong>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>近 30 天</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {speedAccMatrix.map((row) => {
              const toneColor =
                row.quadrant === 'slow_wrong'
                  ? 'var(--bad)'
                  : row.quadrant === 'fast_wrong' || row.quadrant === 'slow_right'
                    ? 'var(--warn)'
                    : 'var(--good)';
              const routeObj: PracticeRoute =
                row.routeHint === 'verbal_micro'
                  ? { view: 'idioms', initialMode: 'pair_nuance' }
                  : row.routeHint === 'judgment_micro'
                    ? { view: 'judgment', initialMode: 'logic_breakthrough' }
                    : row.routeHint === 'data_analysis'
                      ? { view: 'data_analysis' }
                      : row.routeHint === 'basic_calc'
                        ? { view: 'basic_calc' }
                        : row.routeHint === 'common_sense'
                          ? { view: 'common_sense' }
                          : row.routeHint === 'shenlun'
                            ? { view: 'shenlun' }
                            : { view: 'cognitive_radar' };
              return (
                <div key={row.subjectKey} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 13 }}>{row.label}</strong>
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: toneColor }}>{row.quadrantLabel}</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      <strong style={{ color: toneColor }}>{row.accuracy}%</strong> · 均{row.avgSec}s/题 · {row.attempts}题
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{row.suggestion}</span>
                    {onJumpPracticeRoute ? (
                      <button
                        type="button"
                        className="chip chip--active"
                        style={{ fontSize: 11, padding: '3px 9px', flexShrink: 0 }}
                        onClick={() => onJumpPracticeRoute(routeObj)}
                      >
                        加练
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="card" style={{ padding: 14 }}>
        <SegmentedControl
          value={chartTab}
          onChange={setChartTab}
          style={{ marginBottom: 14 }}
          options={[
            { id: 'weekly', label: '本周' },
            { id: 'trend', label: '趋势' },
            { id: 'heatmap', label: '热力' },
            { id: 'weakness', label: '薄弱' },
            { id: 'mocks', label: '模考' },
          ]}
        />
        {chartTab === 'weekly' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={14} color="var(--accent)" /> 近 7 天真实记录
              </span>
              <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                学习 {weeklyGrowth.activeDays} 天
              </span>
            </div>

            <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>速算/专项（客观题）</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                  {weeklyGrowth.speedQuestions > 0 ? `${weeklyGrowth.speedQuestions} 题` : '本周未练'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {weeklyGrowth.speedObjectiveAcc !== null ? `客观正确率 ${weeklyGrowth.speedObjectiveAcc}%` : '按需热身'}
                </div>
              </div>

              <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>成语积累</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                  {weeklyGrowth.idiomQuizReviewed + weeklyGrowth.idiomCardSelfRated > 0
                    ? `${weeklyGrowth.idiomQuizReviewed} 测 · ${weeklyGrowth.idiomCardSelfRated} 卡`
                    : '本周未练'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>辨析与自评独立统计</div>
              </div>

              <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>政治理论精选</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                  {weeklyGrowth.theoryReadThisWeek > 0 ? `已读 ${weeklyGrowth.theoryReadThisWeek} 篇` : '本周未读'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>收藏 {weeklyGrowth.theorySavedTotal} 篇</div>
              </div>

              <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>专注计时</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                  {weeklyGrowth.focusMinutesThisWeek > 0 ? `${weeklyGrowth.focusMinutesThisWeek} 分钟` : '本周未记'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>切页不中断</div>
              </div>
            </div>

            {weeklyGrowth.comparableDeltas.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {weeklyGrowth.comparableDeltas.map((d, idx) => (
                  <div
                    key={`${d.label}-${idx}`}
                    className="surface-pill tabular"
                    style={{ padding: '8px 12px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}
                  >
                    <span style={{ fontWeight: 700 }}>{d.label}</span>
                    <span style={{ fontWeight: 700, color: d.savedSec > 0.2 ? 'var(--good)' : d.savedSec < -0.2 ? 'var(--bad)' : 'var(--text)' }}>
                      {d.prevAcc}% → {d.latestAcc}%
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="chip chip--active"
                style={{ fontSize: 11, padding: '5px 10px' }}
                onClick={() => {
                  const md = formatWeeklyReportMarkdown(weeklyProReport);
                  navigator.clipboard?.writeText(md).then(() => {
                    onToast('已复制本周 Markdown 学习周报');
                  }).catch(() => {
                    onToast('复制失败，请使用下方下载按钮');
                  });
                }}
              >
                复制 Markdown 周报
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 11, padding: '5px 10px' }}
                onClick={() => {
                  const md = formatWeeklyReportMarkdown(weeklyProReport);
                  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `xiaoan-weekly-report-${new Date().toISOString().slice(0, 10)}.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                下载周报 .md
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 11, padding: '5px 10px' }}
                onClick={() => {
                  const csv = formatMistakesCsv(payload.mistakes);
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `xiaoan-mistakes-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                导出全部错题 .csv
              </button>
            </div>
          </div>
        )}
        {chartTab === 'trend' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <TrendChart points={trends} />
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                  行测 + 申论双科复盘对比（近 14 天）
                </span>
              </div>
              <div className="tabular" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>行测累计刷题</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)', marginTop: 2 }}>
                    {dualTrends.xingceQuestions} 题
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                    综合正确率 {dualTrends.xingceAccuracy}%
                  </div>
                </div>
                <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>申论工坊自评</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--good)', marginTop: 2 }}>
                    {dualTrends.shenlunSessions} 篇
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                    要点均覆盖 {dualTrends.shenlunAvgPct}%
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        {chartTab === 'heatmap' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Heatmap28
              cells={heatmapCells}
              theme={preferences.theme}
              selectedDateKey={selectedHeatKey}
              onSelectCell={(cell) =>
                setSelectedHeatKey((prev) => (prev === cell.dateKey ? null : cell.dateKey))
              }
            />
            {selectedHeatKey ? (() => {
              const cell = heatmapCells.find((c) => c.dateKey === selectedHeatKey);
              if (!cell) return null;
              const matchKey = (ts: number) => {
                const d = new Date(ts);
                const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                return k === cell.dateKey;
              };
              const dayRecs = payload.records.filter((r) => matchKey(r.timestamp));
              const q = dayRecs.reduce((s, r) => s + r.totalCount, 0);
              const c = dayRecs.reduce((s, r) => s + r.correctCount, 0);
              const ms = dayRecs.reduce((s, r) => s + r.durationMs, 0);
              const fMins = Math.round(
                payload.focusSessions
                  .filter((f) => matchKey(f.timestamp))
                  .reduce((s, f) => s + (f.actualSeconds || 0), 0) / 60
              );
              return (
                <div className="surface-pill tabular" style={{ padding: '9px 12px', borderRadius: 14, fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <strong>{cell.dateKey}</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {q > 0
                      ? `刷题 ${q} 题 · 正确率 ${Math.round((c / q) * 100)}% · 均${Math.round((ms / 1000 / q) * 10) / 10}s`
                      : '当日暂无客观刷题记录'}
                    {fMins > 0 ? ` · 专注 ${fMins}m` : ''}
                  </span>
                </div>
              );
            })() : (
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>点按任意日期格子可查看当日明细</div>
            )}
          </div>
        )}
        {chartTab === 'weakness' && (
          weakness.length === 0 && dueRetryCount === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '18px 0' }}>
              完成练习后自动按正确率与耗时排序薄弱专项
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
              {dueRetryCount > 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ padding: '10px 14px', fontSize: 13 }}
                  onClick={onStartDueRetry}
                >
                  <Play size={13} /> 今日到期错题一键重刷（{dueRetryCount} 题 · 对 2 次自动斩）
                </button>
              ) : null}
              {weakness.slice(0, 8).map((w) => {
                const barColor = w.accuracy < 65 ? 'var(--bad)' : w.accuracy >= 85 ? 'var(--good)' : 'var(--accent)';
                return (
                  <div key={w.subType} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>{w.label}</span>
                      <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                        <strong style={{ color: barColor }}>{w.accuracy}%</strong> · 均{w.avgSec}s · {w.attempts}题
                      </span>
                    </div>
                    <div style={{ height: 4, borderRadius: 999, background: 'var(--surface-alt)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.max(4, w.accuracy)}%`, borderRadius: 999, background: barColor }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
        {chartTab === 'mocks' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>追踪国省考真题 / 模考提分轨迹</span>
              <button type="button" className="btn btn-soft btn-pill" style={{ padding: '6px 12px', fontSize: 12 }} onClick={onOpenMockSheet}>
                <Plus size={14} /> 记模考
              </button>
            </div>
            {(payload.mockExams ?? []).length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>
                点「记模考」，记录每次模考总分与三大模块正确率
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
                {(payload.mockExams ?? []).slice(0, 10).map((m) => (
                  <div key={m.id} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {new Date(m.timestamp).toLocaleDateString()}
                        {m.dataAcc ? ` · 资料${m.dataAcc}%` : ''}
                        {m.logicAcc ? ` · 判断${m.logicAcc}%` : ''}
                        {m.verbalAcc ? ` · 言语${m.verbalAcc}%` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span style={{ fontSize: 16, fontWeight: 800, color: m.totalScore >= 75 ? 'var(--good)' : 'var(--accent)' }}>{m.totalScore}</span>
                      <button type="button" className="btn btn-icon" style={{ width: 26, height: 26, color: 'var(--text-muted)' }} onClick={() => onDeleteMockExam(m.id)} title="删除记录">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
