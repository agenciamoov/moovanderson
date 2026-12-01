'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { currentMonthPeriod, type Period } from '@/lib/period'

type PeriodContextValue = {
  period: Period
  setPeriod: (period: Period) => void
  resetPeriod: () => void
}

const PeriodContext = createContext<PeriodContextValue | null>(null)

// O período é compartilhado entre as páginas e sempre começa no mês em que o painel é aberto.
export function PeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<Period>(currentMonthPeriod)
  const value = useMemo<PeriodContextValue>(
    () => ({ period, setPeriod, resetPeriod: () => setPeriod(currentMonthPeriod()) }),
    [period],
  )
  return <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>
}

export function usePeriod() {
  const context = useContext(PeriodContext)
  if (!context) throw new Error('usePeriod precisa estar dentro de PeriodProvider')
  return context
}
