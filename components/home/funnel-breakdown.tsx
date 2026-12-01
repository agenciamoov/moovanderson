'use client'

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip, Panel } from '@/components/home/panel'
import { formatNumber } from '@/lib/format'
import type { VirtusFunnel, VirtusLossReason } from '@/lib/virtus-funnels'

const AXIS_TICK = { fontSize: 12, fill: 'var(--muted-foreground)' }

export function StageChart({ funnel }: { funnel: VirtusFunnel | undefined }) {
  const data = (funnel?.etapas ?? []).map((stage) => ({
    name: stage.nome,
    ativos: Math.max(stage.leads - stage.parados, 0),
    parados: stage.parados,
    total: stage.leads,
  }))

  return (
    <Panel title="Leads por etapa" description={funnel ? `Funil ${funnel.nome}: leads abertos agora, destacando os parados há mais de 7 dias.` : 'Nenhum funil encontrado.'}>
      <div className="h-72 w-full" role="img" aria-label="Gráfico de barras com os leads abertos em cada etapa do funil">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} />
            <YAxis type="category" dataKey="name" width={118} tickLine={false} axisLine={false} tick={AXIS_TICK} />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={({ active, payload }) => {
                const item = payload?.[0]?.payload as (typeof data)[number] | undefined
                return (
                  <ChartTooltip
                    active={active}
                    label={item?.name}
                    rows={item ? [
                      { name: 'Em andamento', value: formatNumber(item.ativos), color: 'var(--chart-1)' },
                      { name: 'Parados', value: formatNumber(item.parados), color: 'var(--chart-2)' },
                    ] : []}
                  />
                )
              }}
            />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="ativos" name="Em andamento" stackId="stage" fill="var(--chart-1)" maxBarSize={22} />
            <Bar dataKey="parados" name="Parados +7 dias" stackId="stage" fill="var(--chart-2)" radius={[0, 6, 6, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}

export function LossReasonChart({ reasons }: { reasons: VirtusLossReason[] }) {
  const data = [...reasons]
    .filter((reason) => reason.quantidade > 0)
    .sort((a, b) => b.quantidade - a.quantidade)
    .slice(0, 6)
    .map((reason) => ({ name: reason.nome, value: reason.quantidade }))

  return (
    <Panel title="Por que os leads são perdidos" description="Os motivos de perda mais citados no CRM.">
      {data.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Nenhum lead perdido com motivo informado.</p>
      ) : (
        <div className="h-72 w-full" role="img" aria-label="Gráfico de barras com os principais motivos de perda">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TICK} />
              <YAxis
                type="category"
                dataKey="name"
                width={150}
                tickLine={false}
                axisLine={false}
                tick={AXIS_TICK}
                tickFormatter={(name: string) => (name.length > 22 ? `${name.slice(0, 21)}…` : name)}
              />
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                content={({ active, payload }) => {
                  const item = payload?.[0]?.payload as (typeof data)[number] | undefined
                  return <ChartTooltip active={active} label={item?.name} rows={item ? [{ name: 'Leads perdidos', value: formatNumber(item.value), color: 'var(--status-bad)' }] : []} />
                }}
              />
              <Bar dataKey="value" name="Leads perdidos" fill="var(--status-bad)" fillOpacity={0.85} radius={[0, 6, 6, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  )
}
