import { NextResponse } from 'next/server'
import { groupCampaigns, splitCampaignKeys } from '@/lib/campaign-groups'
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

function toCampaign(raw: unknown): VirtusCampaign {
  const group = asRecord(raw)
  const funnel = asRecord(group.funnel)
  const investment = group.investment ? asRecord(group.investment) : null
  const count = (value: unknown) => asNumber(value) ?? 0
  return {
    chave: asId(group.key),
    nome: String(group.label ?? 'Sem nome'),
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
  const groups = await listPages('/ads/groups', { by: 'campaign', start_date: range.start, end_date: range.end })
  return groups.map(toCampaign)
}

async function loadDealsByCampaigns(campaigns: string[], range: { start: string; end: string }, from: string): Promise<Deal[]> {
  const perCampaign = await Promise.all(
    campaigns.map(async (campaign) => {
      const ads = await listPages('/ads', { campaign, start_date: range.start, end_date: range.end })
      const adIds = ads.map((ad) => asId(asRecord(ad).id)).filter((id): id is string => id !== null)
      return (await Promise.all(adIds.map((adId) => fetchDeals({ ad_id: adId }, from)))).flat()
    }),
  )
  return [...new Map(perCampaign.flat().map((deal) => [deal.id, deal])).values()]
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
    campanhas: groupCampaigns(campaigns),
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
      campanha ? loadDealsByCampaigns(splitCampaignKeys(campanha), range, de) : loadAllDeals(de),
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
