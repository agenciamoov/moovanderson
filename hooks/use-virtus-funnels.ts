'use client'

import useSWR from 'swr'
import type { FunnelFilterState, VirtusFunnelsResponse } from '@/lib/virtus-funnels'

async function fetchVirtusFunnels(url: string): Promise<VirtusFunnelsResponse> {
  const response = await fetch(url, { cache: 'no-store' })
  const payload = await response.json() as VirtusFunnelsResponse
  if (!response.ok || payload.erro) {
    throw new Error(payload.erro || `Não foi possível carregar os funis da Virtus (${response.status}).`)
  }
  return payload
}

function buildUrl(filters?: FunnelFilterState) {
  const params = new URLSearchParams()
  if (filters?.campanha) params.set('campanha', filters.campanha)
  if (filters?.de) params.set('de', filters.de)
  if (filters?.ate) params.set('ate', filters.ate)
  const query = params.toString()
  return query ? `/api/funil?${query}` : '/api/funil'
}

export function useVirtusFunnels(filters?: FunnelFilterState, enabled = true) {
  const result = useSWR<VirtusFunnelsResponse>(enabled ? buildUrl(filters) : null, fetchVirtusFunnels, {
    revalidateOnFocus: true,
    refreshInterval: 60_000,
    dedupingInterval: 10_000,
    keepPreviousData: true,
  })

  return {
    ...result,
    refresh: () => result.mutate(),
  }
}
