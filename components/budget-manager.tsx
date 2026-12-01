'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Wallet, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { DashboardProfile } from '@/lib/content-sync'

type Budget = { monthlyAmount: string }

const fetcher = async (url: string): Promise<Budget> => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Não foi possível carregar o orçamento.')
  return response.json()
}

export function BudgetManager({ profile }: { profile: DashboardProfile }) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const key = `/api/budget?profile=${profile}`
  const { data, error: loadError, mutate } = useSWR<Budget>(key, fetcher)

  useEffect(() => {
    if (open && !dialogRef.current?.open) dialogRef.current?.showModal()
    if (!open && dialogRef.current?.open) dialogRef.current.close()
  }, [open])

  const openDialog = () => {
    setAmount(data?.monthlyAmount ?? '')
    setError('')
    setOpen(true)
  }

  const saveBudget = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/budget', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, monthlyAmount: amount.trim() }),
      })
      if (!response.ok) throw new Error('Não foi possível salvar o orçamento. Verifique o valor e tente novamente.')
      await mutate({ monthlyAmount: amount.trim() }, { revalidate: false })
      setOpen(false)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Ocorreu um erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button size="lg" variant="outline" onClick={openDialog}><Wallet data-icon="inline-start" /> Orçamento</Button>
      <dialog ref={dialogRef} aria-labelledby="budget-dialog-title" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === dialogRef.current) setOpen(false) }} className="m-auto max-h-[90vh] w-[min(100%-2rem,28rem)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-foreground/40">
        <form onSubmit={saveBudget} className="flex flex-col">
          <div className="flex items-start justify-between border-b border-border p-6">
            <div>
              <h2 id="budget-dialog-title" className="text-xl font-semibold">Orçamento</h2>
              <p className="mt-1 text-sm text-muted-foreground">Defina quanto pode ser investido por mês em anúncios.</p>
            </div>
            <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="rounded-md p-2 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>
          </div>
          <div className="flex flex-col gap-4 p-6">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Valor orçamento mensal
              <span className="flex h-11 items-center gap-2 rounded-lg border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                <span className="text-sm font-normal text-muted-foreground">R$</span>
                <input inputMode="decimal" autoComplete="off" maxLength={30} value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^\d.,]/g, ''))} placeholder="0,00" className="min-w-0 flex-1 bg-transparent font-normal outline-none placeholder:text-muted-foreground" />
              </span>
            </label>
            {loadError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar o orçamento salvo.</p>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-border p-6 pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Salvando...' : 'Salvar orçamento'}</Button>
          </div>
        </form>
      </dialog>
    </>
  )
}
