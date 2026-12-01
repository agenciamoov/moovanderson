export const BASE_URL = 'https://api.crmvirtus.com/v1'
export const DAY_MS = 86_400_000
export const MAX_PAGES = 50
const MAX_RETRIES = 2
const MAX_RETRY_WAIT_MS = 6_000

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export type JsonRecord = Record<string, unknown>

export function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonRecord : {}
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function asId(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) return value
  if (typeof value === 'number') return String(value)
  return null
}

export const brazilDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })

export function shiftDay(day: string, delta: number) {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

export function resolveRange(searchParams: URLSearchParams) {
  const rawFrom = searchParams.get('de') ?? ''
  const rawTo = searchParams.get('ate') ?? ''
  const isValidDay = (value: string) => DATE_PATTERN.test(value) && brazilDay(`${value}T12:00:00Z`) === value
  const de = isValidDay(rawFrom) ? rawFrom : ''
  const ate = isValidDay(rawTo) ? rawTo : ''

  const today = brazilDay(new Date().toISOString())
  const end = ate && ate < today ? ate : today
  const earliest = shiftDay(end, -365)
  let start = de || earliest
  if (start < earliest) start = earliest
  if (start > end) start = end

  return { de, ate, range: { start, end } }
}

export async function virtus(path: string, params?: URLSearchParams, revalidateSeconds?: number): Promise<JsonRecord> {
  const token = process.env.VIRTUS_API_TOKEN?.trim()
  if (!token) throw new Error('VIRTUS_API_TOKEN não configurado')

  const query = params && params.size > 0 ? `?${params.toString()}` : ''
  const request = () => fetch(`${BASE_URL}${path}${query}`, {
    headers: { Authorization: `Bearer ${token}` },
    ...(revalidateSeconds ? { next: { revalidate: revalidateSeconds } } : { cache: 'no-store' as const }),
  })

  let response = await request()
  for (let attempt = 0; attempt < MAX_RETRIES && response.status === 429; attempt += 1) {
    const retryAfter = Number(response.headers.get('retry-after'))
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, MAX_RETRY_WAIT_MS) : 1500 * (attempt + 1)
    await new Promise((resolve) => setTimeout(resolve, waitMs))
    response = await request()
  }

  if (!response.ok) {
    const body = await response.text()
    let detail = body.slice(0, 600)
    try {
      const payload = asRecord(JSON.parse(body))
      const apiError = asRecord(payload.error)
      detail = String(apiError.message ?? payload.message ?? detail)
    } catch {
      detail = body.slice(0, 600)
    }
    throw new Error(`${response.status}${detail ? ` ${detail}` : ''}`)
  }

  return asRecord(await response.json())
}

export async function listPages(path: string, extra: Record<string, string>, revalidateSeconds?: number): Promise<unknown[]> {
  const items: unknown[] = []
  for (let page = 1; page <= 10; page += 1) {
    const response = await virtus(path, new URLSearchParams({ ...extra, page: String(page), page_size: '100' }), revalidateSeconds)
    const data = asArray(response.data)
    items.push(...data)
    const total = asNumber(response.total) ?? items.length
    if (data.length === 0 || items.length >= total) break
  }
  return items
}
