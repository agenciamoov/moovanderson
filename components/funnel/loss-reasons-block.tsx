'use client'

import { AlertTriangle, Info, RefreshCw } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART_COLORS, ChartTooltip } from '@/components/funnel/charts'
import { Button } from '@/components/ui/button'
import { useLossBreakdown } from '@/hooks/use-loss-breakdown'
import { formatNumber, formatPercent } from '@/lib/format'
import type { VirtusLossBreakdown } from '@/lib/virtus-funnels'

function Frame({ children, action, scopeLabel }: { children: React.ReactNode; action?: React.ReactNode; scopeLabel?: string }) {
  return (
    <section aria-labelledby="loss-reasons-title" className="fx-panel flex flex-col gap-5 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="loss-reasons-title" className="text-base font-semibold text-foreground">
            Principais motivos de perda
            {scopeLabel && <span className="text-primary"> · {scopeLabel}</span>}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {scopeLabel
              ? `Por que os leads de ${scopeLabel} foram perdidos.`
              : 'Por que os leads foram perdidos e qual campanha traz mais perda de cada tipo.'}
          </p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Skeleton() {
  return (
    <Frame>
      <div className="grid gap-6 lg:grid-cols-5" role="status" aria-live="polite">
        <span className="sr-only">Carregando motivos de perda…</span>
        <div className="h-64 animate-pulse rounded-lg bg-muted lg:col-span-2" />
        <div className="h-64 animate-pulse rounded-lg bg-muted lg:col-span-3" />
      </div>
    </Frame>
  )
}

function ReasonsChart({ data, wide }: { data: VirtusLossBreakdown; wide: boolean }) {
  const total = data.totalPerdidos || 1
  const bars = data.motivos.slice(0, 8)
  const height = Math.max(bars.length * 44, 160)

  return (
    <div className={`flex min-w-0 flex-col ${wide ? 'lg:col-span-5' : 'lg:col-span-2'}`}>
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        {formatNumber(data.totalPerdidos)} {data.totalPerdidos === 1 ? 'lead perdido' : 'leads perdidos'} no período
      </p>
      <div className="relative w-full" style={{ height }} role="img" aria-label="Gráfico de barras com os motivos de perda">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bars} layout="vertical" margin={{ left: 0, right: 40, top: 4, bottom: 4 }}>
              <CartesianGrid horizontal={false} stroke={CHART_COLORS.grid} />
              <XAxis type="number" allowDecimals={false} hide />
              <YAxis
                type="category"
                dataKey="nome"
                width={190}
                tick={{ fontSize: 12, fill: CHART_COLORS.axis }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: string) => (value.length > 30 ? `${value.slice(0, 29)}…` : value)}
              />
              <Tooltip
                cursor={{ fill: 'rgba(14,75,90,0.06)' }}
                content={<ChartTooltip extra={(row) => [`${formatPercent(Number(row.quantidade) / total)} das perdas`]} />}
              />
              <Bar dataKey="quantidade" name="Leads" radius={[0, 6, 6, 0]} barSize={18} animationDuration={900}>
                {bars.map((item, index) => (
                  <Cell key={item.nome} fill={index === 0 ? '#f26b1d' : '#0e4b5a'} fillOpacity={index === 0 ? 1 : Math.max(0.35, 0.85 - index * 0.1)} />
                ))}
                <LabelList dataKey="quantidade" position="right" style={{ fontSize: 12, fontWeight: 600 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}

export function LossReasonsBlock({
  period,
  campaign,
  campaignLabel,
}: {
  period: { de: string; ate: string }
  campaign: string
  campaignLabel?: string
}) {
  const { data, error, isLoading, isValidating, mutate } = useLossBreakdown(period, campaign)
  const scopeLabel = campaign ? (campaignLabel ?? 'campanha filtrada') : undefined

  if (isLoading && !data) return <Skeleton />

  if (error || !data) {
    return (
      <Frame scopeLabel={scopeLabel}>
        <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="flex items-start gap-2 text-sm text-destructive">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>{error instanceof Error ? error.message : 'Não foi possível carregar os motivos de perda.'}</span>
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void mutate()}>Tentar novamente</Button>
        </div>
      </Frame>
    )
  }

  return (
    <Frame
      scopeLabel={scopeLabel}
      action={
        <Button type="button" variant="outline" size="sm" onClick={() => void mutate()} disabled={isValidating}>
          <RefreshCw size={14} className={isValidating ? 'animate-spin' : ''} aria-hidden /> Atualizar
        </Button>
      }
    >
      {data.motivos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {scopeLabel ? `Nenhuma perda registrada em ${scopeLabel} no período.` : 'Nenhuma perda registrada no período.'}
        </p>
      ) : (
        <div className="grid gap-8">
          <ReasonsChart data={data} wide />
        </div>
      )}
      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        {formatNumber(data.totalDesqualificados)} leads desqualificados não entram no gráfico: a Virtus não registra motivo para eles. Dados em cache por 5 minutos.
      </p>
    </Frame>
  )
}
