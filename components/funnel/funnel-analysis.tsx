'use client'

import { Filter, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { usePeriod } from '@/components/period-provider'
import { Button } from '@/components/ui/button'
import { CampaignReport } from '@/components/funnel/campaign-report'
import { FunnelFilters } from '@/components/funnel/funnel-filters'
import { FunnelKpis } from '@/components/funnel/funnel-kpis'
import { LossAnalysis } from '@/components/funnel/loss-analysis'
import { ErrorState, LoadingState, PageHeader } from '@/components/funnel/shared'
import { StageBoard } from '@/components/funnel/stage-board'
import { useVirtusFunnels } from '@/hooks/use-virtus-funnels'
import type { FunnelFilterState } from '@/lib/virtus-funnels'

export function FunnelAnalysisPage() {
  const { period, setPeriod, resetPeriod } = usePeriod()
  const [campanha, setCampanha] = useState('')
  const filters = useMemo<FunnelFilterState>(() => ({ campanha, de: period.from, ate: period.to }), [campanha, period])
  const setFilters = (next: FunnelFilterState | ((current: FunnelFilterState) => FunnelFilterState)) => {
    const resolved = typeof next === 'function' ? next(filters) : next
    setCampanha(resolved.campanha)
    setPeriod({ from: resolved.de, to: resolved.ate })
  }
  const { data, error, isLoading, isValidating, refresh } = useVirtusFunnels(filters)
  const errorMessage = error instanceof Error ? error.message : data?.erro
  const scopedCampaign = filters.campanha ? data?.campanhas.find((campaign) => campaign.chave === filters.campanha) : undefined
  const scopeLabel = scopedCampaign?.nome ?? 'a campanha filtrada'

  const header = (
    <PageHeader
      title="Análise de funil"
      description="Acompanhe os leads em cada etapa do CRM Virtus e descubra onde estamos perdendo mais."
      fetchedAt={data?.atualizadoEm}
      loading={isLoading || isValidating}
      onRefresh={() => void refresh()}
      filters={<FunnelFilters filters={filters} campaigns={data?.campanhas ?? []} onChange={setFilters} onReset={() => { setCampanha(''); resetPeriod() }} />}
    />
  )

  if (isLoading && !data) {
    return <div className="fx">{header}<LoadingState label="Consultando os funis e leads da Virtus…" /></div>
  }

  if (errorMessage || !data) {
    return <div className="fx">{header}<ErrorState message={errorMessage ?? 'Resposta vazia da API da Virtus.'} onRetry={() => void refresh()} /></div>
  }

  return (
    <div className="fx">
      {header}
      <main
        className={`mx-auto flex w-full max-w-[1400px] flex-col gap-8 p-4 transition-opacity sm:p-6 ${isValidating ? 'opacity-70' : ''}`}
        aria-busy={isValidating}
      >
        {data.avisos.length > 0 && (
          <ul className="status-warn rounded-lg border px-4 py-3 text-sm">
            {data.avisos.map((aviso) => <li key={aviso}>{aviso}</li>)}
          </ul>
        )}

        {filters.campanha && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm"
          >
            <p className="flex min-w-0 items-center gap-2 text-foreground">
              <Filter className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 text-pretty">
                Toda a análise abaixo mostra apenas <strong className="font-semibold">{scopeLabel}</strong>
                {scopedCampaign?.variacoes && scopedCampaign.variacoes > 1 ? ` (${scopedCampaign.variacoes} campanhas somadas)` : ''}.
              </span>
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setFilters((current) => ({ ...current, campanha: '' }))}>
              <X size={14} aria-hidden /> Limpar filtro
            </Button>
          </div>
        )}

        <FunnelKpis destination={data.destino} />

        <section aria-labelledby="stages-title" className="flex flex-col gap-4">
          <div>
            <h2 id="stages-title" className="text-xl font-semibold tracking-tight text-foreground">
              Funil por etapa
              {filters.campanha && <span className="text-primary"> · {scopeLabel}</span>}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filters.campanha
                ? `Leads abertos de ${scopeLabel} em cada etapa do CRM, do topo ao fechamento.`
                : 'Leads abertos agora em cada etapa do CRM, do topo ao fechamento.'}
            </p>
          </div>
          <StageBoard data={data} />
        </section>

        <LossAnalysis
          data={data}
          selectedCampaign={filters.campanha}
          period={{ de: filters.de, ate: filters.ate }}
          onSelectCampaign={(campanha) => setFilters((current) => ({ ...current, campanha }))}
        />

        <CampaignReport campaigns={data.campanhas} selectedCampaign={filters.campanha} />
      </main>
    </div>
  )
}
