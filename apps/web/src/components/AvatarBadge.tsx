import React, { useState } from 'react';

export interface AvatarPresetOption {
  id: string;
  label: string;
  bg: string;
  emoji?: string;
  useMascot?: boolean;
}

export const AVATAR_PRESETS: AvatarPresetOption[] = [
  { id: 'bear-default', label: '小岸雪熊', bg: 'linear-gradient(145deg, #EFF6FF 0%, #DBEAFE 100%)', useMascot: true },
  { id: 'bear-scholar', label: '书卷蓝', bg: 'linear-gradient(145deg, #2563EB 0%, #1D4ED8 100%)', emoji: '📘' },
  { id: 'bear-calm', label: '青岚绿', bg: 'linear-gradient(145deg, #10B981 0%, #059669 100%)', emoji: '🌿' },
  { id: 'bear-spark', label: '晨光橙', bg: 'linear-gradient(145deg, #F59E0B 0%, #D97706 100%)', emoji: '✨' },
  { id: 'bear-night', label: '星夜靛', bg: 'linear-gradient(145deg, #334155 0%, #0F172A 100%)', emoji: '🌙' },
  { id: 'bear-lotus', label: '江淮印', bg: 'linear-gradient(145deg, #0EA5E9 0%, #0369A1 100%)', emoji: '🏔️' },
];

interface AvatarBadgeProps {
  avatarUrl?: string;
  avatarPreset?: string;
  nickname?: string;
  size?: number;
  ring?: boolean;
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatarUrl,
  avatarPreset = 'bear-default',
  nickname = '小岸',
  size = 44,
  ring = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const preset = AVATAR_PRESETS.find((p) => p.id === avatarPreset) ?? AVATAR_PRESETS[0];
  const showCustomImg = Boolean(avatarUrl && !imgFailed);

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: showCustomImg ? 'var(--surface-elevated)' : preset.bg,
        border: ring ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
        boxShadow: ring ? '0 4px 14px -3px rgba(0, 122, 255, 0.35)' : 'var(--shadow-elevated)',
        userSelect: 'none',
      }}
      aria-label={nickname}
    >
      {showCustomImg ? (
        <img
          src={avatarUrl}
          alt={nickname}
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : preset.useMascot ? (
        <img
          src="./favicon.png"
          alt={nickname}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <span style={{ fontSize: Math.round(size * 0.46), lineHeight: 1.1 }}>{preset.emoji}</span>
      )}
    </div>
  );
};

/**
 * Center-crop and compress a user-selected avatar image file to a crisp 200x200 JPEG data URL (~15-30 KB).
 */
export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件（JPG / PNG / WebP）');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('图片解码失败，请换一张图片'));
    el.src = dataUrl;
  });

  const targetSize = 200;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前环境不支持图片裁剪');

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetSize, targetSize);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

  const output = canvas.toDataURL('image/jpeg', 0.82);
  if (output.length > 320 * 1024) {
    return canvas.toDataURL('image/jpeg', 0.65);
  }
  return output;
}
