import React, { useRef, useState } from 'react';

export interface PillTabItem<T extends string> {
  id: T;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
}

interface SlidingPillTabBarProps<T extends string> {
  tabs: PillTabItem<T>[];
  activeTab: T;
  onChange: (tab: T) => void;
}

export function SlidingPillTabBar<T extends string>({
  tabs,
  activeTab,
  onChange,
}: SlidingPillTabBarProps<T>) {
  const barRef = useRef<HTMLDivElement>(null);
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === activeTab)
  );
  const draggingRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const startRef = useRef<{ x: number; moved: boolean; pointerId: number }>({
    x: 0,
    moved: false,
    pointerId: -1,
  });

  const computeRatio = (clientX: number): number => {
    const el = barRef.current;
    if (!el) return activeIndex;
    const rect = el.getBoundingClientRect();
    const innerWidth = rect.width - 10;
    const relX = Math.max(0, Math.min(innerWidth, clientX - rect.left - 5));
    const slotW = innerWidth / tabs.length;
    const ratio = (relX - slotW / 2) / slotW;
    return Math.max(0, Math.min(tabs.length - 1, ratio));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    suppressNextClickRef.current = false;
    startRef.current = { x: e.clientX, moved: false, pointerId: e.pointerId };
    setDragging(true);
    setDragIndex(activeIndex);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    if (!startRef.current.moved && Math.abs(e.clientX - startRef.current.x) > 6) {
      startRef.current.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
    }
    if (startRef.current.moved) {
      setDragIndex(computeRatio(e.clientX));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const wasDragged = startRef.current.moved;
    draggingRef.current = false;
    setDragging(false);
    setDragIndex(null);
    if (wasDragged) {
      suppressNextClickRef.current = true;
      const finalPos = Math.round(computeRatio(e.clientX));
      const target = tabs[finalPos];
      if (target) onChange(target.id);
    }
  };

  const currentPos = dragIndex !== null ? dragIndex : activeIndex;
  const isActivelySliding = dragging && startRef.current.moved;

  return (
    <>
      <div className="floating-tab-scrim" aria-hidden="true" />
      <div className="floating-tab-wrap">
        <div
          ref={barRef}
          className="floating-tab-bar"
          style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
          role="tablist"
          aria-label="主导航栏"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            draggingRef.current = false;
            setDragging(false);
            setDragIndex(null);
          }}
        >
          {/* iOS 26 Liquid Glass Sliding Lens */}
          <div
            className={`floating-tab-pill ${isActivelySliding ? 'floating-tab-pill--dragging' : ''}`}
            style={{
              width: `calc((100% - 10px) / ${tabs.length})`,
              transform: `translateX(${currentPos * 100}%) ${
                isActivelySliding ? 'scaleX(1.07) scaleY(0.95)' : 'scale(1)'
              }`,
              transition: isActivelySliding
                ? 'transform 0.04s linear, box-shadow 0.15s ease'
                : 'transform 0.38s cubic-bezier(0.28, 1.24, 0.46, 1), box-shadow 0.2s ease',
            }}
          />
          {tabs.map((tab, idx) => {
            const isHighlighted =
              dragIndex !== null ? Math.round(dragIndex) === idx : tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tab.id === activeTab}
                className={`floating-tab-item ${isHighlighted ? 'active' : ''}`}
                style={{
                  transform: isHighlighted ? 'scale(1.04)' : 'scale(1)',
                }}
                onClick={() => {
                  if (suppressNextClickRef.current) {
                    suppressNextClickRef.current = false;
                    return;
                  }
                  onChange(tab.id);
                }}
              >
                {tab.renderIcon(isHighlighted)}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
