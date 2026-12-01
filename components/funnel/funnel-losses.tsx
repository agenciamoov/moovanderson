'use client'

import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber, formatPercent } from '@/lib/format'
import type { FunnelAnalysis } from '@/lib/funnel-types'
import { Section } from '@/components/funnel/shared'
import { CHART_COLORS, ChartTooltip } from '@/components/funnel/charts'

const PALETTE = ['#0e4b5a', '#f26b1d', '#3f7482', '#8a857c', '#f6c3a0', '#ddd6ca']

export function LossReasons({ data }: { data: FunnelAnalysis }) {
  const totalLost = data.lossReasons.reduce((sum, item) => sum + item.count, 0) || 1
  const top = data.lossReasons.slice(0, 5)
  const others = data.lossReasons.slice(5).reduce((sum, item) => sum + item.count, 0)
  const reasons = others ? [...top, { name: 'Outros', count: others }] : top

  return (
    <div className="flex-1">
      <Section title="Motivos de perda" description={`${formatNumber(totalLost)} negociações perdidas, por motivo informado.`}>
        {reasons.length === 0 ? (
          <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Nenhuma perda registrada.</p>
        ) : (
          <div className="flex flex-1 flex-col items-center gap-6 sm:flex-row">
            <div className="relative size-40 shrink-0" role="img" aria-label="Motivos de perda">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={reasons} dataKey="count" nameKey="name" innerRadius={50} outerRadius={74} paddingAngle={2} stroke="none">
                    {reasons.map((item, index) => (
                      <Cell key={item.name} fill={PALETTE[index % PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-semibold tabular-nums text-foreground">{formatNumber(totalLost)}</span>
                <span className="text-xs text-muted-foreground">perdidas</span>
              </div>
            </div>
            <ul className="flex w-full min-w-0 flex-1 flex-col justify-center gap-3">
              {reasons.map((item, index) => (
                <li key={item.name} className="flex items-center gap-2 text-sm">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: PALETTE[index % PALETTE.length] }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-foreground" title={item.name}>{item.name}</span>
                  <span className="font-semibold tabular-nums text-foreground">{formatNumber(item.count)}</span>
                  <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{formatPercent(item.count / totalLost)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
    </div>
  )
}

export function LossByStage({ data }: { data: FunnelAnalysis }) {
  const stages = data.lostByStage.slice(0, 7)

  return (
    <div className="flex-1">
      <Section title="Onde as vendas são perdidas" description="Última etapa em que o lead estava antes de ser perdido.">
        {stages.length === 0 ? (
          <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Sem dados de etapa para as perdas.</p>
        ) : (
          <div className="relative min-h-60 flex-1" role="img" aria-label="Perdas por etapa do funil">
            <div className="absolute inset-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stages} layout="vertical" margin={{ left: 0, right: 36, top: 4, bottom: 4 }}>
                  <CartesianGrid horizontal={false} stroke={CHART_COLORS.grid} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: CHART_COLORS.axis }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: CHART_COLORS.axis }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'rgba(100,116,139,0.08)' }} content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Perdidas" radius={[0, 6, 6, 0]} barSize={16}>
                    {stages.map((item, index) => (
                      <Cell key={item.name} fill={index === 0 ? '#f26b1d' : '#b3ccd2'} />
                    ))}
                    <LabelList dataKey="count" position="right" style={{ fontSize: 12, fontWeight: 600 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </Section>
    </div>
  )
}
