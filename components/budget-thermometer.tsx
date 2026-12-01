'use client'

import useSWR from 'swr'
import type { DashboardProfile } from '@/lib/content-sync'

type Budget = { monthlyAmount: string }

const fetcher = async (url: string): Promise<Budget> => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Não foi possível carregar o orçamento.')
  return response.json()
}

const parseMoney = (value: string) => Number(value.replaceAll('.', '').replace(',', '.')) || 0
const formatMoney = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value)

const gradient = 'linear-gradient(90deg, oklch(0.68 0.17 150), oklch(0.82 0.16 95) 55%, oklch(0.72 0.18 50))'

export function BudgetThermometer({ profile, spent }: { profile: DashboardProfile; spent: number }) {
  const { data } = useSWR<Budget>(`/api/budget?profile=${profile}`, fetcher)
  const budget = parseMoney(data?.monthlyAmount ?? '')

  if (!data) return null

  if (budget <= 0) {
    return (
      <section aria-label="Orçamento do mês" className="rounded-xl border border-dashed border-border bg-card px-5 py-4 text-sm text-muted-foreground">
        Defina o valor do orçamento mensal no botão Orçamento para acompanhar quanto ainda pode investir.
      </section>
    )
  }

  const available = budget - spent
  const overBudget = available < 0
  const percent = Math.min(100, Math.max(0, (spent / budget) * 100))

  return (
    <section aria-label="Orçamento do mês" className="flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-sm text-muted-foreground">Orçamento do mês</p>
        <p className="text-lg font-semibold text-foreground">{formatMoney(budget)}</p>
      </div>
      <div
        role="meter"
        aria-label="Orçamento utilizado"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={`${Math.round(percent)}% do orçamento utilizado`}
        className="h-4 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${percent}%`, backgroundImage: gradient, backgroundSize: percent > 0 ? `${(100 / percent) * 100}% 100%` : '100% 100%' }}
        />
      </div>
      <div className="flex items-center justify-between gap-4 text-sm">
        <p className="text-muted-foreground">Investido <span className="font-medium text-foreground">{formatMoney(spent)}</span></p>
        {overBudget ? (
          <p className="font-semibold text-destructive">Acima do orçamento {formatMoney(Math.abs(available))}</p>
        ) : (
          <p className="text-muted-foreground">Disponível <span className="font-semibold text-foreground">{formatMoney(available)}</span></p>
        )}
      </div>
    </section>
  )
}
