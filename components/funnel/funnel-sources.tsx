'use client'

import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { formatNumber, formatPercent } from '@/lib/format'
import type { FunnelAnalysis, GroupStat } from '@/lib/funnel-types'
import { Section, SegmentedControl } from '@/components/funnel/shared'
import { AddTaskButton } from '@/components/funnel/add-task-button'

type TabKey = 'channels' | 'campaigns' | 'creatives' | 'products'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'channels', label: 'Canal' },
  { key: 'campaigns', label: 'Campanha' },
  { key: 'creatives', label: 'Criativo' },
  { key: 'products', label: 'Produto' },
]

const GRID = 'grid grid-cols-[minmax(0,1.5fr)_4rem_minmax(0,1.6fr)_4rem_4rem_6.5rem] items-center gap-4'
const COLUMN_LABEL = 'text-xs font-medium text-muted-foreground'

export function FunnelSources({ data }: { data: FunnelAnalysis }) {
  const [tab, setTab] = useState<TabKey>('channels')
  const rows: GroupStat[] = data.sources[tab].slice(0, 8)
  const tracked = data.sources.trackedCampaignLeads
  const withoutSales = rows.filter((row) => row.leads >= 5 && row.won === 0)

  return (
    <Section
      title="Qualidade dos leads por origem"
      description="A barra mostra a % de leads qualificados. Origens com volume e nenhuma venda ficam sinalizadas."
      aside={<SegmentedControl options={TABS} value={tab} onChange={setTab} label="Agrupar por" />}
    >
      {(tab === 'campaigns' || tab === 'creatives') && (
        <p className="status-warn mb-4 flex items-start gap-2 rounded-lg px-3 py-2 text-xs leading-relaxed">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
          Só {formatNumber(tracked)} de {formatNumber(data.totals.leads)} leads chegam com utm_campaign preenchido. Os demais não podem ser atribuídos a uma campanha.
        </p>
      )}

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sem dados nesta visão.</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[44rem]">
            <div className={`${GRID} border-b border-border pb-2`}>
              <span className={COLUMN_LABEL}>Origem</span>
              <span className={`${COLUMN_LABEL} text-right`}>Leads</span>
              <span className={COLUMN_LABEL}>Qualificados</span>
              <span className={`${COLUMN_LABEL} text-right`}>Visitas</span>
              <span className={`${COLUMN_LABEL} text-right`}>Vendas</span>
              <span className="sr-only">Ação</span>
            </div>
            <ul className="divide-y divide-border">
              {rows.map((row, index) => {
                const rate = row.leads ? row.qualified / row.leads : 0
                const noSales = row.leads >= 5 && row.won === 0
                return (
                  <li key={row.name} className={`${GRID} min-h-14 py-2`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground" title={row.name}>{row.name}</p>
                      {noSales && <p className="truncate text-xs text-(--status-bad)">Gera leads, mas não vendas</p>}
                    </div>
                    <span className="text-right text-sm font-semibold tabular-nums text-foreground">{formatNumber(row.leads)}</span>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="fx-grow h-full rounded-full bg-primary"
                          style={{ width: `${Math.max(rate * 100, 3)}%`, '--d': `${index * 50}ms` } as React.CSSProperties}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-foreground">{formatPercent(rate, 0)}</span>
                    </div>
                    <span className="text-right text-sm tabular-nums text-muted-foreground">{formatNumber(row.visits)}</span>
                    <span className={`text-right text-sm font-semibold tabular-nums ${row.won > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {formatNumber(row.won)}
                    </span>
                    <div className="flex justify-end">
                      {noSales && (
                        <AddTaskButton
                          label="Revisar"
                          draft={{
                            sourceKey: `source:${tab}:${row.name}`,
                            title: `Revisar ${tab === 'creatives' ? 'criativo' : tab === 'campaigns' ? 'campanha' : 'origem'} "${row.name}"`,
                            reason: `${row.leads} leads e nenhuma venda`,
                            owner: 'Marketing',
                            priority: 'atencao',
                            dueInDays: 3,
                          }}
                        />
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
            {withoutSales.length > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                {withoutSales.length} {withoutSales.length === 1 ? 'origem gera' : 'origens geram'} volume sem nenhuma venda.
              </p>
            )}
          </div>
        </div>
      )}
    </Section>
  )
}
