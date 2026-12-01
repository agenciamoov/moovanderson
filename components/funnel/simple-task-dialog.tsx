'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getTaskOwners } from '@/components/funnel/task-dialog'

export type SimpleTaskForm = {
  owner: string[]
  title: string
  description: string
  checklist: string[]
  checklistDone: boolean[]
}

export function SimpleTaskDialog({ mode, initial, onSave, onClose }: {
  mode: 'create' | 'edit'
  initial: SimpleTaskForm
  onSave: (form: SimpleTaskForm) => void
  onClose: () => void
}) {
  const uid = useId()
  const owners = getTaskOwners()
  const [form, setForm] = useState<SimpleTaskForm>(initial)
  const [focusIndex, setFocusIndex] = useState<number | null>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const patch = (next: Partial<SimpleTaskForm>) => setForm((current) => ({ ...current, ...next }))

  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = initial.description
    titleRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKey) }
    // O editor é preenchido uma única vez; reescrever a cada tecla joga o cursor para o início.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleOwner = (name: string) => patch({ owner: form.owner.includes(name) ? form.owner.filter((item) => item !== name) : [...form.owner, name] })
  const addItem = () => { setFocusIndex(form.checklist.length); patch({ checklist: [...form.checklist, ''], checklistDone: [...form.checklistDone, false] }) }
  const updateItem = (index: number, value: string) => patch({ checklist: form.checklist.map((item, i) => (i === index ? value : item)) })
  const toggleItem = (index: number, done: boolean) => patch({ checklistDone: form.checklist.map((_, i) => (i === index ? done : Boolean(form.checklistDone[i]))) })
  const removeItem = (index: number) => patch({ checklist: form.checklist.filter((_, i) => i !== index), checklistDone: form.checklistDone.filter((_, i) => i !== index) })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const title = form.title.trim()
    if (!title) return
    const kept = form.checklist.map((item, index) => ({ item: item.trim(), done: Boolean(form.checklistDone[index]) })).filter((entry) => entry.item)
    onSave({ ...form, title, checklist: kept.map((entry) => entry.item), checklistDone: kept.map((entry) => entry.done) })
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button type="button" aria-label="Fechar" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-foreground/40" />
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby={`${uid}-heading`} className="relative flex max-h-[92dvh] w-full max-w-2xl min-w-0 flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            <p className="text-sm font-medium text-primary">{mode === 'create' ? 'Nova tarefa' : 'Editar tarefa'}</p>
            <h2 id={`${uid}-heading`} className="text-2xl font-semibold text-foreground">{mode === 'create' ? 'Criar tarefa' : 'Detalhes da tarefa'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar janela" className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-muted"><X size={18} /></button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-foreground">Responsável</legend>
            <div className="flex flex-wrap gap-2">
              {owners.map((name) => {
                const active = form.owner.includes(name)
                return <button type="button" key={name} aria-pressed={active} onClick={() => toggleOwner(name)} className={`h-9 rounded-full border px-4 text-sm font-medium transition-colors ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-muted'}`}>{name}</button>
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <label htmlFor={`${uid}-title`} className="text-sm font-medium text-foreground">Nome da tarefa</label>
            <input id={`${uid}-title`} ref={titleRef} value={form.title} onChange={(event) => patch({ title: event.target.value })} placeholder="Ex.: ligar para leads da visita" className="field" />
          </div>

          <div className="flex flex-col gap-2">
            <span id={`${uid}-description-label`} className="text-sm font-medium text-foreground">Descrição da tarefa</span>
            <div className="overflow-hidden rounded-md border border-border bg-background focus-within:ring-2 focus-within:ring-primary/30">
              <div className="flex items-center gap-1 border-b border-border bg-muted/50 p-2">
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => document.execCommand('bold')} className="rounded px-2 py-1 text-sm font-bold hover:bg-background" aria-label="Negrito">B</button>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => document.execCommand('italic')} className="rounded px-2 py-1 text-sm italic hover:bg-background" aria-label="Itálico">I</button>
              </div>
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-labelledby={`${uid}-description-label`}
                data-placeholder="Descreva os detalhes da tarefa"
                onInput={(event) => patch({ description: event.currentTarget.innerHTML })}
                className="min-h-32 px-3 py-3 text-sm leading-6 outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
              />
              <div className="flex flex-col gap-2 border-t border-border bg-muted/30 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Checklist</p>
                {form.checklist.length > 0 && (
                  <ul className="flex flex-col gap-2">
                    {form.checklist.map((item, index) => (
                      <li key={index} className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5">
                        <input type="checkbox" checked={Boolean(form.checklistDone[index])} onChange={(event) => toggleItem(index, event.target.checked)} aria-label={`Concluir item ${index + 1}`} className="size-4 shrink-0 accent-[var(--petrol,#0e4b5a)]" />
                        <input
                          value={item}
                          autoFocus={focusIndex === index}
                          onChange={(event) => updateItem(index, event.target.value)}
                          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (item.trim()) addItem() } }}
                          placeholder="Item do checklist"
                          className={`h-8 min-w-0 flex-1 bg-transparent text-sm outline-none ${form.checklistDone[index] ? 'text-muted-foreground line-through' : 'text-foreground'}`}
                        />
                        <button type="button" onClick={() => removeItem(index)} aria-label="Excluir item do checklist" className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 size={14} /></button>
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={addItem} className="flex h-8 w-fit items-center gap-1.5 rounded-md px-2 text-sm font-medium text-primary hover:bg-primary/10">
                  <Plus size={14} aria-hidden="true" /> Adicionar item de checklist
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-muted/40 px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={!form.title.trim()}>{mode === 'create' ? 'Criar tarefa' : 'Salvar alterações'}</Button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
