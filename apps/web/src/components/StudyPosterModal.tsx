import React, { useEffect, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import { DualSubjectSummary } from '@xingce/core';
import { registerBackHandler } from '../utils/nativeBridge';

interface StudyPosterModalProps {
  open: boolean;
  nickname: string;
  targetExamName?: string;
  daysLeft: number | null;
  summary: { totalQuestions: number; overallAccuracy: number; totalFocusMinutes: number };
  dualTrends: DualSubjectSummary;
  activeDays: number;
  streakDays: number;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const StudyPosterModal: React.FC<StudyPosterModalProps> = ({
  open,
  nickname,
  targetExamName,
  daysLeft,
  summary,
  dualTrends,
  activeDays,
  streakDays,
  onClose,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    const unreg = registerBackHandler(() => {
      onClose();
      return true;
    });

    const canvas = document.createElement('canvas');
    canvas.width = 750;
    canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, 1000);
      bg.addColorStop(0, '#0B5FFF');
      bg.addColorStop(0.45, '#007AFF');
      bg.addColorStop(1, '#1D4ED8');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 750, 1000);

      // Decorative soft circles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.arc(640, 120, 150, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(100, 880, 180, 0, Math.PI * 2);
      ctx.fill();

      // Header text
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('小岸备考战报 · 稳步上岸打卡', 48, 72);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 42px system-ui, -apple-system, sans-serif';
      ctx.fillText(nickname || '上岸备考人', 48, 128);

      const countdownLine =
        daysLeft !== null
          ? `距 ${targetExamName || '目标考试'} 还有 ${daysLeft} 天`
          : '持续积累 · 步步扎实';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(countdownLine, 48, 174);

      // Main white card
      drawRoundedRect(ctx, 42, 214, 666, 650, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // 4 core KPI tiles
      const kpis = [
        { label: '累计做题', value: `${summary.totalQuestions} 题`, color: '#1D1D1F' },
        { label: '行测综合率', value: `${summary.overallAccuracy}%`, color: '#007AFF' },
        { label: '累计专注', value: `${summary.totalFocusMinutes} 分`, color: '#10B981' },
        { label: '连续坚持', value: `${streakDays > 0 ? streakDays : activeDays} 天`, color: '#F59E0B' },
      ];
      kpis.forEach((k, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 72 + col * 310;
        const y = 250 + row * 140;
        drawRoundedRect(ctx, x, y, 294, 120, 18);
        ctx.fillStyle = '#F5F7FB';
        ctx.fill();
        ctx.fillStyle = '#6B7280';
        ctx.font = '600 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.label, x + 22, y + 42);
        ctx.fillStyle = k.color;
        ctx.font = '800 40px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.value, x + 22, y + 96);
      });

      // Dual subject summary
      drawRoundedRect(ctx, 72, 545, 604, 150, 18);
      ctx.fillStyle = '#EEF4FF';
      ctx.fill();
      ctx.fillStyle = '#0056D2';
      ctx.font = '700 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('行测 + 申论双科战绩', 96, 588);

      ctx.fillStyle = '#1D1D1F';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `行测累计 ${dualTrends.xingceQuestions} 题（均正确率 ${dualTrends.xingceAccuracy}%）`,
        96,
        632,
      );
      ctx.fillText(
        `申论工坊 ${dualTrends.shenlunSessions} 篇（要点均覆盖 ${dualTrends.shenlunAvgPct}%）`,
        96,
        670,
      );

      // Quote
      ctx.fillStyle = '#4B5563';
      ctx.font = '600 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('“日拱一卒，功不唐捐；行而不辍，未来可期。”', 72, 760);

      ctx.fillStyle = '#9CA3AF';
      ctx.font = '500 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(`生成日期：${new Date().toLocaleDateString()} · 小岸伴学助手`, 72, 825);

      setDataUrl(canvas.toDataURL('image/png'));
    }

    return unreg;
  }, [open, nickname, targetExamName, daysLeft, summary, dualTrends, activeDays, streakDays, onClose]);

  if (!open) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `小岸备考战报-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 460, maxHeight: '90vh', display: 'flex', flexDirection: 'column', gap: 10 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={16} color="var(--accent)" />
            <strong style={{ fontSize: 16 }}>个人备考战报海报</strong>
          </div>
          <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={onClose} aria-label="关闭">
            <X size={15} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', textAlign: 'center' }}>
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="小岸备考战报海报"
              style={{
                width: '100%',
                maxWidth: 340,
                borderRadius: 18,
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
              }}
            />
          ) : null}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ width: '100%', padding: '12px', fontSize: 14 }}
          onClick={handleDownload}
        >
          <Download size={15} /> 保存 PNG 战报海报
        </button>
      </div>
    </div>
  );
};
