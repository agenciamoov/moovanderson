import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { getRequestDb } from '@/lib/tenant-server'

const unauthorized = () => NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
const validProfile = (profile: unknown): profile is 'guilherme' => profile === 'guilherme'

export async function GET(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const profile = new URL(request.url).searchParams.get('profile') ?? 'guilherme'
  if (!validProfile(profile)) return NextResponse.json({ error: 'Perfil não encontrado' }, { status: 404 })

  const result = await db.execute(sql`SELECT id, name, region, age, gender, interests, professions, class_label AS "classLabel", created_at AS "createdAt", updated_at AS "updatedAt" FROM public.dashboard_audiences WHERE profile = ${profile} ORDER BY updated_at DESC`)
  return NextResponse.json(result.rows)
}

export async function POST(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()

  const audience = await request.json() as Record<string, unknown>
  const { id, profile, name, region, age, gender, interests, professions, classLabel } = audience
  const fields = [name, region, age, gender, interests, professions, classLabel]
  if (!validProfile(profile) || typeof id !== 'string' || id.length > 80 || typeof name !== 'string' || !name.trim() || fields.some((value) => typeof value !== 'string' || value.length > 1000)) {
    return NextResponse.json({ error: 'Preencha um nome e verifique os campos do público.' }, { status: 400 })
  }

  await db.execute(sql`INSERT INTO public.dashboard_audiences (id, profile, name, region, age, gender, interests, professions, class_label, updated_at) VALUES (${id}, ${profile}, ${name.trim()}, ${region}, ${age}, ${gender}, ${interests}, ${professions}, ${classLabel}, now()) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, region = EXCLUDED.region, age = EXCLUDED.age, gender = EXCLUDED.gender, interests = EXCLUDED.interests, professions = EXCLUDED.professions, class_label = EXCLUDED.class_label, updated_at = now() WHERE public.dashboard_audiences.profile = ${profile}`)
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const { id, profile } = await request.json() as { id?: unknown; profile?: unknown }
  if (!validProfile(profile) || typeof id !== 'string' || id.length > 80) return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 })

  await db.execute(sql`DELETE FROM public.dashboard_audiences WHERE id = ${id} AND profile = ${profile}`)
  return NextResponse.json({ ok: true })
}
