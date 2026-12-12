import React, { useMemo, useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { isRunningInCapacitor } from '../utils/nativeBridge';

const DISMISS_KEY = 'xiaoan_install_guide_dismissed_v1';

/**
 * 仅在微信内置浏览器或 iOS Safari 非全屏态出现的一次性轻引导，不打扰桌面与 Android App 用户。
 */
export const InstallGuideBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const envKind = useMemo<'wechat' | 'ios_safari' | null>(() => {
    if (typeof window === 'undefined' || isRunningInCapacitor()) return null;
    const ua = navigator.userAgent || '';
    if (/MicroMessenger/i.test(ua)) return 'wechat';
    const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const navAny = navigator as Navigator & { standalone?: boolean };
    const isStandalone = Boolean(navAny.standalone) || window.matchMedia?.('(display-mode: standalone)').matches;
    if (isIos && !isStandalone) return 'ios_safari';
    return null;
  }, []);

  if (dismissed || !envKind) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="v090-banner" role="region" aria-label="安装与全屏引导">
      <Smartphone size={16} color="var(--accent)" style={{ flexShrink: 0 }} />
      <div className="v090-banner-body">
        {envKind === 'wechat' ? (
          <>
            <strong>微信内提示：</strong>右上角点「···」选择在默认浏览器中打开，可稳定离线缓存与下载 Android 安装包。
          </>
        ) : (
          <>
            <strong>iOS 全屏体验：</strong>在 Safari 底部点「分享」→「添加到主屏幕」，即可离线全屏刷题。
          </>
        )}
      </div>
      <button
        type="button"
        className="btn btn-icon"
        style={{ width: 26, height: 26, flexShrink: 0 }}
        onClick={dismiss}
        aria-label="关闭安装引导"
      >
        <X size={13} />
      </button>
    </div>
  );
};
