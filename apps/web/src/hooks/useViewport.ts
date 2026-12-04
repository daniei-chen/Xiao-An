import { useEffect, useState } from 'react';

export interface ViewportState {
  width: number;
  height: number;
  isTablet: boolean; // >= 768px 且可用高度足够 (iPad / Android Pad portrait or landscape)
  isWideTablet: boolean; // >= 900px 且可用高度足够 (Landscape tablet / split workspace)
}

/**
 * 判定「平板布局」所需的最小可用高度（CSS px）。
 *
 * 只按宽度判定会把手机横屏误判成平板：
 * - 手机横屏（915×411、844×390、740×360）实际 innerHeight 通常只有 330–430px；
 * - 平板横屏（iPad 1024×768、安卓平板 1280×800）可用高度 ≥ 700px；
 * - 平板竖屏（iPad 768×1024）远高于阈值，且软键盘弹起最多占用约 300px，仍不会跌破 500。
 *
 * 500px 落在两组之间，留出 60–100px 波动余量（地址栏、手势条、键盘），
 * 因此「宽 >= 768 且高 >= 500」才视为平板。
 */
export const MIN_TABLET_HEIGHT = 500;

function readViewport(): ViewportState {
  if (typeof window === 'undefined') {
    return { width: 412, height: 915, isTablet: false, isWideTablet: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const hasTabletHeight = height >= MIN_TABLET_HEIGHT;
  return {
    width,
    height,
    isTablet: width >= 768 && hasTabletHeight,
    isWideTablet: width >= 900 && hasTabletHeight,
  };
}

export function useViewport(): ViewportState {
  const [vp, setVp] = useState<ViewportState>(readViewport);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setVp(readViewport());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return vp;
}
