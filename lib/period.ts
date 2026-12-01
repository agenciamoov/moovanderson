export type Period = { from: string; to: string }

const pad = (n: number) => String(n).padStart(2, '0')

export const toKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const fromKey = (key: string) => {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function currentMonthPeriod(): Period {
  const today = new Date()
  return {
    from: toKey(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: toKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
  }
}

export const isAllTime = ({ from, to }: Period) => !from && !to

export const samePeriod = (a: Period, b: Period) => a.from === b.from && a.to === b.to

// Meses (índice 0-11) tocados pelo período. Período aberto devolve lista vazia.
export function periodMonthIndexes({ from, to }: Period): number[] {
  if (!from && !to) return []
  const start = fromKey(from || to)
  const end = fromKey(to || from)
  const months = new Set<number>()
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
  while (cursor <= end && months.size < 12) {
    months.add(cursor.getMonth())
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return Array.from(months)
}

// Chaves "YYYY-MM" tocadas pelo período.
export function periodMonthKeys({ from, to }: Period): string[] {
  if (!from && !to) return []
  const start = fromKey(from || to)
  const end = fromKey(to || from)
  const keys: string[] = []
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
  while (cursor <= end && keys.length < 60) {
    keys.push(`${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}`)
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return keys
}

// Se o período cobre exatamente um mês inteiro, devolve a chave "YYYY-MM".
export function fullMonthKey({ from, to }: Period): string | null {
  if (!from || !to) return null
  const start = fromKey(from)
  const end = fromKey(to)
  const sameMonth = start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()
  const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate()
  if (!sameMonth || start.getDate() !== 1 || end.getDate() !== lastDay) return null
  return `${start.getFullYear()}-${pad(start.getMonth() + 1)}`
}

// Período imediatamente anterior: mês fechado compara com o mês anterior; intervalos comparam com o mesmo número de dias.
export function previousPeriod(period: Period): Period | null {
  const { from, to } = period
  if (!from || !to) return null
  const month = fullMonthKey(period)
  const start = fromKey(from)
  if (month) {
    return {
      from: toKey(new Date(start.getFullYear(), start.getMonth() - 1, 1)),
      to: toKey(new Date(start.getFullYear(), start.getMonth(), 0)),
    }
  }
  const end = fromKey(to)
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
  return {
    from: toKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() - days)),
    to: toKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1)),
  }
}

// Mês "YYYY-MM" em que o gráfico mensal deve terminar: o último mês do período, ou o mês atual quando não há período.
export function anchorMonthKey({ from, to }: Period): string {
  const key = to || from
  return key ? key.slice(0, 7) : toKey(new Date()).slice(0, 7)
}

export function periodShortLabel(period: Period) {
  const month = fullMonthKey(period)
  if (month) {
    const label = fromKey(`${month}-01`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
  const format = (key: string) => key.split('-').reverse().slice(0, 2).join('/')
  return period.from && period.to ? `${format(period.from)}–${format(period.to)}` : 'Período'
}

export function periodLabel(period: Period) {
  const { from, to } = period
  if (!from && !to) return 'todo o período'
  const month = fullMonthKey(period)
  if (month) {
    const label = fromKey(`${month}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    return label
  }
  const format = (key: string) => key.split('-').reverse().join('/')
  if (from && to) return from === to ? format(from) : `${format(from)} a ${format(to)}`
  return from ? `a partir de ${format(from)}` : `até ${format(to)}`
}

// Itens abertos acompanham o período até serem concluídos; os demais ficam no período em que foram criados.
export function taskInPeriod(createdAt: number, finished: boolean, { from, to }: Period) {
  if (!from && !to) return true
  const start = from ? fromKey(from).getTime() : -Infinity
  const end = to ? fromKey(to).getTime() + 86_400_000 : Infinity
  if (createdAt >= end) return false
  return finished ? createdAt >= start : true
}
