import type { ReactNode } from 'react'

export function Panel({
  title,
  description,
  action,
  children,
  className = '',
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`fx-panel flex h-full flex-col gap-5 rounded-xl border border-border bg-card p-5 ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

export function ChartTooltip({
  active,
  label,
  rows,
}: {
  active?: boolean
  label?: string | number
  rows: { name: string; value: string; color: string }[]
}) {
  if (!active || rows.length === 0) return null
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-sm">
      {label !== undefined && <p className="mb-1.5 font-semibold text-foreground">{label}</p>}
      <ul className="flex flex-col gap-1">
        {rows.map((row) => (
          <li key={row.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: row.color }} aria-hidden />
              {row.name}
            </span>
            <span className="font-semibold tabular-nums text-foreground">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
