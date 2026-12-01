import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { getRequestDb } from '@/lib/tenant-server'

const unauthorized = () => NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

export async function GET(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const searchParams = new URL(request.url).searchParams
  const profile = searchParams.get('profile') ?? 'guilherme'
  if (profile !== 'guilherme') return NextResponse.json({ error: 'Perfil não encontrado' }, { status: 404 })
  if (searchParams.get('resource') === 'deleted-content') {
    const result = await db.execute(sql`SELECT title FROM public.dashboard_content WHERE deleted_at IS NOT NULL AND profile = ${profile}`)
    return NextResponse.json((result.rows as Array<{ title: string }>).map((row) => row.title))
  }
  if (searchParams.get('resource') === 'campaigns') {
    const result = await db.execute(sql`SELECT id, profile, month, week, name, platform, targeting, status, value, leads, visits, gained, creatives, weekly_metrics, series_id, ended_from FROM public.dashboard_campaigns WHERE profile = ${profile} ORDER BY month, created_at`)
    const campaigns = (result.rows as Array<{ month: number; id: string; week: string; name: string; platform: string | null; targeting: string | null; status: string; value: string; leads: string; visits: string; gained: string; creatives: unknown; weekly_metrics: unknown; series_id: string | null; ended_from: number | null }>).reduce<Record<number, unknown[]>>((grouped, campaign) => {
      ;(grouped[campaign.month] ??= []).push({ id: campaign.id, week: campaign.week, name: campaign.name, platform: campaign.platform, targeting: campaign.targeting, status: campaign.status, value: campaign.value, leads: campaign.leads, visits: campaign.visits, gained: campaign.gained, creatives: campaign.creatives ?? [], weeklyMetrics: campaign.weekly_metrics ?? [], seriesId: campaign.series_id, endedFrom: campaign.ended_from })
      return grouped
    }, {})
    return NextResponse.json(campaigns)
  }
  const result = await db.execute(sql`SELECT id, profile, title, type, date, month, day, owner, platform, content, caption, canva_link AS "canvaLink", idea, observation, status FROM public.dashboard_content WHERE deleted_at IS NULL AND profile = ${profile} ORDER BY created_at ASC`)
  return NextResponse.json(result.rows)
}

