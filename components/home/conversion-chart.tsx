'use client'

import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip, Panel } from '@/components/home/panel'
import { formatNumber, formatPercent } from '@/lib/format'
import type { MonthMetrics } from '@/lib/home-metrics'

export function ConversionChart({ months }: { months: MonthMetrics[] }) {
  const data = months.map((month) => ({
    label: month.label,
    longLabel: month.longLabel,
    leads: month.leads,
    sales: month.sales,
    conversion: month.conversion === null ? null : Number((month.conversion * 100).toFixed(1)),
  }))

  return (
    <Panel title="Leads, vendas e conversão" description="Quantos leads entraram, quantos viraram venda e a taxa de conversão por mês.">
      <div className="h-64 w-full" role="img" aria-label="Gráfico combinado de leads, vendas e taxa de conversão por mês">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
            <YAxis yAxisId="count" width={36} tickLine={false} axisLine={false} allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
            <YAxis yAxisId="rate" orientation="right" width={44} tickLine={false} axisLine={false} tickFormatter={(value: number) => `${value}%`} tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }} />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={({ active, payload }) => {
                const item = payload?.[0]?.payload as (typeof data)[number] | undefined
                return (
                  <ChartTooltip
                    active={active}
                    label={item?.longLabel}
                    rows={item ? [
                      { name: 'Leads', value: formatNumber(item.leads), color: 'var(--chart-1)' },
                      { name: 'Vendas', value: formatNumber(item.sales), color: 'var(--chart-3)' },
                      { name: 'Conversão', value: formatPercent(item.conversion === null ? null : item.conversion / 100, 1), color: 'var(--chart-2)' },
                    ] : []}
                  />
                )
              }}
            />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
            <Bar yAxisId="count" dataKey="leads" name="Leads" fill="var(--chart-1)" fillOpacity={0.85} radius={[6, 6, 0, 0]} maxBarSize={32} />
            <Bar yAxisId="count" dataKey="sales" name="Vendas" fill="var(--chart-3)" radius={[6, 6, 0, 0]} maxBarSize={32} />
            <Line yAxisId="rate" type="monotone" dataKey="conversion" name="Conversão (%)" stroke="var(--chart-2)" strokeWidth={2.5} dot={{ r: 3, fill: 'var(--chart-2)' }} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
