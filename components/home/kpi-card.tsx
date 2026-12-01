'use client'

import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { ArrowUpRight, type LucideIcon } from 'lucide-react'
import { DeltaChip, type DeltaTone } from '@/components/home/delta-chip'
import type { Delta } from '@/lib/home-metrics'

export type KpiCardProps = {
  id: string
  icon: LucideIcon
  label: string
  value: string
  caption: string
  delta?: Delta
  deltaTone?: DeltaTone
  deltaCaption?: string
  spark?: number[]
  progress?: { share: number; tone: 'good' | 'warn' | 'bad' }
  lines: string[]
  onOpen: () => void
  index: number
}

const progressColor = { good: 'bg-(--status-good)', warn: 'bg-(--status-warn)', bad: 'bg-(--status-bad)' }

export function KpiCard({ id, icon: Icon, label, value, caption, delta, deltaTone, deltaCaption, spark, progress, lines, onOpen, index }: KpiCardProps) {
  const sparkData = spark?.map((point, position) => ({ position, point }))
  const gradientId = `spark-${id}`

  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ '--d': `${index * 60}ms` } as React.CSSProperties}
      className="fx-panel fx-rise group flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-5 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      aria-label={`${label}: abrir detalhes`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Icon className="h-4 w-4" aria-hidden />
          {label}
        </span>
        <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{value}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {delta && <DeltaChip delta={delta} tone={deltaTone} />}
          <span className="text-xs text-muted-foreground">{deltaCaption ?? caption}</span>
        </div>
      </div>

      <div className="h-12" aria-hidden>
        {sparkData ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="point" stroke="var(--chart-1)" strokeWidth={2} fill={`url(#${gradientId})`} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        ) : progress ? (
          <div className="flex h-full flex-col justify-end gap-2">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full ${progressColor[progress.tone]}`} style={{ width: `${Math.min(100, Math.max(0, progress.share * 100))}%` }} />
            </div>
          </div>
        ) : null}
      </div>

      <ul className="mt-auto flex flex-col gap-1 border-t border-border pt-3 text-xs text-muted-foreground">
        {lines.map((line) => <li key={line}>{line}</li>)}
      </ul>
    </button>
  )
}
