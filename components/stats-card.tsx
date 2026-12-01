'use client';

import { useEffect, useRef, useState } from 'react';

interface StatsCardProps {
  title: string;
  value: string | number;
  description: string;
  accent?: 'blue' | 'green' | 'purple' | 'orange' | 'pink';
}

const accentStyles = {
  blue: { card: 'bg-petrol text-offwhite', muted: 'text-offwhite/70', value: 'text-offwhite' },
  green: { card: 'bg-ink text-offwhite', muted: 'text-offwhite/70', value: 'text-orange' },
  purple: { card: 'bg-orange-soft text-ink', muted: 'text-ink/70', value: 'text-ink' },
  orange: { card: 'bg-orange-soft text-ink', muted: 'text-ink/70', value: 'text-ink' },
  pink: { card: 'bg-secondary text-ink', muted: 'text-ink/70', value: 'text-ink' },
};

const COUNT_DURATION_MS = 900;

function useCountUp(target: string) {
  const isNumeric = /^\d+$/.test(target);
  const [display, setDisplay] = useState(isNumeric ? '0'.repeat(target.length) : target);
  const current = useRef(0);

  useEffect(() => {
    if (!isNumeric) {
      setDisplay(target);
      return;
    }
    const to = Number(target);
    const from = current.current;
    if (from === to) {
      setDisplay(target);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = to;
      setDisplay(target);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / COUNT_DURATION_MS, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(from + (to - from) * eased);
      current.current = value;
      setDisplay(String(value).padStart(target.length, '0'));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, isNumeric]);

  return display;
}

export function StatsCard({
  title,
  value,
  description,
  accent = 'blue',
}: StatsCardProps) {
  const style = accentStyles[accent];
  const display = useCountUp(String(value));

  return (
    <div className={`mv-lift rounded-lg border border-transparent p-6 ${style.card}`}>
      <p className={`text-sm font-medium ${style.muted}`}>{title}</p>
      <p className={`mt-2 text-4xl font-semibold tabular-nums tracking-tight ${style.value}`}>{display}</p>
      <p className={`mt-1 text-xs ${style.muted}`}>{description}</p>
    </div>
  );
}
