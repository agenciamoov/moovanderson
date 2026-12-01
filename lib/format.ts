export const formatMoney = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value)

export const formatNumber = (value: number) => new Intl.NumberFormat('pt-BR').format(value)

export const formatPercent = (value: number | null, digits = 0) =>
  value === null || Number.isNaN(value) ? '—' : `${(value * 100).toFixed(digits).replace('.', ',')}%`

export const formatDays = (value: number | null) =>
  value === null ? '—' : value < 1 ? 'menos de 1 dia' : `${Math.round(value)} ${Math.round(value) === 1 ? 'dia' : 'dias'}`
