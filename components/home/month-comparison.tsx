import { DeltaChip, type DeltaTone } from '@/components/home/delta-chip'
import { Panel } from '@/components/home/panel'
import { formatMoney, formatNumber, formatPercent } from '@/lib/format'
import { computeDelta, type MonthMetrics } from '@/lib/home-metrics'

type Row = {
  label: string
  pick: (month: MonthMetrics) => number | null
  format: (value: number | null) => string
  tone: DeltaTone
}

const money = (value: number | null) => (value === null ? '—' : formatMoney(value))

const ROWS: Row[] = [
  { label: 'Leads recebidos', pick: (month) => month.leads, format: (value) => (value === null ? '—' : formatNumber(value)), tone: 'up-good' },
  { label: 'Vendas', pick: (month) => month.sales, format: (value) => (value === null ? '—' : formatNumber(value)), tone: 'up-good' },
  { label: 'Taxa de conversão', pick: (month) => month.conversion, format: (value) => formatPercent(value, 1), tone: 'up-good' },
  { label: 'Leads perdidos', pick: (month) => month.lost, format: (value) => (value === null ? '—' : formatNumber(value)), tone: 'down-good' },
  { label: 'Investimento', pick: (month) => month.spend, format: money, tone: 'neutral' },
  { label: 'Custo por lead', pick: (month) => month.costPerLead, format: money, tone: 'down-good' },
]

export function MonthComparison({ current, previous }: { current: MonthMetrics; previous: MonthMetrics }) {
  return (
    <Panel title="Período selecionado vs. anterior" description={`${current.longLabel} comparado com ${previous.longLabel.toLowerCase()}.`}>
      <div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th scope="col" className="pb-2 text-left font-medium">Indicador</th>
              <th scope="col" className="pb-2 text-right font-medium">{previous.label}</th>
              <th scope="col" className="pb-2 text-right font-medium text-foreground">{current.label}</th>
              <th scope="col" className="pb-2 text-right font-medium">Variação</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const now = row.pick(current)
              const before = row.pick(previous)
              return (
                <tr key={row.label} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-3 pr-3 text-left font-normal text-muted-foreground">{row.label}</th>
                  <td className="py-3 text-right tabular-nums text-muted-foreground">{row.format(before)}</td>
                  <td className="py-3 text-right font-semibold tabular-nums text-foreground">{row.format(now)}</td>
                  <td className="py-3 text-right"><DeltaChip delta={computeDelta(now, before)} tone={row.tone} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
