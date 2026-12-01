import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { getRequestDb } from '@/lib/tenant-server'
import type { FunnelAnalysis, GroupStat, StageStat } from '@/lib/funnel-types'

export const dynamic = 'force-dynamic'

const PROFILE = 'guilherme'
const ACCOUNT_URL = 'https://moov.crmvirtus.com/home/guilherme-peres-corretor-de-imoveis/pipelines'
const DAY_MS = 86_400_000

type LeadRow = {
  id: string
  name: string
  pipelineId: string | null
  pipelineName: string | null
  stageId: string | null
  stageName: string
  amount: number | string
  product: string | null
  campaign: string | null
  source: string | null
  status: string
  createdAt: Date | string | null
  updatedAt: Date | string
  stageChangedAt: Date | string | null
  closedAt: Date | string | null
}

type EventRow = {
  eventId: string
  leadId: string
  eventType: string
  occurredAt: Date | string
  fromStageId: string | null
  fromStageName: string | null
  toStageId: string | null
  toStageName: string | null
}

const timestamp = (value: Date | string | null | undefined) => value ? new Date(value).getTime() : null
const daysBetween = (from: number, to: number) => Math.max((to - from) / DAY_MS, 0)
const isTerminal = (status: string, stage: string) => status !== 'open' || /ganh|won|perdid|lost/i.test(stage)
const stageKey = (lead: Pick<LeadRow, 'pipelineId' | 'stageId' | 'stageName'>) => `${lead.pipelineId ?? 'sem-pipeline'}:${lead.stageId ?? lead.stageName}`
const safeName = (value: string | null, fallback: string) => value?.trim() || fallback

function optionsOf(leads: LeadRow[], valueOf: (lead: LeadRow) => string | null, fallback: string) {
  const counts = new Map<string, number>()
  leads.forEach((lead) => {
    const value = safeName(valueOf(lead), fallback)
    counts.set(value, (counts.get(value) ?? 0) + 1)
  })
  return Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)
}

