'use client'

import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatNumber } from '@/lib/format'
import type { Severity } from '@/lib/funnel-diagnosis'
import type { FunnelAnalysis } from '@/lib/funnel-types'

export const severityStyles: Record<Severity, { badge: string; label: string; dot: string }> = {
  critico: { badge: 'status-bad', label: 'Crítico', dot: 'bg-(--status-bad)' },
  atencao: { badge: 'status-warn', label: 'Atenção', dot: 'bg-(--status-warn)' },
  ok: { badge: 'status-good', label: 'Saudável', dot: 'bg-(--status-good)' },
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const style = severityStyles[severity]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden />
      {style.label}
    </span>
  )
}

export function FilterChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold text-foreground">{value}</span>
    </span>
  )
}

export function FilterSelect({
  label,
  value,
  onChange,
  allLabel,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  allLabel: string
  options: { name: string; count: number }[]
}) {
  const active = value !== ''
  return (
    <label
      className={`relative inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card pl-3 pr-2 text-xs transition-colors focus-within:ring-2 focus-within:ring-ring/40 ${
        active ? 'border-primary' : 'border-border'
      }`}
    >
      <span className="text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="max-w-[180px] cursor-pointer truncate bg-transparent py-1 pr-1 text-xs font-semibold text-foreground outline-none"
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.name} value={option.name}>
            {option.name} ({option.count})
          </option>
        ))}
      </select>
    </label>
  )
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  fill = false,
}: {
  options: { key: T; label: string }[]
  value: T
  onChange: (key: T) => void
  label: string
  fill?: boolean
}) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-lg bg-muted p-1 ${fill ? 'w-full' : 'w-fit'}`}>
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={value === option.key}
          onClick={() => onChange(option.key)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${fill ? 'flex-1' : ''} ${
            value === option.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  fetchedAt,
  loading,
  onRefresh,
  actions,
  filters,
}: {
  eyebrow?: string
  title: string
  description: string
  fetchedAt?: string
  loading: boolean
  onRefresh: () => void
  actions?: React.ReactNode
  filters?: React.ReactNode
}) {
  return (
    <header className="border-b border-border bg-card px-4 py-5 sm:px-6">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
          <div className="min-w-0 flex-1 basis-80">
            {eyebrow && <p className="text-xs font-medium text-primary">{eyebrow}</p>}
            <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            <p className="mt-1 text-pretty text-sm text-muted-foreground">{description}</p>
            {fetchedAt && (
              <p className="mt-0.5 text-xs text-muted-foreground">Atualizado em {new Date(fetchedAt).toLocaleString('pt-BR')}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Atualizar
            </Button>
          </div>
        </div>
        {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
      </div>
    </header>
  )
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="space-y-4 p-4 sm:p-8" role="status" aria-live="polite">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-muted" />
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="p-4 sm:p-8">
      <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-5">
        <div className="flex items-start gap-3 text-sm text-destructive">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Não foi possível carregar os dados do Virtus</p>
            <p className="mt-0.5">{message}</p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={onRetry}>Tentar novamente</Button>
      </div>
    </div>
  )
}

export function HistoryNotice({ history }: { history: FunnelAnalysis['history'] }) {
  if (!history.truncated) return null
  return (
    <p className="status-warn rounded-md px-3 py-2 text-xs">
      O histórico de movimentações foi limitado a {formatNumber(history.eventsAnalyzed)} eventos. Taxas de conversão e tempo parado podem estar incompletos.
    </p>
  )
}

export function Section({
  title,
  description,
  children,
  aside,
}: {
  title: string
  description?: string
  children: React.ReactNode
  aside?: React.ReactNode
}) {
  return (
    <section className="fx-panel flex h-full flex-col rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          {description && <p className="mt-1 text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        {aside}
      </div>
      <div className="flex flex-1 flex-col p-5">{children}</div>
    </section>
  )
}
