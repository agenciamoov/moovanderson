'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { getCampaigns } from '@/lib/content-sync'
import type { FunnelAnalysis } from '@/lib/funnel-types'

const fetcher = async (url: string): Promise<FunnelAnalysis> => {
  const response = await fetch(url, { cache: 'no-store' })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || 'Não foi possível carregar a análise do funil.')
  return payload
}

export type FunnelFilters = {
  product?: string | null
  campaign?: string | null
  from?: string | null
  to?: string | null
}

function buildUrl(filters: FunnelFilters, refresh = false) {
  const params = new URLSearchParams()
  if (filters.product) params.set('product', filters.product)
  if (filters.campaign) params.set('campaign', filters.campaign)
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (refresh) params.set('refresh', '1')
  const query = params.toString()
  return `/api/crm/funnel${query ? `?${query}` : ''}`
}

export function useFunnel(filters: FunnelFilters = {}) {
  const { data, error, isLoading, isValidating, mutate } = useSWR(buildUrl(filters), fetcher, {
    revalidateOnFocus: true,
    dedupingInterval: 5_000,
    keepPreviousData: true,
    refreshInterval: 30_000,
  })
  return {
    data,
    error: error as Error | undefined,
    isLoading,
    isValidating,
    refresh: () => mutate(fetcher(buildUrl(filters, true)), { revalidate: false }),
  }
}

const parseMoney = (value: string) => Number(value.replace(/\./g, '').replace(',', '.')) || 0

export function useCampaignInvestment() {
  const [investment, setInvestment] = useState(0)

  useEffect(() => {
    const refresh = () => {
      const campaigns = Object.values(getCampaigns('guilherme')).flat()
      setInvestment(campaigns.reduce((total, campaign) => total + parseMoney(campaign.value), 0))
    }
    refresh()
    window.addEventListener('campaign-data-updated', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('campaign-data-updated', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  return investment
}
