import { useEffect, useState } from 'react';

export interface ViewportState {
  width: number;
  height: number;
  isTablet: boolean; // >= 768px (iPad / Android Pad portrait or landscape)
  isWideTablet: boolean; // >= 900px (Landscape tablet / split workspace)
}

function readViewport(): ViewportState {
  if (typeof window === 'undefined') {
    return { width: 412, height: 915, isTablet: false, isWideTablet: false };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  return {
    width,
    height,
    isTablet: width >= 768,
    isWideTablet: width >= 900,
  };
}

export function useViewport(): ViewportState {
  const [vp, setVp] = useState<ViewportState>(readViewport);

  useEffect(() => {
    const onResize = () => setVp(readViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return vp;
}
