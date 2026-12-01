import { NextResponse } from 'next/server'
import { sql } from 'drizzle-orm'
import { getRequestDb } from '@/lib/tenant-server'

const unauthorized = () => NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
const validProfile = (profile: unknown): profile is 'guilherme' => profile === 'guilherme'

type Db = NonNullable<Awaited<ReturnType<typeof getRequestDb>>>

async function ensureTable(db: Db) {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS public.dashboard_budget (profile text PRIMARY KEY, monthly_amount text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now())`)
}

export async function GET(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const profile = new URL(request.url).searchParams.get('profile') ?? 'guilherme'
  if (!validProfile(profile)) return NextResponse.json({ error: 'Perfil não encontrado' }, { status: 404 })

  await ensureTable(db)
  const result = await db.execute(sql`SELECT monthly_amount AS "monthlyAmount" FROM public.dashboard_budget WHERE profile = ${profile}`)
  const row = result.rows[0] as { monthlyAmount?: string } | undefined
  return NextResponse.json({ monthlyAmount: row?.monthlyAmount ?? '' })
}

export async function POST(request: Request) {
  const db = await getRequestDb()
  if (!db) return unauthorized()
  const { profile, monthlyAmount } = await request.json() as { profile?: unknown; monthlyAmount?: unknown }
  if (!validProfile(profile) || typeof monthlyAmount !== 'string' || monthlyAmount.length > 30 || !/^[\d.,]*$/.test(monthlyAmount)) {
    return NextResponse.json({ error: 'Informe um valor de orçamento válido.' }, { status: 400 })
  }

  await ensureTable(db)
  await db.execute(sql`INSERT INTO public.dashboard_budget (profile, monthly_amount, updated_at) VALUES (${profile}, ${monthlyAmount}, now()) ON CONFLICT (profile) DO UPDATE SET monthly_amount = EXCLUDED.monthly_amount, updated_at = now()`)
  return NextResponse.json({ ok: true })
}
