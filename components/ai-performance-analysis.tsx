'use client'

import { Brain, CircleAlert, CircleCheck, LoaderCircle, RefreshCw } from 'lucide-react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'

interface PerformanceData {
  totalContents: number
  production: number
  ready: number
  overdueContents: number
  overdueTasks: number
  pendingTasks: number
  completedTasks: number
  funnelSummary?: string
}

async function fetchAnalysis([, payload]: readonly [string, string]) {
  const response = await fetch('/api/performance-analysis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error ?? 'Não foi possível gerar a análise agora.')
  return result.analysis as string
}

function parseSections(analysis: string) {
  const parts = analysis.split(/\n(?=\W*(?:Positivos|Atenção)\b)/i).filter((part) => part.trim())
  return parts.map((part) => {
    const [heading, ...rest] = part.trim().split('\n')
    const title = heading.replace(/[*#:]/g, '').trim()
    const positive = title.toLowerCase().startsWith('positivos')
    const items = rest.map((item) => item.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean)
    return { title, positive, items }
  })
}

export function AiPerformanceAnalysis({ data, showFunnel = true }: { data: PerformanceData; showFunnel?: boolean }) {
  const { data: analysis, error, isValidating, mutate } = useSWR(
    ['performance-analysis', JSON.stringify(data)] as const,
    fetchAnalysis,
    { revalidateOnFocus: false, revalidateOnReconnect: false, keepPreviousData: true, shouldRetryOnError: false },
  )

  const sections = analysis ? parseSections(analysis) : []
  const loading = isValidating

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-orange-soft text-orange-ink">
            <Brain size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-ink">Análise IA</p>
            <h2 className="mt-1 text-xl font-bold text-foreground">Como está o seu desempenho?</h2>
            <p className="mt-1 text-sm text-muted-foreground">{showFunnel ? 'Uma leitura dos seus conteúdos, tarefas e funil.' : 'Uma leitura dos seus conteúdos e tarefas.'}</p>
          </div>
        </div>
        <Button
          type="button"
          onClick={() => mutate()}
          disabled={loading}
          className="gap-2 bg-orange hover:bg-orange"
        >
          <RefreshCw size={16} aria-hidden="true" className={loading ? 'animate-spin' : undefined} />
          {loading ? 'Analisando...' : 'Atualizar análise'}
        </Button>
      </div>

      {loading && !analysis && (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />A IA está analisando seu desempenho.
        </div>
      )}
      {error && !analysis && (
        <p role="alert" className="mt-6 text-sm text-destructive">
          {error instanceof Error ? error.message : 'Não foi possível gerar a análise agora.'}
        </p>
      )}

      {sections.length > 0 && (
        <div className={`mt-6 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
          {sections.map((section, index) => (
            <div
              key={`${section.title}-${index}`}
              className={`flex min-w-0 flex-col rounded-lg border p-4 ${
                section.positive
                  ? 'border-petrol-line bg-petrol-soft text-petrol'
                  : 'border-red-200 bg-red-50 text-red-950'
              }`}
            >
              <h3
                className={`flex items-center gap-2 font-semibold ${section.positive ? 'text-petrol' : 'text-red-700'}`}
              >
                {section.positive ? (
                  <CircleCheck size={18} aria-hidden="true" />
                ) : (
                  <CircleAlert size={18} aria-hidden="true" />
                )}
                {section.title}
              </h3>
              <ul className="mt-3 space-y-2 text-sm leading-6">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true">•</span>
                    <span className="min-w-0 text-pretty">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
