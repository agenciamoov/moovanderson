'use client'

import { useMemo, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { ChevronLeft, ChevronRight, Download, ExternalLink } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatMoney } from '@/lib/format'
import type { FunnelAnalysis, LeadAlert } from '@/lib/funnel-types'
import { Section } from '@/components/funnel/shared'
import { AddTaskButton } from '@/components/funnel/add-task-button'
import { ChartTooltip } from '@/components/funnel/charts'

const PAGE_SIZE = 6

type FilterKey = 'todos' | 'novo' | 'semTarefa' | 'atrasada' | 'parado'

const FILTERS: { key: FilterKey; label: string; prefix: string; color: string }[] = [
  { key: 'novo', label: 'Sem 1º atendimento', prefix: 'Lead novo', color: '#b3261e' },
  { key: 'semTarefa', label: 'Sem tarefa', prefix: 'Sem próxima', color: '#f26b1d' },
  { key: 'atrasada', label: 'Tarefa atrasada', prefix: 'Tarefa atrasada', color: '#0e4b5a' },
  { key: 'parado', label: 'Parado 7+ dias', prefix: 'Parado', color: '#8a857c' },
]

const matches = (lead: LeadAlert, prefix: string) => lead.reasons.some((reason) => reason.startsWith(prefix))

function exportCsv(leads: LeadAlert[], accountUrl: string) {
  const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
  const rows = [
    ['Lead', 'Etapa', 'Dias na etapa', 'Valor', 'Motivos', 'Link Virtus'],
    ...leads.map((lead) => [lead.name, lead.stageName, lead.daysInStage, lead.price, lead.reasons.join(' | '), `${accountUrl}/leads/detail/${lead.id}`]),
  ]
  const blob = new Blob([`\ufeff${rows.map((row) => row.map(escape).join(';')).join('\n')}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'leads-em-risco.csv'
  link.click()
  URL.revokeObjectURL(url)
}

export function FunnelAttention({ data }: { data: FunnelAnalysis }) {
  const [filter, setFilterState] = useState<FilterKey>('todos')
  const [page, setPage] = useState(0)
  const { leads, summary } = data.attention

  const setFilter = (next: FilterKey) => {
    setFilterState(next)
    setPage(0)
  }

  const counts = FILTERS.map((item) => ({ ...item, value: leads.filter((lead) => matches(lead, item.prefix)).length }))
  const chartData = counts.filter((item) => item.value > 0).map((item) => ({ name: item.label, value: item.value, color: item.color, key: item.key }))

  const visible = useMemo(() => {
    const active = FILTERS.find((item) => item.key === filter)
    return active ? leads.filter((lead) => matches(lead, active.prefix)) : leads
  }, [leads, filter])

  const pages = useMemo(() => {
    const chunks: LeadAlert[][] = []
    for (let index = 0; index < visible.length; index += PAGE_SIZE) chunks.push(visible.slice(index, index + PAGE_SIZE))
    return chunks
  }, [visible])
  const currentPage = Math.min(page, Math.max(pages.length - 1, 0))
  const firstShown = visible.length ? currentPage * PAGE_SIZE + 1 : 0
  const lastShown = Math.min((currentPage + 1) * PAGE_SIZE, visible.length)

  return (
    <div id="leads-em-risco" className="h-full scroll-mt-4">
      <Section
        title="Leads em risco"
        description="Oportunidades abertas que estão esfriando. Abra o pipeline no Virtus para consultar o lead ou crie a tarefa direto no plano."
        aside={
          <Button type="button" variant="outline" size="sm" onClick={() => exportCsv(leads, data.accountUrl)} disabled={leads.length === 0}>
            <Download size={14} /> Exportar CSV
          </Button>
        }
      >
        {leads.length === 0 ? (
          <p className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Nenhum lead em risco agora. Bom trabalho.</p>
        ) : (
          <div className="flex flex-1 flex-col gap-5">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
              <div className="relative size-36 shrink-0" role="img" aria-label="Leads em risco por motivo">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={46}
                      outerRadius={68}
                      paddingAngle={2}
                      stroke="none"
                      onClick={(entry) => setFilter(entry.key as FilterKey)}
                    >
                      {chartData.map((item) => (
                        <Cell key={item.key} fill={item.color} className="cursor-pointer" />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-semibold tabular-nums text-foreground">{summary.total}</span>
                  <span className="text-xs text-muted-foreground">em risco</span>
                </div>
              </div>
              <ul className="flex min-w-48 flex-1 flex-col gap-3">
                {counts.map((item) => (
                  <li key={item.key} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span className="size-2 rounded-full" style={{ background: item.color }} aria-hidden />
                      {item.label}
                    </span>
                    <span className="font-semibold tabular-nums text-foreground">{item.value}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex min-w-0 flex-1 flex-col border-t border-border pt-5">
              <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por motivo">
                {[{ key: 'todos' as const, label: `Todos (${leads.length})` }, ...FILTERS].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={filter === item.key}
                    onClick={() => setFilter(item.key)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      filter === item.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="overflow-hidden">
                <div
                  className="flex transition-transform duration-300 ease-out motion-reduce:transition-none"
                  style={{ transform: `translateX(-${currentPage * 100}%)` }}
                >
                  {pages.map((pageLeads, pageIndex) => (
                    <ul
                      key={pageIndex}
                      aria-hidden={pageIndex !== currentPage}
                      inert={pageIndex !== currentPage}
                      className="flex w-full shrink-0 flex-col divide-y divide-border"
                    >
                      {pageLeads.map((lead) => (
                  <li key={lead.id} className="flex h-14 items-center gap-3 py-2">
                    <span className={`size-2 shrink-0 rounded-full ${lead.severity === 'alta' ? 'bg-rose-500' : 'bg-orange'}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{lead.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{lead.stageName} · {lead.reasons[0]}</p>
                    </div>
                    <span className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums text-muted-foreground">{Math.round(lead.daysInStage)}d</span>
                    <span className="hidden w-24 shrink-0 truncate text-right text-xs text-muted-foreground sm:block">{lead.price ? formatMoney(lead.price) : 'Sem valor'}</span>
                    <div className="flex shrink-0 gap-1.5">
                      <a
                        href={data.accountUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Abrir o pipeline Virtus para consultar ${lead.name}`}
                        title="Abrir pipeline Virtus"
                        className={buttonVariants({ variant: 'outline', size: 'icon' })}
                      >
                        <ExternalLink size={16} />
                      </a>
                      <AddTaskButton
                        iconOnly
                        label="Criar tarefa de retorno"
                        draft={{
                          sourceKey: `lead:${lead.id}`,
                          title: `Retomar contato com ${lead.name}`,
                          reason: `${lead.stageName}: ${lead.reasons.join(', ')}`,
                          owner: 'Guilherme',
                          priority: lead.severity === 'alta' ? 'critico' : 'atencao',
                          dueInDays: lead.severity === 'alta' ? 1 : 2,
                        }}
                      />
                    </div>
                  </li>
                      ))}
                    </ul>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                <p className="text-xs text-muted-foreground" aria-live="polite">
                  Mostrando <span className="font-semibold tabular-nums text-foreground">{firstShown}–{lastShown}</span> de{' '}
                  <span className="tabular-nums">{visible.length}</span> leads
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {pages.length ? currentPage + 1 : 0} / {pages.length}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Leads anteriores"
                    onClick={() => setPage(currentPage - 1)}
                    disabled={currentPage === 0}
                  >
                    <ChevronLeft size={16} />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Próximos leads"
                    onClick={() => setPage(currentPage + 1)}
                    disabled={currentPage >= pages.length - 1}
                  >
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Section>
    </div>
  )
}
