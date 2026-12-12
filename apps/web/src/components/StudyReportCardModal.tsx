import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { SyncPayload, computeStudyReportCardData } from '@xingce/core';
import { APP_VERSION, registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface StudyReportCardModalProps {
  open: boolean;
  payload: SyncPayload;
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
  onClose,
  onToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderedOk, setRenderedOk] = useState(false);

  const report = useMemo(() => computeStudyReportCardData(payload), [payload]);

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

    // Warm crisp gradient card background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#F5F7FF');
    bgGrad.addColorStop(0.55, '#FFFFFF');
    bgGrad.addColorStop(1, '#EFF6FF');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Top accent bar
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

    // 4 Stat cards
    const stats = [
      { label: '累计精刷题数', value: `${report.totalAnswered} 题`, sub: `今日已做 ${report.todayDone} 题` },
      { label: '综合正确率', value: `${report.accuracyPct}%`, sub: `累计打卡 ${report.streakDays} 天` },
      { label: '顽固错题脱敏', value: `${report.desensitizedMistakes} 题`, sub: `待清错题 ${report.activeMistakes} 题` },
      { label: '私人记忆卡片', value: `${report.customCardCount} 张`, sub: '离线 FSRS 抗遗忘' },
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

    // Quote card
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

    // Footer
    const todayStr = new Date().toISOString().slice(0, 10);
    ctx.fillStyle = '#64748B';
    ctx.font = '20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`公考这一路，小岸陪着你 · https://kaogong.art`, 44, 920);
    ctx.fillText(`v${APP_VERSION} · 生成于 ${todayStr} · 纯本地绘制`, 44, 954);

    setRenderedOk(true);
  }, [open, report]);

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
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <strong style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Share2 size={16} color="var(--accent)" /> 纯本地备考战报图
          </strong>
          <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={onClose} aria-label="关闭战报">
            <X size={15} />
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
