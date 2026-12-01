import { NextResponse } from 'next/server'
import { campaignGroupKey, campaignGroupLabel, joinCampaignKeys, splitCampaignKeys } from '@/lib/campaign-groups'
import type { VirtusLossBreakdown, VirtusLossCampaignRow } from '@/lib/virtus-funnels'
import { MAX_PAGES, asArray, asId, asNumber, asRecord, brazilDay, listPages, resolveRange, virtus } from '@/lib/virtus-server'

const CACHE_SECONDS = 300
const NO_REASON = 'Motivo não informado'
const NO_CAMPAIGN = 'Sem campanha identificada'

type LostDeal = { id: string; createdDay: string; reason: string }
type CampaignLosses = { key: string; name: string; unqualified: number; deals: LostDeal[] }
type CampaignBucket = { keys: string[]; name: string; unqualified: number; deals: Map<string, LostDeal> }

function toLostDeal(raw: unknown): LostDeal | null {
  const deal = asRecord(raw)
  const id = asId(deal.id)
  const createdAt = typeof deal.created_at === 'string' ? deal.created_at : null
  if (!id || !createdAt) return null
  const reasonName = asRecord(deal.loss_reason).name
  return { id, createdDay: brazilDay(createdAt), reason: typeof reasonName === 'string' && reasonName ? reasonName : NO_REASON }
}

async function fetchLostDeals(filters: Record<string, string>, from: string): Promise<LostDeal[]> {
  const deals: LostDeal[] = []
  let cursor: string | null = null
  let pages = 0

  do {
    const params = new URLSearchParams({ limit: '100', order: 'newest', status: 'lost', ...filters })
    if (cursor) params.set('cursor', cursor)

    const response = await virtus('/deals', params, CACHE_SECONDS)
    const page = asArray(response.data).map(toLostDeal).filter((deal): deal is LostDeal => deal !== null)
    deals.push(...page)

    const next = response.next_cursor
    cursor = typeof next === 'string' && next.length > 0 ? next : null
    pages += 1

    const oldestOnPage = page.at(-1)?.createdDay
    if (oldestOnPage && oldestOnPage < from) break
  } while (cursor && pages < MAX_PAGES)

  return deals
}

function tally(deals: LostDeal[]) {
  const counts: Record<string, number> = {}
  for (const deal of deals) counts[deal.reason] = (counts[deal.reason] ?? 0) + 1
  return counts
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const { de, ate, range } = resolveRange(searchParams)
  const inRange = (deal: LostDeal) => deal.createdDay >= range.start && deal.createdDay <= range.end && (!ate || deal.createdDay <= ate) && (!de || deal.createdDay >= de)
  const selected = splitCampaignKeys(searchParams.get('campanha') ?? '')
  const scoped = selected.length > 0

  try {
    const [rawGroups, everyLostDeal] = await Promise.all([
      listPages('/ads/groups', { by: 'campaign', start_date: range.start, end_date: range.end }, CACHE_SECONDS),
      scoped ? Promise.resolve<LostDeal[]>([]) : fetchLostDeals({}, range.start).then((deals) => deals.filter(inRange)),
    ])

    const groups = scoped
      ? rawGroups.filter((rawGroup) => {
          const key = asId(asRecord(rawGroup).key)
          return key !== null && selected.includes(key)
        })
      : rawGroups
    const attributedDeals = new Map<string, LostDeal>()

    const perCampaign = await Promise.all(
      groups.map(async (rawGroup): Promise<CampaignLosses | null> => {
        const group = asRecord(rawGroup)
        const funnel = asRecord(group.funnel)
        const key = asId(group.key)
        const lostCount = asNumber(funnel.lost) ?? 0
        const unqualified = asNumber(funnel.unqualified) ?? 0
        const name = String(group.label ?? 'Sem nome')
        if (!key || (lostCount === 0 && unqualified === 0)) return null

        let deals: LostDeal[] = []
        if (lostCount > 0) {
          const ads = await listPages('/ads', { campaign: key, start_date: range.start, end_date: range.end }, CACHE_SECONDS)
          const adIds = ads.map((ad) => asId(asRecord(ad).id)).filter((id): id is string => id !== null)
          const perAd = await Promise.all(adIds.map((adId) => fetchLostDeals({ ad_id: adId }, range.start)))
          deals = perAd.flat().filter(inRange)
        }

        return { key, name, unqualified, deals }
      }),
    )

    const buckets = new Map<string, CampaignBucket>()
    for (const item of perCampaign) {
      if (!item) continue
      const groupKey = campaignGroupKey(item.name)
      const bucket: CampaignBucket = buckets.get(groupKey) ?? {
        keys: [],
        name: campaignGroupLabel(item.name),
        unqualified: 0,
        deals: new Map<string, LostDeal>(),
      }
      bucket.keys.push(item.key)
      bucket.unqualified += item.unqualified
      for (const deal of item.deals) {
        bucket.deals.set(deal.id, deal)
        attributedDeals.set(deal.id, deal)
      }
      buckets.set(groupKey, bucket)
    }

    const allLost = scoped ? [...attributedDeals.values()] : [...new Map(everyLostDeal.map((deal) => [deal.id, deal])).values()]

    const rows: VirtusLossCampaignRow[] = [...buckets.values()].map((bucket) => {
      const deals = [...bucket.deals.values()]
      return {
        chave: joinCampaignKeys(bucket.keys),
        nome: bucket.name,
        perdidos: deals.length,
        desqualificados: bucket.unqualified,
        porMotivo: tally(deals),
      }
    })
    const unattributed = allLost.filter((deal) => !attributedDeals.has(deal.id))
    if (unattributed.length > 0) {
      rows.push({ chave: null, nome: NO_CAMPAIGN, perdidos: unattributed.length, desqualificados: null, porMotivo: tally(unattributed) })
    }
    rows.sort((a, b) => b.perdidos - a.perdidos)

    const motivos = Object.entries(tally(allLost))
      .map(([nome, quantidade]) => ({ nome, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade)

    const totalDesqualificados = rows.reduce((sum, row) => sum + (row.desqualificados ?? 0), 0)

    const payload: VirtusLossBreakdown = {
      motivos,
      campanhas: rows,
      totalPerdidos: allLost.length,
      totalDesqualificados,
      periodo: { inicio: range.start, fim: range.end },
      atualizadoEm: new Date().toISOString(),
    }
    return NextResponse.json(payload)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Não foi possível consultar os motivos de perda na Virtus.'
    return NextResponse.json({ erro: message }, { status: 502 })
  }
}
