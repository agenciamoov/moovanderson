import { AlertTriangle, CheckCircle2, Lightbulb, type LucideIcon } from 'lucide-react'

export type Insight = { title: string; detail: string }
export type InsightTone = 'bad' | 'warn' | 'good'

const TONES: Record<InsightTone, { background: string; icon: LucideIcon }> = {
  bad: { background: 'var(--status-bad)', icon: AlertTriangle },
  warn: { background: 'color-mix(in oklab, var(--orange) 72%, var(--orange-ink))', icon: Lightbulb },
  good: { background: 'var(--status-good)', icon: CheckCircle2 },
}

export function InsightList({
  title,
  description,
  tone,
  items,
  emptyText,
}: {
  title: string
  description: string
  tone: InsightTone
  items: Insight[]
  emptyText: string
}) {
  const { background, icon: Icon } = TONES[tone]
  return (
    <section
      className="fx-panel flex h-full flex-col rounded-xl p-5 text-card"
      style={{ backgroundColor: background }}
      aria-labelledby={`${tone}-title`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card/20" aria-hidden>
            <Icon size={18} />
          </span>
          <div>
            <h2 id={`${tone}-title`} className="text-base font-semibold">{title}</h2>
            <p className="mt-1 text-pretty text-sm leading-relaxed text-card/85">{description}</p>
          </div>
        </div>
        <span className="rounded-full bg-card/20 px-2.5 py-0.5 text-xs font-semibold tabular-nums">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <p className="mt-5 text-sm text-card/85">{emptyText}</p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-card/25 border-t border-card/25">
          {items.map((item) => (
            <li key={item.title} className="py-3.5">
              <p className="text-sm font-semibold">{item.title}</p>
              <p className="mt-0.5 text-pretty text-sm leading-relaxed text-card/85">{item.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
