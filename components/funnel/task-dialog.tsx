'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarClock, Check, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { TaskStatus } from '@/lib/action-tasks'
import type { Severity } from '@/lib/funnel-diagnosis'

export const OWNERS = ['Guilherme', 'Edna'] as const

export function getTaskOwners() {
  return [...OWNERS]
}

export const PLATFORMS = ['Virtus CRM', 'Chaves na Mão', 'Tecmob', 'Social Media']

export type TaskForm = {
  title: string
  reason: string
  description: string
  checklist: string[]
  checklistDone?: boolean[]
  platform: string
  owner: string
  due: string
  priority: Severity
  status: TaskStatus
}

const STATUSES: { value: TaskStatus; label: string; color: string }[] = [
  { value: 'todo', label: 'A fazer', color: 'bg-petrol' },
  { value: 'doing', label: 'Em andamento', color: 'bg-orange' },
  { value: 'done', label: 'Finalizada', color: 'bg-petrol' },
]
const FIELD = 'h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none transition-shadow focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30'
const LABEL = 'text-xs font-medium text-muted-foreground'

export function TaskDialog({ mode, initial, onSave, onDelete, onClose }: {
  mode: 'create' | 'edit'
  initial: TaskForm
  onSave: (form: TaskForm) => void
  onDelete?: () => void
  onClose: () => void
}) {
  const tenantOwners = getTaskOwners()
  const [form, setForm] = useState<TaskForm>({ ...initial, checklist: initial.checklist ?? [] })
  const [checklistDraft, setChecklistDraft] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const uid = useId()
  const patch = (next: Partial<TaskForm>) => setForm((current) => ({ ...current, ...next }))

  useEffect(() => {
    titleRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  const addChecklistItem = () => {
    const item = checklistDraft.trim()
    if (!item) return
    patch({ checklist: [...form.checklist, item] })
    setChecklistDraft('')
  }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (form.title.trim()) onSave({ ...form, title: form.title.trim(), reason: form.reason.trim() })
  }
  const owners = tenantOwners.includes(form.owner as (typeof tenantOwners)[number]) ? tenantOwners : [form.owner, ...tenantOwners]

  return createPortal(
    <div className="fx-modal fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button type="button" aria-label="Fechar" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-foreground/40" />
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby={`${uid}-title`} className="relative flex max-h-[92dvh] w-full max-w-5xl min-w-0 flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div><p className="text-sm font-medium text-primary">Editar tarefa</p><h2 id={`${uid}-title`} className="text-2xl font-semibold text-foreground">{form.title || 'Nova tarefa'}</h2></div>
          <button type="button" onClick={onClose} aria-label="Fechar janela" className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted"><X size={18} /></button>
        </div>
        <div className="grid min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto md:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5 border-b border-border bg-muted/40 p-6 md:border-b-0 md:border-r">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Configurações</p>
            <div className="flex flex-col gap-1.5"><label htmlFor={`${uid}-due`} className={LABEL}>Prazo da Tarefa</label><input id={`${uid}-due`} type="date" value={form.due} onChange={(e) => patch({ due: e.target.value })} className={FIELD} /></div>
            <div className="flex flex-col gap-2"><span className={LABEL}>Status</span><div className="grid grid-cols-1 gap-2">{STATUSES.map((status) => <button type="button" key={status.value} onClick={() => patch({ status: status.value })} className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${form.status === status.value ? 'border-primary bg-background text-foreground' : 'border-border bg-background/60 text-muted-foreground'}`}><span className={`size-2 rounded-full ${status.color}`} />{status.label}{form.status === status.value && <Check size={14} className="ml-auto text-primary" />}</button>)}</div></div>
            <div className="flex flex-col gap-2"><span className={LABEL}>Responsáveis</span><div className="flex flex-wrap gap-2">{owners.map((owner) => <button type="button" key={owner} onClick={() => patch({ owner })} className={`rounded-full border px-3 py-1.5 text-xs ${form.owner === owner ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground'}`}>{owner}</button>)}</div></div>
            <div className="flex flex-col gap-2"><span className={LABEL}>Plataforma</span><div className="flex flex-wrap gap-2">{PLATFORMS.map((platform) => <button type="button" key={platform} onClick={() => patch({ platform })} className={`rounded-full border px-3 py-1.5 text-xs ${form.platform === platform ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground'}`}>{platform}</button>)}<button type="button" onClick={() => patch({ platform: form.platform && !PLATFORMS.includes(form.platform) ? form.platform : 'Outro' })} className={`rounded-full border px-3 py-1.5 text-xs ${!PLATFORMS.includes(form.platform) ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground'}`}>Outros</button></div>{!PLATFORMS.includes(form.platform) && <input value={form.platform === 'Outro' ? '' : form.platform} onChange={(e) => patch({ platform: e.target.value || 'Outro' })} placeholder="Digite a plataforma" className={FIELD} />}</div>
          </div>
          <div className="min-w-0 space-y-6 overflow-x-hidden p-6">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">TAREFA</p>
            <div className="flex flex-col gap-1.5"><label htmlFor={`${uid}-title-field`} className={LABEL}>Tarefa</label><textarea id={`${uid}-title-field`} ref={titleRef} rows={3} value={form.title} onChange={(e) => patch({ title: e.target.value })} className={`${FIELD} h-auto resize-none py-2 leading-relaxed`} /></div>
            <div className="flex flex-col gap-1.5"><label htmlFor={`${uid}-description`} className={LABEL}>Descrição Tarefa</label><textarea id={`${uid}-description`} rows={7} value={form.description} onChange={(e) => patch({ description: e.target.value, reason: e.target.value })} placeholder="Descreva os detalhes da tarefa" className="min-h-36 w-full resize-y rounded-md border border-border bg-background px-3 py-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/30" /></div>
            <div className="flex flex-col gap-3"><label className={LABEL}>Adicionar checklist</label><div className="flex gap-2"><input value={checklistDraft} onChange={(e) => setChecklistDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addChecklistItem() } }} placeholder="Ex.: Conferir Gmail - Resp Guilherme" className={FIELD} /><Button type="button" size="icon" onClick={addChecklistItem} aria-label="Adicionar item"><Plus size={16} /></Button></div>{form.checklist.length > 0 && <ul className="flex flex-col gap-2">{form.checklist.map((item, index) => <li key={`${item}-${index}`} className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm"><span className="size-4 rounded border border-border bg-background" /> <span className="min-w-0 flex-1 break-words">{item}</span><button type="button" onClick={() => patch({ checklist: form.checklist.filter((_, itemIndex) => itemIndex !== index) })} aria-label="Remover item" className="text-muted-foreground hover:text-destructive"><Trash2 size={14} /></button></li>)}</ul>}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/40 px-6 py-4">{mode === 'edit' && onDelete && (confirmingDelete ? <div className="flex items-center gap-2"><span className="text-sm">Excluir tarefa?</span><Button type="button" size="sm" onClick={onDelete}>Sim, excluir</Button><Button type="button" size="sm" variant="ghost" onClick={() => setConfirmingDelete(false)}>Não</Button></div> : <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmingDelete(true)} className="text-destructive"><Trash2 size={14} /> Excluir</Button>)}<div className="ml-auto flex gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="submit">Salvar alterações</Button></div></div>
      </form>
    </div>, document.body,
  )
}
