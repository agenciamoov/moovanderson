import type { CampaignRecord } from '@/lib/content-sync'
import type { MonthlyFunnelPoint } from '@/app/api/funil/historico/route'

export const parseMoney = (value: string) => Number(value.replaceAll('.', '').replace(',', '.')) || 0

export type MonthMetrics = {
  key: string
  label: string
  longLabel: string
  leads: number
  sales: number
  lost: number
  conversion: number | null
  spend: number
  costPerLead: number | null
}

export type Delta = { value: number | null; isNew: boolean }

export function monthLabels(key: string) {
  const [year, month] = key.split('-').map(Number)
  const date = new Date(year, month - 1, 1)
  const short = date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
  const long = date.toLocaleDateString('pt-BR', { month: 'long' })
  return {
    label: short.charAt(0).toUpperCase() + short.slice(1),
    longLabel: long.charAt(0).toUpperCase() + long.slice(1),
  }
}

export function buildMonthMetrics(
  points: MonthlyFunnelPoint[],
  campaignsByMonth: Record<number, CampaignRecord[]> | undefined,
): MonthMetrics[] {
  return points.map((point) => {
    const monthIndex = Number(point.month.split('-')[1]) - 1
    const spend = (campaignsByMonth?.[monthIndex] ?? []).reduce((sum, campaign) => sum + parseMoney(campaign.value), 0)
    return {
      key: point.month,
      ...monthLabels(point.month),
      leads: point.criados,
      sales: point.ganhos,
      lost: point.perdidos,
      conversion: point.criados > 0 ? point.ganhos / point.criados : null,
      spend,
      costPerLead: point.criados > 0 && spend > 0 ? spend / point.criados : null,
    }
  })
}

export function computeDelta(current: number | null, previous: number | null): Delta {
  if (current === null || previous === null) return { value: null, isNew: false }
  if (previous === 0) return { value: null, isNew: current > 0 }
  return { value: (current - previous) / previous, isNew: false }
}
