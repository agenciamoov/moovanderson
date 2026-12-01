'use client'

import { FilterX, Megaphone } from 'lucide-react'
import { DateRangeFilter } from '@/components/funnel/date-range-filter'
import { currentMonthPeriod } from '@/lib/period'
import type { FunnelFilterState, VirtusCampaign } from '@/lib/virtus-funnels'

type Props = {
  filters: FunnelFilterState
  campaigns: VirtusCampaign[]
  onChange: (filters: FunnelFilterState) => void
  onReset: () => void
}

export function FunnelFilters({ filters, campaigns, onChange, onReset }: Props) {
  const selectable = campaigns.filter((campaign) => campaign.chave !== null)
  const selectedKnown = selectable.some((campaign) => campaign.chave === filters.campanha)
  const defaultPeriod = currentMonthPeriod()
  const hasFilters = filters.campanha !== '' || filters.de !== defaultPeriod.from || filters.ate !== defaultPeriod.to

  return (
    <>
      <label
        className={`relative inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card pl-3 pr-2 text-xs transition-colors focus-within:ring-2 focus-within:ring-ring/40 ${
          filters.campanha ? 'border-primary' : 'border-border'
        }`}
      >
        <Megaphone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        <span className="text-muted-foreground">Campanha</span>
        <select
          value={filters.campanha}
          onChange={(event) => onChange({ ...filters, campanha: event.target.value })}
          className="max-w-[240px] cursor-pointer truncate bg-transparent py-1 pr-1 text-xs font-semibold text-foreground outline-none"
        >
          <option value="">Todas as campanhas</option>
          {filters.campanha && !selectedKnown && <option value={filters.campanha}>Campanha selecionada</option>}
          {selectable.map((campaign) => (
            <option key={campaign.chave} value={campaign.chave ?? ''}>
              {campaign.nome} ({campaign.atendimentos}){campaign.variacoes && campaign.variacoes > 1 ? ` · ${campaign.variacoes} campanhas` : ''}
            </option>
          ))}
        </select>
      </label>

      <DateRangeFilter
        from={filters.de}
        to={filters.ate}
        onChange={(range) => onChange({ ...filters, de: range.from, ate: range.to })}
      />

      {hasFilters && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <FilterX className="h-3.5 w-3.5" aria-hidden /> Limpar filtros
        </button>
      )}
    </>
  )
}
