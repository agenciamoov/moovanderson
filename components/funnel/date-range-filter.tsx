'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { fromKey, fullMonthKey, toKey, type Period } from '@/lib/period'

type Range = Period

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WEEKDAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

const formatKey = (key: string) => key.split('-').reverse().join('/')
const monthTitle = (date: Date) => {
  const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

function presets(): { label: string; range: Range }[] {
  const today = new Date()
  const daysAgo = (days: number) => toKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days))
  return [
    { label: 'Todo o período', range: { from: '', to: '' } },
    { label: 'Últimos 7 dias', range: { from: daysAgo(6), to: toKey(today) } },
    { label: 'Últimos 30 dias', range: { from: daysAgo(29), to: toKey(today) } },
    {
      label: 'Este mês',
      range: { from: toKey(new Date(today.getFullYear(), today.getMonth(), 1)), to: toKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)) },
    },
    {
      label: 'Mês passado',
      range: { from: toKey(new Date(today.getFullYear(), today.getMonth() - 1, 1)), to: toKey(new Date(today.getFullYear(), today.getMonth(), 0)) },
    },
  ]
}

function describe({ from, to }: Range) {
  if (!from && !to) return 'Todo o período'
  const month = fullMonthKey({ from, to })
  if (month) return monthTitle(fromKey(`${month}-01`))
  if (from && to) return from === to ? formatKey(from) : `${formatKey(from)} – ${formatKey(to)}`
  return from ? `A partir de ${formatKey(from)}` : `Até ${formatKey(to)}`
}

export function DateRangeFilter({ from, to, onChange }: Range & { onChange: (range: Range) => void }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => new Date())
  const [anchor, setAnchor] = useState('')
  const [hover, setHover] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const dialogId = useId()
  const active = from !== '' || to !== ''

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function toggle() {
    if (!open) {
      const reference = from ? fromKey(from) : new Date()
      setView(new Date(reference.getFullYear(), reference.getMonth(), 1))
      setAnchor('')
      setHover('')
    }
    setOpen(!open)
  }

  function apply(range: Range) {
    onChange(range)
    setAnchor('')
    setHover('')
    setOpen(false)
  }

  function pick(key: string) {
    if (!anchor) {
      setAnchor(key)
      return
    }
    apply(anchor <= key ? { from: anchor, to: key } : { from: key, to: anchor })
  }

  const shownFrom = anchor ? (hover && hover < anchor ? hover : anchor) : from
  const shownTo = anchor ? (hover && hover > anchor ? hover : anchor) : to
  const firstWeekday = new Date(view.getFullYear(), view.getMonth(), 1).getDay()
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  const todayKey = toKey(new Date())
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => toKey(new Date(view.getFullYear(), view.getMonth(), index + 1))),
  ]

  return (
    <div ref={containerRef} className="relative inline-flex">
      <div
        className={`inline-flex h-8 items-center rounded-lg border bg-card text-xs transition-colors focus-within:ring-2 focus-within:ring-ring/40 ${
          active ? 'border-primary' : 'border-border'
        }`}
      >
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? dialogId : undefined}
          className={`inline-flex h-full items-center gap-1.5 pl-3 outline-none ${active ? 'pr-1.5' : 'pr-3'}`}
        >
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <span className="text-muted-foreground">Período</span>
          <span className="font-semibold text-foreground">{describe({ from, to })}</span>
        </button>
        {active && (
          <button
            type="button"
            onClick={() => apply({ from: '', to: '' })}
            aria-label="Limpar período e mostrar o total"
            className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      </div>

      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label="Selecionar período"
          className="absolute left-0 top-full z-50 mt-2 flex max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-lg sm:flex-row"
        >
          <div className="flex flex-row flex-wrap gap-1 sm:w-36 sm:flex-col sm:flex-nowrap sm:border-r sm:border-border sm:pr-3">
            {presets().map((preset) => {
              const selected = preset.range.from === from && preset.range.to === to
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => apply(preset.range)}
                  className={`rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                    selected ? 'bg-primary/10 font-semibold text-primary' : 'text-foreground hover:bg-muted'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="w-[17.5rem]">
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
                aria-label="Mês anterior"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
              <span className="text-sm font-semibold text-foreground" aria-live="polite">
                {monthTitle(view)}
              </span>
              <button
                type="button"
                onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
                aria-label="Próximo mês"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-y-1" onMouseLeave={() => setHover('')}>
              {WEEKDAYS.map((label, index) => (
                <span key={index} className="flex h-7 items-center justify-center text-[11px] font-medium text-muted-foreground" aria-hidden>
                  {label}
                </span>
              ))}
              {cells.map((key, index) => {
                if (!key) return <span key={`blank-${index}`} />
                const isStart = key === shownFrom
                const isEnd = key === shownTo
                const inRange = shownFrom !== '' && shownTo !== '' && key > shownFrom && key < shownTo
                const endpoint = isStart || isEnd
                const band = inRange
                  ? 'bg-primary/10'
                  : shownFrom && shownTo && shownFrom !== shownTo && isStart
                    ? 'rounded-l-md bg-primary/10'
                    : shownFrom && shownTo && shownFrom !== shownTo && isEnd
                      ? 'rounded-r-md bg-primary/10'
                      : ''
                const date = fromKey(key)
                return (
                  <div key={key} className={`flex justify-center ${band}`}>
                    <button
                      type="button"
                      onClick={() => pick(key)}
                      onMouseEnter={() => anchor && setHover(key)}
                      onFocus={() => anchor && setHover(key)}
                      aria-label={`${WEEKDAY_NAMES[date.getDay()]}, ${formatKey(key)}`}
                      aria-pressed={endpoint}
                      className={`h-8 w-8 rounded-md text-xs transition-colors ${
                        endpoint
                          ? 'bg-primary font-semibold text-primary-foreground'
                          : `text-foreground hover:bg-muted ${key === todayKey ? 'font-semibold text-primary' : ''}`
                      }`}
                    >
                      {date.getDate()}
                    </button>
                  </div>
                )
              })}
            </div>

            <p className="mt-2 text-[11px] text-muted-foreground" aria-live="polite">
              {anchor ? 'Agora clique no dia final.' : 'Clique no dia inicial e depois no final. Clique duas vezes no mesmo dia para um único dia.'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
