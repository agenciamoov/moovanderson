import { NextResponse } from 'next/server'
import { groupAds, splitCampaignKeys, type AdEntry } from '@/lib/campaign-groups'
import type {
  VirtusCampaign,
  VirtusDestination,
  VirtusFunnel,
  VirtusFunnelsResponse,
  VirtusLossReason,
} from '@/lib/virtus-funnels'
import { TRACKED_STATUSES, fetchDeals, loadAllDeals, type Deal } from '@/lib/virtus-deals'
import { DAY_MS, asArray, asId, asNumber, asRecord, listPages, resolveRange, virtus } from '@/lib/virtus-server'

const STALLED_DAYS = 7

export const dynamic = 'force-dynamic'

type Pipeline = {
  id: string
  name: string
  stages: { id: string; name: string }[]
}

function readPipelines(response: Record<string, unknown>): Pipeline[] {
  const values = asArray(response.data)
  return values.map((item, index) => {
    const pipeline = asRecord(item)
    const id = asId(pipeline.id)
    if (!id) throw new Error('Um funil retornado pela Virtus está sem identificador.')
    const stages = asArray(pipeline.stages).map((rawStage) => {
      const stage = asRecord(rawStage)
      const stageId = asId(stage.id)
      if (!stageId) throw new Error('Uma etapa retornada pela Virtus está sem identificador.')
      return { id: stageId, name: String(stage.name ?? 'Etapa sem nome') }
    })
    return { id, name: String(pipeline.name ?? `Funil ${index + 1}`), stages }
  })
}

function toCampaign(raw: unknown, key: string | null, name: string): VirtusCampaign {
  const item = asRecord(raw)
  const funnel = asRecord(item.funnel)
  const investment = item.investment ? asRecord(item.investment) : null
  const count = (value: unknown) => asNumber(value) ?? 0
  return {
    chave: key,
    nome: name,
    atendimentos: count(funnel.cycles),
    ganhos: count(funnel.won),
    perdidos: count(funnel.lost),
    desqualificados: count(funnel.unqualified),
    emAberto: count(funnel.open),
    valorVendido: count(funnel.sales_value),
    investimento: investment ? asNumber(investment.spend) : null,
    custoPorAtendimento: investment ? asNumber(investment.cost_per_cycle) : null,
    conversasIniciadas: investment ? asNumber(investment.conversations_started) : null,
  }
}

async function loadCampaigns(range: { start: string; end: string }): Promise<VirtusCampaign[]> {
  const [rawAds, rawGroups] = await Promise.all([
    listPages('/ads', { start_date: range.start, end_date: range.end }),
    listPages('/ads/groups', { by: 'campaign', start_date: range.start, end_date: range.end }),
  ])

  const entries: AdEntry[] = []
  const noCampaignAds: VirtusCampaign[] = []
  for (const raw of rawAds) {
    const item = asRecord(raw)
    const id = asId(item.id)
    if (!id) continue
    const ad = toCampaign(raw, id, String(item.name ?? 'Sem nome'))
    if (ad.atendimentos === 0 && !ad.investimento) continue
    const campaignName = item.campaign ? String(asRecord(item.campaign).name ?? '') || null : null
    if (!campaignName) noCampaignAds.push(ad)
    entries.push({ ad, campaignName })
  }

  // Leads sem campanha que não pertencem a nenhum anúncio listado continuam em "Sem campanha".
  const attributed = (pick: (campaign: VirtusCampaign) => number) => noCampaignAds.reduce((sum, ad) => sum + pick(ad), 0)
  const unattributed = rawGroups
    .map((raw) => toCampaign(raw, asId(asRecord(raw).key), String(asRecord(raw).label ?? 'Sem campanha')))
    .filter((campaign) => campaign.chave === null)
    .map((campaign) => ({
      ...campaign,
      atendimentos: campaign.atendimentos - attributed((ad) => ad.atendimentos),
      ganhos: campaign.ganhos - attributed((ad) => ad.ganhos),
      perdidos: campaign.perdidos - attributed((ad) => ad.perdidos),
      desqualificados: campaign.desqualificados - attributed((ad) => ad.desqualificados),
      emAberto: campaign.emAberto - attributed((ad) => ad.emAberto),
      valorVendido: campaign.valorVendido - attributed((ad) => ad.valorVendido),
    }))
    .filter((campaign) => campaign.atendimentos > 0)

  return groupAds(entries, unattributed)
}

