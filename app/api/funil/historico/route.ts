import { NextResponse } from 'next/server'
import { loadAllDeals } from '@/lib/virtus-deals'
import { brazilDay } from '@/lib/virtus-server'

export const dynamic = 'force-dynamic'

const MONTHS_BACK = 6

export type MonthlyFunnelPoint = {
  month: string
  criados: number
  ganhos: number
  perdidos: number
  abertos: number
  valorGanho: number
}

export type MonthlyFunnelResponse = {
  meses: MonthlyFunnelPoint[]
  atualizadoEm: string
  erro?: string
}

function monthKeys(currentMonth: string): string[] {
  const [year, month] = currentMonth.split('-').map(Number)
  return Array.from({ length: MONTHS_BACK }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (MONTHS_BACK - 1 - index), 1))
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
  })
}

const CACHE_TTL_MS = 5 * 60 * 1000
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const cache = new Map<string, { at: number; body: MonthlyFunnelResponse }>()

export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get('ate') ?? ''
  const lastMonth = MONTH_PATTERN.test(requested) ? requested : brazilDay(new Date().toISOString()).slice(0, 7)
  const cached = cache.get(lastMonth)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return NextResponse.json(cached.body)
  try {
    const keys = monthKeys(lastMonth)
    const deals = await loadAllDeals(`${keys[0]}-01`)

    const points = new Map<string, MonthlyFunnelPoint>(
      keys.map((month) => [month, { month, criados: 0, ganhos: 0, perdidos: 0, abertos: 0, valorGanho: 0 }]),
    )

    for (const deal of deals) {
      const point = points.get(deal.createdDay.slice(0, 7))
      if (!point) continue
      point.criados += 1
      if (deal.status === 'won') {
        point.ganhos += 1
        point.valorGanho += deal.value
      } else if (deal.status === 'lost' || deal.status === 'unqualified') {
        point.perdidos += 1
      } else if (deal.status === 'open') {
        point.abertos += 1
      }
    }

    const body: MonthlyFunnelResponse = { meses: keys.map((key) => points.get(key)!), atualizadoEm: new Date().toISOString() }
    cache.set(lastMonth, { at: Date.now(), body })
    return NextResponse.json(body)
  } catch (error) {
    if (cached) return NextResponse.json(cached.body)
    const message = error instanceof Error ? error.message : 'Não foi possível consultar a API da Virtus.'
    return NextResponse.json({ erro: message }, { status: 502 })
  }
}
