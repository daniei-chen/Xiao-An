import React from 'react';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: React.CSSProperties;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: SegmentedControlProps<T>) {
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.id === value)
  );
  const widthPct = 100 / Math.max(1, options.length);

  return (
    <div
      className="segmented-track"
      role="radiogroup"
      style={{
        gridTemplateColumns: `repeat(${options.length}, 1fr)`,
        ...style,
      }}
    >
      <div
        className="segmented-thumb"
        style={{
          width: `calc(${widthPct}% - ${6 / options.length}px)`,
          transform: `translateX(${activeIdx * 100}%)`,
        }}
      />
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            className={`segmented-option ${active ? 'active' : ''}`}
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