async function loadDealsByAds(adIds: string[], from: string): Promise<Deal[]> {
  const perAd = await Promise.all(adIds.map((adId) => fetchDeals({ ad_id: adId }, from)))
  return [...new Map(perAd.flat().map((deal) => [deal.id, deal])).values()]
}

function buildResponse(
  pipelines: Pipeline[],
  deals: Deal[],
  campaigns: VirtusCampaign[],
  filters: VirtusFunnelsResponse['filtros'],
  warnings: string[],
): VirtusFunnelsResponse {
  const now = Date.now()
  const stalledAfter = STALLED_DAYS * DAY_MS
  const stageStats = new Map<string, { leads: number; stalled: number; ageSum: number; aged: number }>()
  const scheduledVisitStageIds = new Set(
    pipelines.flatMap((pipeline) =>
      pipeline.stages
        .filter((stage) => stage.name.trim().toLocaleLowerCase('pt-BR') === 'visita agendada')
        .map((stage) => stage.id),
    ),
  )
  const destination: VirtusDestination = { criados: 0, abertos: 0, visitasAgendadas: 0, ganhos: 0, perdidos: 0, desqualificados: 0, valorGanho: 0 }
  const reasons = new Map<string, number>()

  for (const deal of deals) {
    destination.criados += 1

    if (deal.status === 'open') {
      destination.abertos += 1
      if (deal.stageId && scheduledVisitStageIds.has(deal.stageId)) destination.visitasAgendadas += 1
      if (!deal.stageId) continue
      const stats = stageStats.get(deal.stageId) ?? { leads: 0, stalled: 0, ageSum: 0, aged: 0 }
      stats.leads += 1
      if (deal.updatedAt !== null) {
        const age = now - deal.updatedAt
        stats.ageSum += age
        stats.aged += 1
        if (age > stalledAfter) stats.stalled += 1
      }
      stageStats.set(deal.stageId, stats)
    } else if (deal.status === 'won') {
      destination.ganhos += 1
      destination.valorGanho += deal.value
    } else if (deal.status === 'lost') {
      destination.perdidos += 1
      const reason = deal.lossReason ?? 'Motivo não informado'
      reasons.set(reason, (reasons.get(reason) ?? 0) + 1)
    } else if (deal.status === 'unqualified') {
      destination.desqualificados += 1
    }
  }

  const funis: VirtusFunnel[] = pipelines.map((pipeline) => {
    const etapas = pipeline.stages.map((stage) => {
      const stats = stageStats.get(stage.id)
      return {
        id: stage.id,
        nome: stage.name,
        leads: stats?.leads ?? 0,
        parados: stats?.stalled ?? 0,
        diasMedios: stats && stats.aged > 0 ? stats.ageSum / stats.aged / DAY_MS : null,
      }
    })
    return { id: pipeline.id, nome: pipeline.name, etapas, total: etapas.reduce((sum, stage) => sum + stage.leads, 0) }
  })

  const motivosPerda: VirtusLossReason[] = [...reasons.entries()]
    .map(([nome, quantidade]) => ({ nome, quantidade }))
    .sort((a, b) => b.quantidade - a.quantidade)

  return {
    funis,
    destino: destination,
    motivosPerda,
    campanhas: campaigns,
    avisos: warnings,
    filtros: filters,
    atualizadoEm: new Date().toISOString(),
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const campanha = (searchParams.get('campanha') ?? '').trim()
  const { de, ate, range } = resolveRange(searchParams)

  const warnings: string[] = []

  try {
    const pipelines = readPipelines(await virtus('/pipelines'))

    const [allDeals, campaigns] = await Promise.all([
      campanha ? loadDealsByAds(splitCampaignKeys(campanha), de) : loadAllDeals(de),
      loadCampaigns(range).catch((error: unknown) => {
        warnings.push(`Não foi possível carregar as campanhas: ${error instanceof Error ? error.message : 'erro desconhecido'}`)
        return [] as VirtusCampaign[]
      }),
    ])

    const deals = allDeals.filter((deal) => (
      (TRACKED_STATUSES as readonly string[]).includes(deal.status)
      && (!de || deal.createdDay >= de)
      && (!ate || deal.createdDay <= ate)
    ))

    return NextResponse.json(buildResponse(pipelines, deals, campaigns, { campanha, de, ate }, warnings))
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Não foi possível consultar a API da Virtus.'
    return NextResponse.json({ erro: message }, { status: 502 })
  }
}
