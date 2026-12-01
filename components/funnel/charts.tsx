'use client'

import { useEffect, useState } from 'react'
import type { Severity } from '@/lib/funnel-diagnosis'

export const CHART_COLORS = {
  primary: 'var(--primary)',
  good: '#0e6b5f',
  warn: '#f26b1d',
  bad: '#b3261e',
  neutral: '#8a857c',
  grid: 'var(--border)',
  axis: 'var(--muted-foreground)',
}

export const severityColor: Record<Severity, string> = {
  critico: CHART_COLORS.bad,
  atencao: CHART_COLORS.warn,
  ok: CHART_COLORS.good,
}

export const rateColor = (value: number | null, good = 0.8, warn = 0.6) =>
  value === null ? CHART_COLORS.neutral : value >= good ? CHART_COLORS.good : value >= warn ? CHART_COLORS.warn : CHART_COLORS.bad

export const rateTone = (value: number, good = 0.8, warn = 0.6): 'good' | 'warn' | 'bad' =>
  value >= good ? 'good' : value >= warn ? 'warn' : 'bad'

export function useMounted() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  return mounted
}

export function CountUp({
  value,
  format = (current) => String(Math.round(current)),
  duration = 900,
}: {
  value: number
  format?: (current: number) => string
  duration?: number
}) {
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCurrent(value)
      return
    }
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      setCurrent(value * (1 - Math.pow(1 - progress, 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  return <>{format(current)}</>
}

export function Ring({
  value,
  color,
  size = 96,
  stroke = 10,
  label,
  sublabel,
}: {
  value: number
  color: string
  size?: number
  stroke?: number
  label: string
  sublabel?: string
}) {
  const mounted = useMounted()
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(Math.max(value, 0), 1)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label} ${sublabel ?? ''}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--track, #e6e0d5)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={mounted ? circumference * (1 - clamped) : circumference}
          style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs font-semibold leading-none tabular-nums text-foreground">{label}</span>
        {sublabel && <span className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">{sublabel}</span>}
      </div>
    </div>
  )
}

type TooltipEntry = { name?: string; value?: number | string; color?: string; payload?: Record<string, unknown> }

export function ChartTooltip({
  active,
  payload,
  label,
  extra,
}: {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string
  extra?: (row: Record<string, unknown>) => string[]
}) {
  if (!active || !payload?.length) return null
  const lines = payload[0].payload && extra ? extra(payload[0].payload) : []
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-foreground">{label ?? payload[0].name}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="flex items-center gap-2 text-muted-foreground">
          <span className="h-2 w-2 rounded-full" style={{ background: entry.color }} aria-hidden />
          {entry.name}: <span className="font-semibold text-foreground">{entry.value}</span>
        </p>
      ))}
      {lines.map((line) => (
        <p key={line} className="mt-1 text-muted-foreground">{line}</p>
      ))}
    </div>
  )
}