export async function POST(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const item = await request.json()
  if (item.profile !== 'guilherme' || typeof item.title !== 'string' || !item.title.trim()) return NextResponse.json({ error: 'Perfil e título são obrigatórios' }, { status: 400 })
  await db.transaction(async (tx) => {
    await tx.execute(sql`INSERT INTO public.dashboard_content (id, "userId", profile, title, type, date, month, day, owner, platform, content, caption, canva_link, idea, observation, status, deleted_at, updated_at) VALUES (${item.id}, 'shared', ${item.profile}, ${item.title.trim()}, ${item.type}, ${item.date || null}, ${item.month ?? null}, ${item.day ?? null}, ${item.owner}, ${item.platform || null}, ${item.content || null}, ${item.caption || null}, ${item.canvaLink || null}, ${item.idea || null}, ${item.observation || null}, ${item.status || 'criacao'}, NULL, now()) ON CONFLICT (profile, title) DO UPDATE SET id = EXCLUDED.id, type = EXCLUDED.type, date = EXCLUDED.date, month = EXCLUDED.month, day = EXCLUDED.day, owner = EXCLUDED.owner, platform = EXCLUDED.platform, content = EXCLUDED.content, caption = EXCLUDED.caption, canva_link = EXCLUDED.canva_link, idea = EXCLUDED.idea, observation = EXCLUDED.observation, status = EXCLUDED.status, deleted_at = CASE WHEN ${item.allowRestore === true} THEN NULL ELSE public.dashboard_content.deleted_at END, updated_at = now()`)
    await tx.execute(sql`INSERT INTO public.app_audit_log ("userId", entity, entity_id, action, after_data) VALUES ('shared', 'content', ${String(item.id)}, 'upsert', ${JSON.stringify(item)}::jsonb)`)
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const { profile, title, campaignId } = await request.json() as { profile?: string; title?: unknown; campaignId?: string | number }
  if (campaignId !== undefined) {
    if (profile !== 'guilherme' || (typeof campaignId !== 'string' && typeof campaignId !== 'number')) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
    await db.transaction(async (tx) => {
      await tx.execute(sql`DELETE FROM public.dashboard_campaigns WHERE id = ${String(campaignId)} AND profile = ${profile}`)
      await tx.execute(sql`INSERT INTO public.app_audit_log ("userId", entity, entity_id, action, after_data) VALUES ('shared', 'campaign', ${String(campaignId)}, 'delete', ${JSON.stringify({ profile, campaignId })}::jsonb)`)
    })
    return NextResponse.json({ ok: true })
  }
  if (profile !== 'guilherme' || typeof title !== 'string') return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  await db.transaction(async (tx) => {
    await tx.execute(sql`UPDATE public.dashboard_content SET deleted_at = now(), updated_at = now() WHERE profile = ${profile} AND title = ${title}`)
    await tx.execute(sql`INSERT INTO public.app_audit_log ("userId", entity, entity_id, action, after_data) VALUES ('shared', 'content', ${title}, 'delete', ${JSON.stringify({ profile, title })}::jsonb)`)
  })
  return NextResponse.json({ ok: true })
}

export async function PATCH(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const { profile, campaigns } = await request.json() as { profile: string; campaigns: Record<string, Array<{ id: string | number; week?: string; name: string; platform?: string; targeting?: string; status?: string; value: string; leads: string; visits?: string; gained: string; creatives?: unknown; weeklyMetrics?: unknown; seriesId?: string | null; endedFrom?: number | null }>> }
  if (profile !== 'guilherme' || !campaigns || typeof campaigns !== 'object') return NextResponse.json({ error: 'Perfil e campanhas são obrigatórios' }, { status: 400 })
  const campaignItems = Object.entries(campaigns).flatMap(([month, items]) => Array.isArray(items) ? items.map((campaign) => ({ month: Number(month), campaign })) : [])
  const skipped: string[] = []
  await db.transaction(async (tx) => {
    const incomingIds = campaignItems.map(({ campaign }) => String(campaign.id))
    const deletedRows = incomingIds.length
      ? await tx.execute(sql`SELECT entity_id FROM public.app_audit_log WHERE entity = 'campaign' AND action = 'delete' AND entity_id IN (${sql.join(incomingIds.map((id) => sql`${id}`), sql`, `)})`)
      : { rows: [] }
    const deletedIds = new Set((deletedRows.rows as Array<{ entity_id: string }>).map((row) => String(row.entity_id)))
    for (const { month, campaign } of campaignItems) {
      if (deletedIds.has(String(campaign.id))) { skipped.push(String(campaign.id)); continue }
      if (!Number.isInteger(month) || typeof campaign.name !== 'string' || !campaign.name.trim()) continue
      const changed = await tx.execute(sql`INSERT INTO public.dashboard_campaigns (id, profile, month, week, name, platform, targeting, status, value, leads, visits, gained, creatives, weekly_metrics, series_id, ended_from, updated_at) VALUES (${String(campaign.id)}, ${profile}, ${month}, ${campaign.week ?? ''}, ${campaign.name.trim()}, ${campaign.platform ?? null}, ${campaign.targeting ?? null}, ${campaign.status === 'paused' ? 'paused' : 'active'}, ${campaign.value ?? '0'}, ${campaign.leads ?? '0'}, ${campaign.visits ?? '0'}, ${campaign.gained ?? '0'}, ${JSON.stringify(Array.isArray(campaign.creatives) ? campaign.creatives : [])}::jsonb, ${JSON.stringify(Array.isArray(campaign.weeklyMetrics) ? campaign.weeklyMetrics : [])}::jsonb, ${campaign.seriesId ?? null}, ${Number.isInteger(campaign.endedFrom) ? campaign.endedFrom : null}, now()) ON CONFLICT (id) DO UPDATE SET profile = EXCLUDED.profile, month = EXCLUDED.month, week = EXCLUDED.week, name = EXCLUDED.name, platform = EXCLUDED.platform, targeting = EXCLUDED.targeting, status = EXCLUDED.status, value = EXCLUDED.value, leads = EXCLUDED.leads, visits = EXCLUDED.visits, gained = EXCLUDED.gained, creatives = EXCLUDED.creatives, weekly_metrics = EXCLUDED.weekly_metrics, series_id = EXCLUDED.series_id, ended_from = EXCLUDED.ended_from, updated_at = now() WHERE public.dashboard_campaigns.profile = 'guilherme' AND (public.dashboard_campaigns.month, public.dashboard_campaigns.week, public.dashboard_campaigns.name, public.dashboard_campaigns.platform, public.dashboard_campaigns.targeting, public.dashboard_campaigns.status, public.dashboard_campaigns.value, public.dashboard_campaigns.leads, public.dashboard_campaigns.visits, public.dashboard_campaigns.gained, public.dashboard_campaigns.creatives, public.dashboard_campaigns.weekly_metrics, public.dashboard_campaigns.series_id, public.dashboard_campaigns.ended_from) IS DISTINCT FROM (EXCLUDED.month, EXCLUDED.week, EXCLUDED.name, EXCLUDED.platform, EXCLUDED.targeting, EXCLUDED.status, EXCLUDED.value, EXCLUDED.leads, EXCLUDED.visits, EXCLUDED.gained, EXCLUDED.creatives, EXCLUDED.weekly_metrics, EXCLUDED.series_id, EXCLUDED.ended_from) RETURNING id`)
      if (!changed.rows.length) continue
      await tx.execute(sql`INSERT INTO public.app_audit_log ("userId", entity, entity_id, action, after_data) VALUES ('shared', 'campaign', ${String(campaign.id)}, 'upsert', ${JSON.stringify(campaign)}::jsonb)`)
    }
  })
  return NextResponse.json({ ok: true, skipped })
}

export async function PUT(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const profile = new URL(request.url).searchParams.get('profile') ?? 'guilherme'
  if (profile !== 'guilherme') return NextResponse.json({ error: 'Perfil não encontrado' }, { status: 404 })
  const result = await db.execute(sql`SELECT id, profile, month, week, name, platform, targeting, status, value, leads, visits, gained, creatives, weekly_metrics, series_id, ended_from FROM public.dashboard_campaigns WHERE profile = ${profile} ORDER BY month, created_at`)
  const campaigns = (result.rows as Array<{ month: number; id: string; week: string; name: string; platform: string | null; targeting: string | null; status: string; value: string; leads: string; visits: string; gained: string; creatives: unknown; weekly_metrics: unknown; series_id: string | null; ended_from: number | null }>).reduce<Record<number, unknown[]>>((grouped, campaign) => {
    ;(grouped[campaign.month] ??= []).push({ id: campaign.id, week: campaign.week, name: campaign.name, platform: campaign.platform, targeting: campaign.targeting, status: campaign.status, value: campaign.value, leads: campaign.leads, visits: campaign.visits, gained: campaign.gained, creatives: campaign.creatives ?? [], weeklyMetrics: campaign.weekly_metrics ?? [], seriesId: campaign.series_id, endedFrom: campaign.ended_from })
    return grouped
  }, {})
  return NextResponse.json(campaigns)
}
