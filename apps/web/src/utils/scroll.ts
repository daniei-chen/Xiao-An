let activeScrollRaf: number | null = null;

function setScrollTopImmediate(y: number): void {
  const el = document.scrollingElement || document.documentElement;
  window.scrollTo(0, y);
  el.scrollTop = y;
  document.documentElement.scrollTop = y;
  document.body.scrollTop = y;
}

export function scrollPageToTop(smooth = false): void {
  if (activeScrollRaf !== null) {
    cancelAnimationFrame(activeScrollRaf);
    activeScrollRaf = null;
  }

  if (!smooth) {
    setScrollTopImmediate(0);
    requestAnimationFrame(() => setScrollTopImmediate(0));
    return;
  }

  const el = document.scrollingElement || document.documentElement;
  const startY = Math.max(
    window.scrollY || 0,
    el.scrollTop || 0,
    document.documentElement.scrollTop || 0,
    document.body.scrollTop || 0
  );
  if (startY <= 1) {
    setScrollTopImmediate(0);
    return;
  }

  const durationMs = 240;
  const startTime = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - startTime) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    const nextY = Math.round(startY * (1 - eased));
    setScrollTopImmediate(nextY);
    if (t < 1) {
      activeScrollRaf = requestAnimationFrame(step);
    } else {
      activeScrollRaf = null;
      setScrollTopImmediate(0);
    }
  };
  activeScrollRaf = requestAnimationFrame(step);
}
