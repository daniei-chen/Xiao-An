import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Download, Share2, X } from 'lucide-react';
import {
  DualSubjectSummary,
  SyncPayload,
  computeLearningMilestones,
  computeStudyReportCardData,
} from '@xingce/core';
import { APP_VERSION, registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface StudyReportCardModalProps {
  open: boolean;
  payload: SyncPayload;
  initialTemplate?: 'stage' | 'milestone';
  dualTrends?: DualSubjectSummary;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const StudyReportCardModal: React.FC<StudyReportCardModalProps> = ({
  open,
  payload,
  initialTemplate = 'stage',
  dualTrends,
  onClose,
  onToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderedOk, setRenderedOk] = useState(false);
  const [template, setTemplate] = useState<'stage' | 'milestone'>(initialTemplate);

  const report = useMemo(() => computeStudyReportCardData(payload), [payload]);
  const milestones = useMemo(() => computeLearningMilestones(payload), [payload]);

  useEffect(() => {
    if (open) setTemplate(initialTemplate);
  }, [open, initialTemplate]);

  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 750;
    const H = 1000;
    canvas.width = W;
    canvas.height = H;

    if (template === 'milestone') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0B5FFF');
      bg.addColorStop(0.5, '#1D4ED8');
      bg.addColorStop(1, '#312E81');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('小岸备考战报 · 1.0 成长里程碑', 48, 74);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
      ctx.fillText((payload.profile?.nickname || '上岸备考人').slice(0, 14), 48, 130);

      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
      const examLine =
        report.daysLeft !== null
          ? `距 ${report.targetExamName} 还有 ${report.daysLeft} 天 · 已解锁 ${milestones.unlockedCount}/${milestones.totalCount} 枚里程碑`
          : `已解锁 ${milestones.unlockedCount}/${milestones.totalCount} 枚里程碑 · 稳步积累`;
      ctx.fillText(examLine.slice(0, 32), 48, 174);

      drawRoundRect(ctx, 42, 214, 666, 650, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      const kpis = [
        { label: '累计做题', value: `${report.totalAnswered} 题`, color: '#1D1D1F' },
        { label: '综合正确率', value: `${report.accuracyPct}%`, color: '#007AFF' },
        { label: '错题脱敏', value: `${report.desensitizedMistakes} 题`, color: '#10B981' },
        { label: '连续打卡', value: `${report.streakDays} 天`, color: '#F59E0B' },
      ];
      kpis.forEach((k, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 72 + col * 310;
        const y = 248 + row * 136;
        drawRoundRect(ctx, x, y, 294, 118, 18);
        ctx.fillStyle = '#F5F7FB';
        ctx.fill();
        ctx.fillStyle = '#6B7280';
        ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.label, x + 22, y + 40);
        ctx.fillStyle = k.color;
        ctx.font = 'bold 38px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.value, x + 22, y + 92);
      });

      drawRoundRect(ctx, 72, 534, 606, 174, 18);
      ctx.fillStyle = '#EEF4FF';
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('行测 + 申论双科战绩与卡片积累', 96, 576);

      ctx.fillStyle = '#1E293B';
      ctx.font = '22px system-ui, -apple-system, sans-serif';
      const xingceText = dualTrends
        ? `行测累计 ${dualTrends.xingceQuestions} 题（均正确率 ${dualTrends.xingceAccuracy}%）`
        : `累计精刷 ${report.totalAnswered} 题 · 今日 ${report.todayDone} 题`;
      const shenlunText = dualTrends
        ? `申论工坊 ${dualTrends.shenlunSessions} 篇（均覆盖率 ${dualTrends.shenlunAvgPct}%）`
        : `私人记忆卡片 ${report.customCardCount} 张 · 待清错题 ${report.activeMistakes} 题`;
      ctx.fillText(xingceText, 96, 622);
      ctx.fillText(shenlunText, 96, 662);

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      const badgeLine = milestones.items
        .filter((i) => i.unlocked)
        .slice(0, 3)
        .map((i) => `[${i.title}]`)
        .join(' ');
      ctx.fillText(badgeLine || '持续积累，向首枚里程碑进发！', 72, 766);

      ctx.fillStyle = '#64748B';
      ctx.font = '20px system-ui, -apple-system, sans-serif';
      ctx.fillText(`小岸 v${APP_VERSION} · ${new Date().toISOString().slice(0, 10)} · 纯本地绘制`, 72, 825);
      setRenderedOk(true);
      return;
    }

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#F5F7FF');
    bgGrad.addColorStop(0.55, '#FFFFFF');
    bgGrad.addColorStop(1, '#EFF6FF');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const headerGrad = ctx.createLinearGradient(44, 44, W - 44, 240);
    headerGrad.addColorStop(0, '#2563EB');
    headerGrad.addColorStop(1, '#4F46E5');
    ctx.fillStyle = headerGrad;
    drawRoundRect(ctx, 44, 44, W - 88, 210, 28);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('小岸 · 备考阶段战报', 76, 100);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
    const countdownTitle =
      report.daysLeft !== null
        ? `${report.targetExamName} · 还剩 ${report.daysLeft} 天`
        : `${report.targetExamName}`;
    ctx.fillText(countdownTitle.slice(0, 22), 76, 165);

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '24px system-ui, -apple-system, sans-serif';
    ctx.fillText(`当前阶段：${report.phaseLabel} · 擅长专项：${report.strongestSubject}`, 76, 214);

    const stats = [
      { label: '累计精刷题数', value: `${report.totalAnswered} 题`, sub: `今日已做 ${report.todayDone} 题` },
      { label: '综合正确率', value: `${report.accuracyPct}%`, sub: `累计打卡 ${report.streakDays} 天` },
      { label: '顽固错题脱敏', value: `${report.desensitizedMistakes} 题`, sub: `待清错题 ${report.activeMistakes} 题` },
      { label: '私人记忆卡片', value: `${report.customCardCount} 张`, sub: `已解锁里程碑 ${milestones.unlockedCount}/${milestones.totalCount}` },
    ];

    stats.forEach((st, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 44 + col * 340;
      const y = 290 + row * 185;
      ctx.fillStyle = '#FFFFFF';
      drawRoundRect(ctx, x, y, 322, 162, 22);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.label, x + 28, y + 48);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.value, x + 28, y + 104);

      ctx.fillStyle = '#475569';
      ctx.font = '20px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.sub, x + 28, y + 140);
    });

    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, 44, 676, W - 88, 178, 24);
    ctx.fill();
    ctx.strokeStyle = '#DBEAFE';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#2563EB';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('每日小岸批注', 76, 722);

    ctx.fillStyle = '#1E293B';
    ctx.font = '26px system-ui, -apple-system, sans-serif';
    const text = report.encouragement;
    const line1 = text.slice(0, 22);
    const line2 = text.slice(22, 44);
    ctx.fillText(line1, 76, 772);
    if (line2) ctx.fillText(line2, 76, 814);

    const todayStr = new Date().toISOString().slice(0, 10);
    ctx.fillStyle = '#64748B';
    ctx.font = '20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`公考这一路，小岸陪着你 · https://kaogong.art`, 44, 920);
    ctx.fillText(`v${APP_VERSION} · 生成于 ${todayStr} · 纯本地绘制`, 44, 954);

    setRenderedOk(true);
  }, [open, template, report, milestones, dualTrends, payload.profile?.nickname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `小岸备考战报-${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      triggerHaptic('success');
      onToast?.('战报图片已保存到本地下载目录');
    } catch {
      onToast?.('图片导出失败，请直接长按或截屏保存');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="纯本地备考战报图" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <strong style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {template === 'milestone' ? <Award size={16} color="var(--accent)" /> : <Share2 size={16} color="var(--accent)" />}
            <span>纯本地备考战报图</span>
          </strong>
          <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={onClose} aria-label="关闭战报">
            <X size={15} />
          </button>
        </div>

        <div className="subject-options" style={{ justifyContent: 'flex-start' }}>
          <button
            type="button"
            className={`btn btn-pill ${template === 'stage' ? 'btn-primary' : 'btn-tonal'}`}
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setTemplate('stage')}
          >
            复盘阶段战报
          </button>
          <button
            type="button"
            className={`btn btn-pill ${template === 'milestone' ? 'btn-primary' : 'btn-tonal'}`}
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setTemplate('milestone')}
          >
            成长里程碑海报
          </button>
        </div>

        <div className="v090-report-canvas-wrap">
          <canvas ref={canvasRef} aria-label="小岸备考阶段战报图" />
        </div>

        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ padding: '11px' }}
          disabled={!renderedOk}
          onClick={handleDownloadPng}
        >
          <Download size={15} /> 保存战报图片 (.png)
        </button>
      </div>
    </div>
  );
};
