'use client'

import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip, Panel } from '@/components/home/panel'
import { DeltaChip, type DeltaTone } from '@/components/home/delta-chip'
import { formatMoney, formatNumber } from '@/lib/format'
import { computeDelta, type MonthMetrics } from '@/lib/home-metrics'

type MetricId = 'leads' | 'sales' | 'spend' | 'costPerLead'

const METRICS: { id: MetricId; label: string; format: (value: number) => string; tone: DeltaTone }[] = [
  { id: 'leads', label: 'Leads', format: formatNumber, tone: 'up-good' },
  { id: 'sales', label: 'Vendas', format: formatNumber, tone: 'up-good' },
  { id: 'spend', label: 'Investimento', format: formatMoney, tone: 'neutral' },
  { id: 'costPerLead', label: 'Custo por lead', format: formatMoney, tone: 'down-good' },
]

export function GrowthChart({ months, budget, selectedKey }: { months: MonthMetrics[]; budget: number; selectedKey: string }) {
  const [metricId, setMetricId] = useState<MetricId>('leads')
  const metric = METRICS.find((item) => item.id === metricId) ?? METRICS[0]
  const data = months.map((month) => ({ label: month.label, longLabel: month.longLabel, value: month[metric.id] ?? 0 }))
  const foundIndex = months.findIndex((month) => month.key === selectedKey)
  const lastIndex = foundIndex >= 0 ? foundIndex : data.length - 1
  const current = months[lastIndex]?.[metric.id] ?? null
  const previous = months[lastIndex - 1]?.[metric.id] ?? null
  const showBudget = metric.id === 'spend' && budget > 0

  return (
    <Panel
      title="Crescimento mês a mês"
      description={`${months.length} meses até ${months[months.length - 1]?.longLabel.toLowerCase() ?? 'agora'}, com o mês selecionado em destaque.`}
      action={
        <div role="tablist" aria-label="Métrica do gráfico" className="inline-flex flex-wrap rounded-full border border-border bg-muted/50 p-0.5">
          {METRICS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === metricId}
              onClick={() => setMetricId(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${
                item.id === metricId ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{current !== null ? metric.format(current) : '—'}</p>
          <p className="mt-1 text-xs text-muted-foreground">{months[lastIndex]?.longLabel} · {metric.label.toLowerCase()}</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <DeltaChip delta={computeDelta(current, previous)} tone={metric.tone} />
          vs {months[lastIndex - 1]?.longLabel.toLowerCase()}
        </div>
      </div>

      <div className="h-64 w-full" role="img" aria-label={`Gráfico de barras de ${metric.label.toLowerCase()} por mês`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
            <YAxis
              width={metric.id === 'leads' || metric.id === 'sales' ? 36 : 56}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
              tickFormatter={(value: number) => metric.format(value)}
            />
            {showBudget && <ReferenceLine y={budget} stroke="var(--status-bad)" strokeDasharray="4 4" label={{ value: 'Orçamento', position: 'insideTopRight', fontSize: 11, fill: 'var(--status-bad)' }} />}
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={({ active, payload }) => {
                const item = payload?.[0]?.payload as (typeof data)[number] | undefined
                return (
                  <ChartTooltip
                    active={active}
                    label={item?.longLabel}
                    rows={item ? [{ name: metric.label, value: metric.format(item.value), color: 'var(--chart-1)' }] : []}
                  />
                )
              }}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
              {data.map((item, index) => (
                <Cell key={item.label + index} fill={index === lastIndex ? 'var(--chart-2)' : 'var(--chart-1)'} fillOpacity={index === lastIndex ? 1 : 0.85} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
