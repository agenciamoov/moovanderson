'use client'

import { useState } from 'react'
import { formatDays, formatNumber, formatPercent } from '@/lib/format'
import type { VirtusFunnel, VirtusFunnelsResponse } from '@/lib/virtus-funnels'

const ROW_HEIGHT = 60
const NARROWEST_WIDTH = 34

function segmentColor(index: number, total: number, isEmpty: boolean) {
  if (isEmpty) return 'color-mix(in oklab, var(--primary) 10%, white)'
  const steps = Math.max(total - 1, 1)
  const strength = 100 - (index / steps) * 26
  return `color-mix(in oklab, var(--primary) ${strength}%, white)`
}

function FunnelCard({ funnel, index }: { funnel: VirtusFunnel; index: number }) {
  const totalStages = funnel.etapas.length
  const totalStalled = funnel.etapas.reduce((sum, stage) => sum + stage.parados, 0)
  const bottleneckId = funnel.etapas.reduce<{ id: string | number | null; parados: number }>(
    (best, stage) => (stage.parados > best.parados ? { id: stage.id, parados: stage.parados } : best),
    { id: null, parados: 0 },
  ).id
  const taper = (position: number) => 100 - (position / Math.max(totalStages, 1)) * (100 - NARROWEST_WIDTH)

  return (
    <article
      className="fx-panel fx-rise rounded-xl border border-border bg-card p-5 sm:p-6"
      style={{ '--d': `${index * 80}ms` } as React.CSSProperties}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-foreground">{funnel.nome}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">Leads abertos em cada etapa</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {totalStalled > 0 && (
            <span className="status-warn rounded-full border px-2.5 py-1 text-xs font-semibold">
              {formatNumber(totalStalled)} {totalStalled === 1 ? 'parado' : 'parados'} há +7 dias
            </span>
          )}
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-foreground">
            Total <strong className="ml-1 tabular-nums">{formatNumber(funnel.total)}</strong>
          </span>
        </div>
      </header>

      {totalStages === 0 ? (
        <p className="pt-5 text-sm text-muted-foreground">Este funil não tem etapas cadastradas.</p>
      ) : (
        <ol className="mt-6 flex flex-col">
          {funnel.etapas.map((stage, stageIndex) => {
            const topInset = (100 - taper(stageIndex)) / 2
            const bottomInset = (100 - taper(stageIndex + 1)) / 2
            const isEmpty = stage.leads === 0
            const isBottleneck = stage.id === bottleneckId
            const share = funnel.total > 0 ? stage.leads / funnel.total : 0

            return (
              <li
                key={`${funnel.id}-${stage.id}`}
                className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[10rem_minmax(0,1fr)_8rem] sm:gap-x-6"
                style={{ height: ROW_HEIGHT }}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground" title={stage.nome}>{stage.nome}</p>
                  <p
                    className={`truncate text-[11px] ${stage.parados > 0 ? 'font-semibold text-(--status-warn)' : 'text-muted-foreground'}`}
                  >
                    {stage.parados > 0
                      ? `${isBottleneck ? 'Gargalo · ' : ''}${formatNumber(stage.parados)} ${stage.parados === 1 ? 'parado' : 'parados'} +7d`
                      : stage.leads > 0
                        ? `${formatDays(stage.diasMedios)} sem mover`
                        : 'Sem leads'}
                  </p>
                </div>

                <div className="relative mx-auto h-full w-full max-w-[760px]" aria-hidden>
                  <div
                    className="fx-seg absolute inset-x-0 inset-y-[1.5px] flex items-center justify-center"
                    style={{
                      '--d': `${stageIndex * 90}ms`,
                      background: segmentColor(stageIndex, totalStages, isEmpty),
                      clipPath: `polygon(${topInset}% 0, ${100 - topInset}% 0, ${100 - bottomInset}% 100%, ${bottomInset}% 100%)`,
                    } as React.CSSProperties}
                  >
                    <span
                      className={`text-xl font-semibold tabular-nums ${isEmpty ? 'text-muted-foreground' : 'text-primary-foreground'}`}
                    >
                      {formatNumber(stage.leads)}
                    </span>
                  </div>
                </div>

                <div className="hidden flex-col gap-1.5 sm:flex">
                  <p className="text-sm font-semibold tabular-nums text-foreground">
                    {formatPercent(funnel.total > 0 ? share : null)}
                    <span className="ml-1 text-[11px] font-normal text-muted-foreground">do total</span>
                  </p>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div
                      className="fx-grow h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(share * 100, 100)}%`, '--d': `${stageIndex * 90}ms` } as React.CSSProperties}
                    />
                  </div>
                </div>

                <span className="sr-only">
                  {`${stage.nome}: ${stage.leads} leads, ${stage.parados} parados há mais de 7 dias`}
                </span>
              </li>
            )
          })}
        </ol>
      )}

      <p className="mt-5 text-xs text-muted-foreground">
        O formato é ilustrativo; a quantidade real de leads abertos aparece em cada etapa e a barra ao lado mostra a participação no total.
      </p>
    </article>
  )
}

export function StageBoard({ data }: { data: VirtusFunnelsResponse }) {
  const [selectedId, setSelectedId] = useState('')

  if (data.funis.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-card p-5 text-sm leading-relaxed text-muted-foreground">
        A API da Virtus não retornou nenhum funil.
      </p>
    )
  }

  const isSales = (name: string) => name.trim().toLowerCase() === 'vendas'
  const orderedFunnels = [...data.funis].sort((a, b) => Number(isSales(b.nome)) - Number(isSales(a.nome)))
  const funnel = orderedFunnels.find((item) => String(item.id) === selectedId) ?? orderedFunnels[0]

  return (
    <div className="flex flex-col gap-4">
      {orderedFunnels.length > 1 && (
        <div role="group" aria-label="Selecionar funil" className="flex flex-wrap gap-2">
          {orderedFunnels.map((item) => {
            const active = item.id === funnel.id
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(String(item.id))}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted'
                }`}
              >
                {item.nome}
                <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${active ? 'bg-primary-foreground/20' : 'bg-muted'}`}>
                  {formatNumber(item.total)}
                </span>
              </button>
            )
          })}
        </div>
      )}
      <FunnelCard key={funnel.id} funnel={funnel} index={0} />
    </div>
  )
}
