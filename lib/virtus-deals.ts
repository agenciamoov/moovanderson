import { MAX_PAGES, asArray, asId, asNumber, asRecord, brazilDay, virtus } from '@/lib/virtus-server'

export const TRACKED_STATUSES = ['open', 'won', 'lost', 'unqualified'] as const

export type Deal = {
  id: string
  status: string
  createdDay: string
  updatedAt: number | null
  value: number
  stageId: string | null
  lossReason: string | null
}

function toDeal(raw: unknown): Deal | null {
  const deal = asRecord(raw)
  const id = asId(deal.id)
  const createdAt = typeof deal.created_at === 'string' ? deal.created_at : null
  if (!id || !createdAt) return null
  const updatedAt = typeof deal.updated_at === 'string' ? Date.parse(deal.updated_at) : Number.NaN
  const lossReason = asRecord(deal.loss_reason).name
  return {
    id,
    status: typeof deal.status === 'string' ? deal.status : '',
    createdDay: brazilDay(createdAt),
    updatedAt: Number.isNaN(updatedAt) ? null : updatedAt,
    value: asNumber(deal.value) ?? 0,
    stageId: asId(asRecord(deal.stage).id),
    lossReason: typeof lossReason === 'string' ? lossReason : null,
  }
}

export async function fetchDeals(filters: Record<string, string>, from: string): Promise<Deal[]> {
  const deals: Deal[] = []
  let cursor: string | null = null
  let pages = 0

  do {
    const params = new URLSearchParams({ limit: '100', order: 'newest', ...filters })
    if (cursor) params.set('cursor', cursor)

    const response = await virtus('/deals', params)
    const page = asArray(response.data).map(toDeal).filter((deal): deal is Deal => deal !== null)
    deals.push(...page)

    const next = response.next_cursor
    cursor = typeof next === 'string' && next.length > 0 ? next : null
    pages += 1

    const oldestOnPage = page.at(-1)?.createdDay
    if (from && oldestOnPage && oldestOnPage < from) break
  } while (cursor && pages < MAX_PAGES)

  return deals
}

const DEALS_CACHE_MS = 45_000
const dealsCache = new Map<string, { at: number; promise: Promise<Deal[]> }>()

// Uma carga que começa em um dia mais antigo já contém tudo o que uma carga mais recente precisa,
// então o dashboard, o comparativo e o histórico compartilham a mesma consulta e não estouram o limite da API.
export async function loadAllDeals(from: string): Promise<Deal[]> {
  const now = Date.now()
  for (const [key, entry] of dealsCache) {
    if (now - entry.at >= DEALS_CACHE_MS) dealsCache.delete(key)
  }

  for (const [key, entry] of dealsCache) {
    const coversRequest = key === '' || (from !== '' && key <= from)
    if (coversRequest) return entry.promise
  }

  const promise = Promise.all(TRACKED_STATUSES.map((status) => fetchDeals({ status }, from))).then((perStatus) => perStatus.flat())
  dealsCache.set(from, { at: now, promise })
  promise.catch(() => {
    if (dealsCache.get(from)?.promise === promise) dealsCache.delete(from)
  })
  return promise
}
