import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { getRequestDb } from '@/lib/tenant-server'

const unauthorized = () => NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

function toText(value: unknown): string | null {
  if (Array.isArray(value)) return value.length ? JSON.stringify(value.map(String)) : null
  if (typeof value === 'string' && value.trim()) return value
  return null
}

function fromText(value: unknown): string | string[] | null {
  if (typeof value !== 'string') return null
  if (value.startsWith('[')) {
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed.map(String)
    } catch {
      return value
    }
  }
  return value
}

export async function GET(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const userId = 'shared'
  const profile = new URL(request.url).searchParams.get('profile') ?? 'guilherme'
  if (profile !== 'guilherme') return NextResponse.json({ error: 'Perfil não encontrado' }, { status: 404 })
  const result = await db.execute(sql`SELECT id, profile, title, reason, description, checklist, checklist_done AS "checklistDone", platform, owner, due, priority, status, created_at AS "createdAt", updated_at AS "updatedAt" FROM public.action_tasks WHERE "userId" = ${userId} AND deleted_at IS NULL ${profile ? sql`AND profile = ${profile}` : sql``} ORDER BY due NULLS LAST, created_at DESC`)
  return NextResponse.json(result.rows.map((row) => ({ ...row, platform: fromText(row.platform), owner: fromText(row.owner) })))
}

export async function POST(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const userId = 'shared'
  const item = await request.json()
  if (typeof item.id !== 'string' || typeof item.title !== 'string' || item.profile !== 'guilherme') return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  await db.transaction(async (tx) => {
    await tx.execute(sql`INSERT INTO public.action_tasks (id, "userId", profile, title, reason, description, checklist, checklist_done, platform, owner, due, priority, status, deleted_at, updated_at) VALUES (${item.id}, ${userId}, ${item.profile}, ${item.title.trim()}, ${item.reason ?? ''}, ${item.description ?? null}, ${JSON.stringify(item.checklist ?? [])}::jsonb, ${JSON.stringify(item.checklistDone ?? [])}::jsonb, ${toText(item.platform)}, ${toText(item.owner)}, ${item.due || null}, ${item.priority ?? 'medium'}, ${item.status ?? 'backlog'}, NULL, now()) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, reason = EXCLUDED.reason, description = EXCLUDED.description, checklist = EXCLUDED.checklist, checklist_done = EXCLUDED.checklist_done, platform = EXCLUDED.platform, owner = EXCLUDED.owner, due = EXCLUDED.due, priority = EXCLUDED.priority, status = EXCLUDED.status, deleted_at = NULL, updated_at = now() WHERE public.action_tasks.profile = 'guilherme'`)
    await tx.execute(sql`INSERT INTO public.app_audit_log ("userId", entity, entity_id, action, after_data) VALUES (${userId}, 'task', ${item.id}, 'upsert', ${JSON.stringify(item)}::jsonb)`)
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const userId = 'shared'
  const { id, profile } = await request.json()
  if (typeof id !== 'string' || profile !== 'guilherme') return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 })
  await db.transaction(async (tx) => {
    await tx.execute(sql`UPDATE public.action_tasks SET deleted_at = now(), updated_at = now() WHERE id = ${id} AND "userId" = ${userId} AND profile = ${profile}`)
    await tx.execute(sql`INSERT INTO public.app_audit_log ("userId", entity, entity_id, action) VALUES (${userId}, 'task', ${id}, 'delete')`)
  })
  return NextResponse.json({ ok: true })
}
