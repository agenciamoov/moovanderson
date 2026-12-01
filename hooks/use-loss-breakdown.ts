'use client'

import useSWR from 'swr'
import type { VirtusLossBreakdown } from '@/lib/virtus-funnels'

async function fetchLossBreakdown(url: string): Promise<VirtusLossBreakdown> {
  const response = await fetch(url)
  const payload = await response.json() as VirtusLossBreakdown
  if (!response.ok || payload.erro) {
    throw new Error(payload.erro || `Não foi possível carregar os motivos de perda (${response.status}).`)
  }
  return payload
}

export function useLossBreakdown(period: { de: string; ate: string }, campaign = '') {
  const params = new URLSearchParams()
  if (period.de) params.set('de', period.de)
  if (period.ate) params.set('ate', period.ate)
  if (campaign) params.set('campanha', campaign)
  const query = params.toString()

  return useSWR<VirtusLossBreakdown>(query ? `/api/funil/motivos?${query}` : '/api/funil/motivos', fetchLossBreakdown, {
    revalidateOnFocus: false,
    refreshInterval: 300_000,
    dedupingInterval: 60_000,
    keepPreviousData: true,
  })
}
