import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { Delta } from '@/lib/home-metrics'

export type DeltaTone = 'up-good' | 'down-good' | 'neutral'

export function DeltaChip({ delta, tone = 'up-good' }: { delta: Delta; tone?: DeltaTone }) {
  if (delta.isNew) {
    return <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">Novo</span>
  }
  if (delta.value === null) {
    return <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"><Minus className="h-3 w-3" aria-hidden />—</span>
  }

  const percent = Math.round(delta.value * 100)
  const flat = percent === 0
  const rising = delta.value > 0
  const good = tone === 'neutral' ? null : tone === 'up-good' ? rising : !rising
  const color = flat || good === null
    ? 'bg-muted text-muted-foreground'
    : good
      ? 'bg-(--status-good)/12 text-(--status-good)'
      : 'bg-(--status-bad)/12 text-(--status-bad)'
  const Icon = flat ? Minus : rising ? ArrowUpRight : ArrowDownRight

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${color}`}>
      <Icon className="h-3 w-3" aria-hidden />
      {rising && !flat ? '+' : ''}{percent}%
    </span>
  )
}
