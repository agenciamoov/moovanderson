'use client'

import { CalendarCheck, Hourglass, Inbox, TrendingDown, type LucideIcon } from 'lucide-react'
import { formatNumber, formatPercent } from '@/lib/format'
import type { VirtusDestination } from '@/lib/virtus-funnels'

type Tone = 'neutral' | 'good' | 'bad' | 'primary'

const toneStyles: Record<Tone, string> = {
  neutral: 'bg-muted text-foreground',
  primary: 'bg-primary/10 text-primary',
  good: 'status-good',
  bad: 'status-bad',
}

function KpiCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
  delay,
}: {
  icon: LucideIcon
  label: string
  value: string
  detail: string
  tone: Tone
  delay: number
}) {
  return (
    <div className="fx-panel fx-rise flex flex-col gap-4 rounded-xl border border-border bg-card p-5" style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg border border-transparent ${toneStyles[tone]}`}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <div>
        <p className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  )
}

export function FunnelKpis({ destination }: { destination: VirtusDestination }) {
  const { criados, abertos, visitasAgendadas, perdidos, desqualificados } = destination
  const perdas = perdidos + desqualificados
  const share = (part: number) => (criados > 0 ? part / criados : null)

  return (
    <section aria-label="Resumo do funil" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard icon={Inbox} tone="neutral" delay={0} label="Leads recebidos" value={formatNumber(criados)} detail="Criados na seleção atual" />
      <KpiCard
        icon={Hourglass}
        tone="primary"
        delay={60}
        label="Em atendimento"
        value={formatNumber(abertos)}
        detail={`${formatPercent(share(abertos))} dos leads seguem abertos`}
      />
      <KpiCard
        icon={CalendarCheck}
        tone="good"
        delay={120}
        label="Visitas agendadas"
        value={formatNumber(visitasAgendadas)}
        detail={`${formatPercent(share(visitasAgendadas), 1)} dos leads estão nesta etapa`}
      />
      <KpiCard
        icon={TrendingDown}
        tone="bad"
        delay={180}
        label="Leads perdidos"
        value={formatNumber(perdas)}
        detail={`${formatPercent(share(perdas))} dos leads · ${formatNumber(perdidos)} perdidos, ${formatNumber(desqualificados)} desqualificados`}
      />
    </section>
  )
}
