'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Pencil, Plus, UsersRound, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { DashboardProfile } from '@/lib/content-sync'

type Audience = {
  id: string
  name: string
  region: string
  age: string
  gender: string
  interests: string
  professions: string
  classLabel: string
}

type AudienceForm = Omit<Audience, 'id'>
const emptyForm: AudienceForm = { name: '', region: '', age: '', gender: '', interests: '', professions: '', classLabel: '' }
const fetcher = async (url: string): Promise<Audience[]> => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Não foi possível carregar os públicos.')
  return response.json()
}
const fields: Array<{ name: keyof AudienceForm; label: string; placeholder: string }> = [
  { name: 'name', label: 'Nome do público', placeholder: 'Ex.: Famílias buscando imóvel' },
  { name: 'region', label: 'Região', placeholder: 'Cidade, estado ou raio de atuação' },
  { name: 'age', label: 'Idade', placeholder: 'Ex.: 25 a 45 anos' },
  { name: 'gender', label: 'Gênero', placeholder: 'Todos, feminino, masculino...' },
  { name: 'interests', label: 'Interesses', placeholder: 'Ex.: imóveis, decoração, investimento' },
  { name: 'professions', label: 'Profissões', placeholder: 'Ex.: empresários, profissionais liberais' },
  { name: 'classLabel', label: 'Classe', placeholder: 'Ex.: A, B, C ou descrição' },
]

export function AudienceManager({ profile }: { profile: DashboardProfile }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Audience | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<AudienceForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const key = `/api/audiences?profile=${profile}`
  const { data: audiences = [], error: loadError, mutate } = useSWR<Audience[]>(key, fetcher)

  useEffect(() => {
    if (open && !dialogRef.current?.open) dialogRef.current?.showModal()
    if (!open && dialogRef.current?.open) dialogRef.current.close()
  }, [open])

  const startCreate = () => {
    setEditing(null)
    setFormOpen(false)
    setForm(emptyForm)
    setError('')
  }

  const startEdit = (audience: Audience) => {
    setEditing(audience)
    setFormOpen(true)
    setForm({ name: audience.name, region: audience.region, age: audience.age, gender: audience.gender, interests: audience.interests, professions: audience.professions, classLabel: audience.classLabel })
    setError('')
  }

  const saveAudience = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/audiences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, id: editing?.id ?? crypto.randomUUID(), profile }),
      })
      if (!response.ok) throw new Error('Não foi possível salvar. Verifique os dados e tente novamente.')
      await mutate()
      startCreate()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Ocorreu um erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  const removeAudience = async (audience: Audience) => {
    if (!window.confirm(`Excluir o público “${audience.name}”?`)) return
    try {
      const response = await fetch('/api/audiences', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: audience.id, profile }) })
      if (!response.ok) throw new Error('Não foi possível excluir este público.')
      await mutate()
    } catch {
      setError('Não foi possível excluir este público.')
    }
  }

  return (
    <>
      <Button size="lg" variant="outline" onClick={() => { startCreate(); setOpen(true) }}><UsersRound data-icon="inline-start" /> Públicos</Button>
      <dialog ref={dialogRef} aria-labelledby="audience-dialog-title" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === dialogRef.current) setOpen(false) }} className="m-auto max-h-[90vh] w-[min(100%-2rem,44rem)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-foreground/40">
        <div className="flex flex-col">
          <div className="flex items-start justify-between border-b border-border p-6">
            <div><p className="text-sm font-medium text-primary">Segmentação de campanhas</p><h2 id="audience-dialog-title" className="mt-1 text-xl font-semibold">{formOpen ? (editing ? 'Editar público' : 'Criar público') : 'Públicos salvos'}</h2><p className="mt-1 text-sm text-muted-foreground">Crie perfis de audiência para reutilizar nas suas campanhas.</p></div>
            <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="rounded-md p-2 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>
          </div>

          {formOpen ? (
            <form onSubmit={saveAudience} className="flex flex-col gap-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((field) => <label key={field.name} className="flex flex-col gap-2 text-sm font-medium">{field.label}
                  <input required={field.name === 'name'} maxLength={1000} value={form[field.name]} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} placeholder={field.placeholder} className="h-11 rounded-lg border border-input bg-background px-3 font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                </label>)}
              </div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-between gap-2 border-t border-border pt-4">
                <Button type="button" variant="ghost" onClick={startCreate}>Voltar aos públicos</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Salvando...' : 'Salvar público'}</Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-4 p-6">
              <Button onClick={() => { setEditing(null); setFormOpen(true); setForm({ ...emptyForm }); setError('') }}><Plus data-icon="inline-start" /> Criar público</Button>
              {loadError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os públicos salvos.</p>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              {audiences.length === 0 ? <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center"><UsersRound className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 font-medium">Nenhum público salvo ainda</p><p className="mt-1 text-sm text-muted-foreground">Crie um público para reutilizar os critérios nas próximas campanhas.</p></div> : (
                <ul className="flex flex-col gap-3">
                  {audiences.map((audience) => <li key={audience.id} className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background p-4">
                    <div className="min-w-0"><h3 className="font-semibold">{audience.name}</h3><p className="mt-1 text-sm text-muted-foreground">{[audience.region, audience.age && `Idade: ${audience.age}`, audience.gender && `Gênero: ${audience.gender}`].filter(Boolean).join(' · ') || 'Região e dados demográficos não informados'}</p><p className="mt-1 text-xs text-muted-foreground">{[audience.interests, audience.professions, audience.classLabel && `Classe ${audience.classLabel}`].filter(Boolean).join(' · ')}</p></div>
                    <div className="flex shrink-0 items-center gap-1"><Button type="button" variant="outline" size="sm" onClick={() => startEdit(audience)}><Pencil data-icon="inline-start" /> Editar</Button><Button type="button" variant="ghost" size="sm" onClick={() => void removeAudience(audience)}>Excluir</Button></div>
                  </li>)}
                </ul>
              )}
            </div>
          )}
        </div>
      </dialog>
    </>
  )
}
