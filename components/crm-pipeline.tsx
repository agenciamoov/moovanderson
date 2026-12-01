'use client'

import { ExternalLink, RefreshCw } from 'lucide-react'
import { StageBoard } from '@/components/funnel/stage-board'
import { Button } from '@/components/ui/button'
import { useVirtusFunnels } from '@/hooks/use-virtus-funnels'

const VIRTUS_PIPELINES_URL = 'https://moov.crmvirtus.com/home/guilherme-peres-corretor-de-imoveis/pipelines'

export function CrmPipeline() {
  const { data, error, isLoading, isValidating, refresh } = useVirtusFunnels()
  const errorMessage = error instanceof Error ? error.message : data?.erro

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card" aria-labelledby="crm-pipeline-title">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Análise comercial</p>
          <h2 id="crm-pipeline-title" className="mt-2 text-xl font-semibold text-foreground">Todos os pipelines do Virtus</h2>
          <p className="mt-1 text-sm text-muted-foreground">Leads abertos em cada etapa, consultados diretamente no CRM.</p>
          {data?.atualizadoEm && <p className="mt-1 text-xs text-muted-foreground">Atualizado em {new Date(data.atualizadoEm).toLocaleString('pt-BR')}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={VIRTUS_PIPELINES_URL} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted">
            <ExternalLink size={15} aria-hidden="true" /> Abrir Virtus
          </a>
          <Button type="button" variant="outline" onClick={() => void refresh()} disabled={isLoading || isValidating}>
            <RefreshCw size={16} className={isValidating ? 'animate-spin' : ''} aria-hidden="true" /> Atualizar
          </Button>
        </div>
      </header>
      <div className="p-5">
        {isLoading && <p role="status" className="py-8 text-center text-sm text-muted-foreground">Consultando os funis da Virtus…</p>}
        {errorMessage && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{errorMessage}</p>}
        {!isLoading && !errorMessage && data && <StageBoard data={data} />}
      </div>
    </section>
  )
}