function groupsOf(leads: LeadRow[], valueOf: (lead: LeadRow) => string | null): GroupStat[] {
  const groups = new Map<string, GroupStat>()
  leads.forEach((lead) => {
    const name = valueOf(lead)?.trim()
    if (!name) return
    const group = groups.get(name) ?? { name, leads: 0, qualified: 0, visits: 0, won: 0, lost: 0, open: 0, value: 0 }
    group.leads += 1
    if (/qualific/i.test(lead.stageName)) group.qualified += 1
    if (/visita/i.test(lead.stageName)) group.visits += 1
    if (lead.status === 'won') {
      group.won += 1
      group.value += Number(lead.amount)
    } else if (lead.status === 'lost' || lead.status === 'failed') group.lost += 1
    else if (lead.status === 'open') group.open += 1
    groups.set(name, group)
  })
  return Array.from(groups.values()).sort((a, b) => b.leads - a.leads)
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const productFilter = params.get('product')?.trim() || null
  const campaignFilter = params.get('campaign')?.trim() || null
  const fromFilter = params.get('from')?.trim() || null
  const toFilter = params.get('to')?.trim() || null
  const dateFrom = fromFilter ? new Date(`${fromFilter}T00:00:00-03:00`).getTime() : null
  const dateTo = toFilter ? new Date(`${toFilter}T23:59:59-03:00`).getTime() : null

  try {
    const db = await getRequestDb()
    const [leadResult, eventResult] = await Promise.all([
      db.execute(sql`
        SELECT id, name, pipeline_id AS "pipelineId", pipeline_name AS "pipelineName",
          stage_id AS "stageId", stage_name AS "stageName", amount, product, campaign, source,
          lead_status AS status, created_at AS "createdAt", updated_at AS "updatedAt",
          stage_changed_at AS "stageChangedAt", closed_at AS "closedAt"
        FROM public.crm_virtus_leads WHERE profile = ${PROFILE}
        ORDER BY created_at DESC NULLS LAST LIMIT 10000
      `),
      db.execute(sql`
        SELECT event_id AS "eventId", lead_id AS "leadId", event_type AS "eventType",
          occurred_at AS "occurredAt", from_stage_id AS "fromStageId", from_stage_name AS "fromStageName",
          to_stage_id AS "toStageId", to_stage_name AS "toStageName"
        FROM public.crm_virtus_events WHERE profile = ${PROFILE}
        ORDER BY occurred_at ASC LIMIT 50000
      `),
    ])
    const allLeads = leadResult.rows as unknown as LeadRow[]
    const events = eventResult.rows as unknown as EventRow[]
    const leads = allLeads.filter((lead) => {
      const createdAt = timestamp(lead.createdAt)
      return (!productFilter || lead.product === productFilter)
        && (!campaignFilter || lead.campaign === campaignFilter)
        && (dateFrom === null || (createdAt !== null && createdAt >= dateFrom))
        && (dateTo === null || (createdAt !== null && createdAt <= dateTo))
    })
    const now = Date.now()
    const last30 = now - 30 * DAY_MS
    const prev30 = now - 60 * DAY_MS
    const won = leads.filter((lead) => lead.status === 'won').length
    const lost = leads.filter((lead) => lead.status === 'lost').length
    const openLeads = leads.filter((lead) => lead.status === 'open' && !isTerminal(lead.status, lead.stageName))
    const openValue = openLeads.reduce((total, lead) => total + Number(lead.amount), 0)
    const wonLeads = leads.filter((lead) => lead.status === 'won')
    const wonValue = wonLeads.reduce((total, lead) => total + Number(lead.amount), 0)
    const cycles = leads.flatMap((lead) => {
      const created = timestamp(lead.createdAt)
      const closed = timestamp(lead.closedAt)
      return created !== null && closed !== null ? [daysBetween(created, closed)] : []
    })
    const createdLast30 = leads.filter((lead) => {
      const created = timestamp(lead.createdAt)
      return created !== null && created >= last30
    }).length
    const createdPrev30 = leads.filter((lead) => {
      const created = timestamp(lead.createdAt)
      return created !== null && created >= prev30 && created < last30
    }).length

    const leadById = new Map(allLeads.map((lead) => [lead.id, lead]))
    const eventsByLead = new Map<string, EventRow[]>()
    events.forEach((event) => {
      const list = eventsByLead.get(event.leadId) ?? []
      list.push(event)
      eventsByLead.set(event.leadId, list)
    })
    const orderedStages = new Map<string, { key: string; name: string; pipelineName: string | null; pipelineId: string | null; stageId: string | null }>()
    events.forEach((event) => {
      const lead = leadById.get(event.leadId)
      if (!lead || !event.toStageName || /ganh|won|perdid|lost/i.test(event.toStageName)) return
      const key = `${lead.pipelineId ?? 'sem-pipeline'}:${event.toStageId ?? event.toStageName}`
      if (!orderedStages.has(key)) orderedStages.set(key, { key, name: event.toStageName, pipelineName: lead.pipelineName, pipelineId: lead.pipelineId, stageId: event.toStageId })
    })
    openLeads.forEach((lead) => {
      const key = stageKey(lead)
      if (!orderedStages.has(key)) orderedStages.set(key, { key, name: lead.stageName, pipelineName: lead.pipelineName, pipelineId: lead.pipelineId, stageId: lead.stageId })
    })
    const stageList = Array.from(orderedStages.values())
    const stageIndex = new Map(stageList.map((stage, index) => [stage.key, index]))
    const stageStats: StageStat[] = stageList.map((stage, index) => {
      const current = openLeads.filter((lead) => stageKey(lead) === stage.key)
      const reached = leads.filter((lead) => {
        const leadEvents = eventsByLead.get(lead.id) ?? []
        const visited = leadEvents.some((event) => {
          if (!event.toStageName || /ganh|won|perdid|lost/i.test(event.toStageName)) return false
          return `${lead.pipelineId ?? 'sem-pipeline'}:${event.toStageId ?? event.toStageName}` === stage.key
        }) || stageKey(lead) === stage.key
        return visited
      }).length
      const values = current.map((lead) => Number(lead.amount))
      const daysInStage = current.flatMap((lead) => {
        const changed = timestamp(lead.stageChangedAt) ?? timestamp(lead.createdAt)
        return changed === null ? [] : [daysBetween(changed, now)]
      })
      const breakdown = (field: (lead: LeadRow) => string | null) => {
        const counts = new Map<string, { count: number; value: number }>()
        current.forEach((lead) => {
          const name = field(lead)?.trim() || 'Não informado'
          const item = counts.get(name) ?? { count: 0, value: 0 }
          item.count += 1
          item.value += Number(lead.amount)
          counts.set(name, item)
        })
        return Array.from(counts, ([name, item]) => ({ name, ...item })).sort((a, b) => b.count - a.count)
      }
      const previous = stageList.slice(0, index).reverse().find((candidate) => candidate.pipelineId === stage.pipelineId) ?? null
      const previousIndex = previous ? stageIndex.get(previous.key) ?? -1 : -1
      const previousReached = previous ? leads.filter((lead) => {
        if (lead.pipelineId !== previous.pipelineId) return false
        const previousEvents = eventsByLead.get(lead.id) ?? []
        return previousEvents.some((event) => event.toStageId === previous.stageId || event.toStageName === previous.name)
          || (stageIndex.get(stageKey(lead)) ?? -1) >= previousIndex
      }).length : 0
      const pipelineLabel = stage.pipelineName ? `${stage.pipelineName} · ${stage.name}` : stage.name
      return {
        id: index + 1,
        name: pipelineLabel,
        count: current.length,
        value: values.reduce((sum, value) => sum + value, 0),
        reached,
        optional: /reaquec/i.test(stage.name),
        conversionFromPrev: previous ? (previousReached ? reached / previousReached : null) : null,
        droppedFromPrev: previous ? Math.max(previousReached - reached, 0) : 0,
        avgDaysStalled: daysInStage.length ? daysInStage.reduce((sum, value) => sum + value, 0) / daysInStage.length : null,
        maxDaysStalled: daysInStage.length ? Math.max(...daysInStage) : null,
        stalledOver7: daysInStage.filter((value) => value >= 7).length,
        lostHere: 0,
        breakdown: { products: breakdown((lead) => lead.product), channels: breakdown((lead) => lead.source), campaigns: breakdown((lead) => lead.campaign) },
      }
    })

    const attentionLeads = openLeads.flatMap((lead) => {
      const changed = timestamp(lead.stageChangedAt) ?? timestamp(lead.updatedAt)
      if (changed === null) return []
      const age = daysBetween(changed, now)
      if (age < 7) return []
      return [{
        id: Number(lead.id) || Math.abs(Array.from(lead.id).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) | 0, 0)),
        name: lead.name,
        stageName: lead.pipelineName ? `${lead.pipelineName} · ${lead.stageName}` : lead.stageName,
        daysInStage: Math.round(age),
        reasons: [`Sem atualização de etapa há ${Math.round(age)} dias`],
        price: Number(lead.amount),
        severity: age >= 14 ? 'alta' as const : 'media' as const,
      }]
    })
    const noHistory = leads.filter((lead) => !(eventsByLead.get(lead.id)?.length)).length
    const channels = groupsOf(leads, (lead) => lead.source)
    const campaigns = groupsOf(leads, (lead) => lead.campaign)
    const products = groupsOf(leads, (lead) => lead.product)
    const analysis: FunnelAnalysis = {
      pipelineId: 0,
      accountUrl: ACCOUNT_URL,
      fetchedAt: new Date().toISOString(),
      totals: {
        leads: leads.length,
        open: openLeads.length,
        won,
        lost,
        openValue,
        wonValue,
        winRate: won + lost ? won / (won + lost) : null,
        avgCycleDays: cycles.length ? cycles.reduce((sum, value) => sum + value, 0) / cycles.length : null,
        createdLast30,
        createdPrev30,
      },
      stages: stageStats,
      qualifiedStageName: stageList.find((stage) => /qualific/i.test(stage.name))?.name ?? null,
      visitStageName: stageList.find((stage) => /visita/i.test(stage.name))?.name ?? null,
      attention: {
        summary: { noTask: 0, overdueTask: 0, stalled7: attentionLeads.length, newUntouched: 0, total: attentionLeads.length },
        leads: attentionLeads.sort((a, b) => b.daysInStage - a.daysInStage),
      },
      lossReasons: [],
      lostByStage: [],
      sources: { channels, campaigns, creatives: [], products, trackedCampaignLeads: campaigns.reduce((sum, group) => sum + group.leads, 0) },
      history: { eventsAnalyzed: events.length, truncated: events.length >= 50000 || allLeads.length >= 10000, leadsWithoutHistory: noHistory },
      filters: {
        products: optionsOf(allLeads, (lead) => lead.product, 'Não informado'),
        campaigns: optionsOf(allLeads, (lead) => lead.campaign, 'Sem campanha'),
        applied: { product: productFilter, campaign: campaignFilter, from: fromFilter, to: toFilter },
        totalLeads: allLeads.length,
      },
    }
    return NextResponse.json(analysis)
  } catch {
    return NextResponse.json({ error: 'Não foi possível consultar os dados recebidos do Virtus.' }, { status: 500 })
  }
}
