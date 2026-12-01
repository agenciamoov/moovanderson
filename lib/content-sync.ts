'use client'

export type DashboardProfile = 'guilherme'

export type SavedContent = { id: string; title: string; type: string; date?: string; month?: number; day?: number; owner: string; platform?: string; content?: string; caption?: string; canvaLink?: string; idea?: string; observation?: string; status?: string }
export type WeeklyCampaignMetric = { id: string; startDate: string; endDate: string; investment: string; messages: string; frequency: string }
export type CampaignCreative = { id: string; name: string; url: string; type: 'image' | 'video'; size: number }
export type CampaignRecord = { id: number; week: string; name: string; platform?: string; targeting?: string; status?: 'active' | 'paused'; value: string; leads: string; visits?: string; gained: string; weeklyMetrics?: WeeklyCampaignMetric[]; creatives?: CampaignCreative[]; seriesId?: string | null; endedFrom?: number | null }

let contentStorageKey = 'dashboard-saved-content'
let campaignStorageKey = 'dashboard-campaigns'
let deletedContentStorageKey = 'dashboard-deleted-content'
const deletedByProfile = new Map<DashboardProfile, Set<string>>()

export function setContentTenant() {
  contentStorageKey = 'dashboard-saved-content'
  campaignStorageKey = 'dashboard-campaigns'
  deletedContentStorageKey = 'dashboard-deleted-content'
  deletedByProfile.clear()
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try { return JSON.parse(window.localStorage.getItem(key) ?? '') as T } catch { return fallback }
}
function notify(name: string, detail: object) { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(name, { detail })) }
function localContent(): Record<DashboardProfile, SavedContent[]> { return readJson(contentStorageKey, {} as Record<DashboardProfile, SavedContent[]>) }

export function getSavedContent(profile: DashboardProfile) { return localContent()[profile] ?? [] }
export function getDeletedContent(profile: DashboardProfile) {
  if (!deletedByProfile.has(profile)) {
    const stored = readJson<Record<DashboardProfile, string[]>>(deletedContentStorageKey, {} as Record<DashboardProfile, string[]>)
    deletedByProfile.set(profile, new Set(stored[profile] ?? []))
  }
  return deletedByProfile.get(profile)!
}
export function markContentDeleted(profile: DashboardProfile, title: string) {
  const deleted = getDeletedContent(profile)
  deleted.add(title)
  if (typeof window !== 'undefined') {
    const stored = readJson<Record<DashboardProfile, string[]>>(deletedContentStorageKey, {} as Record<DashboardProfile, string[]>)
    stored[profile] = Array.from(deleted)
    window.localStorage.setItem(deletedContentStorageKey, JSON.stringify(stored))
  }
  return deleted
}
export function isContentDeleted(profile: DashboardProfile, title: string) { return getDeletedContent(profile).has(title) }

export function hydrateRemoteContent(profile: DashboardProfile) {
  if (typeof window === 'undefined') return
  Promise.all([
    fetch(`/api/dashboard-content?profile=${profile}`, { cache: 'no-store' }),
    fetch(`/api/dashboard-content?profile=${profile}&resource=deleted-content`, { cache: 'no-store' }),
  ]).then(async ([response, deletedResponse]) => {
    if (!response.ok || !deletedResponse.ok) return
    const rows = await response.json() as SavedContent[]
    const serverDeletedTitles = await deletedResponse.json() as string[]
    const deleted = getDeletedContent(profile)
    for (const row of rows) deleted.delete(row.title)
    for (const title of serverDeletedTitles) deleted.add(title)
    const deletedStored = readJson<Record<DashboardProfile, string[]>>(deletedContentStorageKey, {} as Record<DashboardProfile, string[]>)
    deletedStored[profile] = Array.from(deleted)
    window.localStorage.setItem(deletedContentStorageKey, JSON.stringify(deletedStored))
    const localRows = localContent()[profile] ?? []
    const remoteByTitle = new Map(rows.map((row) => [row.title, row]))
    const localOnly = localRows.filter((row) => !remoteByTitle.has(row.title) && !deleted.has(row.title))
    for (const item of localOnly) {
      const syncResponse = await fetch('/api/dashboard-content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...item, profile }) })
      if (syncResponse.ok) remoteByTitle.set(item.title, item)
    }
    const visibleRows = Array.from(remoteByTitle.values()).filter((row) => !deleted.has(row.title))
    const stored = localContent(); stored[profile] = visibleRows; window.localStorage.setItem(contentStorageKey, JSON.stringify(stored))
    notify('content-data-updated', { profile })
  }).catch(() => undefined)
}

export function saveContent(profile: DashboardProfile, content: SavedContent) {
  const stored = localContent(); stored[profile] = [...(stored[profile] ?? []).filter((item) => item.id !== content.id && item.title !== content.title), content]
  const deleted = getDeletedContent(profile)
  deleted.delete(content.title)
  const deletedStored = readJson<Record<DashboardProfile, string[]>>(deletedContentStorageKey, {} as Record<DashboardProfile, string[]>)
  deletedStored[profile] = Array.from(deleted)
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(contentStorageKey, JSON.stringify(stored))
    window.localStorage.setItem(deletedContentStorageKey, JSON.stringify(deletedStored))
    notify('content-data-updated', { profile })
  }
  void fetch('/api/dashboard-content', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...content, profile, allowRestore: true }) }).then((response) => { if (response.ok) hydrateRemoteContent(profile) }).catch(() => undefined)
}

export function removeContent(profile: DashboardProfile, title: string) {
  const stored = localContent(); stored[profile] = (stored[profile] ?? []).filter((item) => item.title !== title)
  getDeletedContent(profile).add(title)
  if (typeof window !== 'undefined') { window.localStorage.setItem(contentStorageKey, JSON.stringify(stored)); notify('content-data-updated', { profile, action: 'removed', title }) }
  void fetch('/api/dashboard-content', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile, title }) }).then((response) => { if (response.ok) hydrateRemoteContent(profile) }).catch(() => undefined)
}

function localCampaigns(): Record<DashboardProfile, Record<number, CampaignRecord[]>> { return readJson(campaignStorageKey, {} as Record<DashboardProfile, Record<number, CampaignRecord[]>>) }
const parseWeeklyMoney = (value: string) => Number(String(value ?? '').replaceAll('.', '').replace(',', '.')) || 0

function withWeeklyTotals(campaign: CampaignRecord): CampaignRecord {
  const rows = campaign.weeklyMetrics ?? []
  if (!rows.some((row) => row.investment || row.messages)) return campaign
  const investment = rows.reduce((sum, row) => sum + parseWeeklyMoney(row.investment), 0)
  const messages = rows.reduce((sum, row) => sum + (Number(row.messages) || 0), 0)
  return {
    ...campaign,
    value: investment.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    leads: String(messages),
  }
}

export function normalizeCampaigns(campaigns: Record<number, CampaignRecord[]>) {
  return Object.fromEntries(Object.entries(campaigns).map(([month, items]) => [month, items.map(withWeeklyTotals)])) as Record<number, CampaignRecord[]>
}

const seriesOf = (campaign: CampaignRecord) => campaign.seriesId || String(campaign.id)
const legacyKey = (campaign: CampaignRecord) => `${campaign.name.trim().toLowerCase()}|${campaign.platform ?? ''}`

function carriedCampaignId(series: string, monthIndex: number) {
  const numeric = Number(series)
  if (Number.isSafeInteger(numeric) && numeric > 0 && Number.isSafeInteger(numeric * 100 + monthIndex)) return numeric * 100 + monthIndex
  let hash = 0
  for (const char of `${series}:${monthIndex}`) hash = (hash * 31 + char.charCodeAt(0)) % 8_000_000_000_000
  return hash + 1_000_000_000_000
}

const campaignRichness = (campaign: CampaignRecord) =>
  (campaign.weeklyMetrics?.length ?? 0) * 1000 + (campaign.creatives?.length ?? 0) * 100 + (parseWeeklyMoney(campaign.value) > 0 ? 10 : 0) + (Number(campaign.leads) > 0 ? 1 : 0)

export function dedupeCampaigns(campaigns: Record<number, CampaignRecord[]>) {
  const next: Record<number, CampaignRecord[]> = {}
  const dropped: CampaignRecord[] = []
  for (const [monthKey, items] of Object.entries(campaigns)) {
    const best = new Map<string, CampaignRecord>()
    for (const item of items) {
      if (!item.seriesId) continue
      const current = best.get(item.seriesId)
      if (!current || campaignRichness(item) > campaignRichness(current) || (campaignRichness(item) === campaignRichness(current) && Number(item.id) < Number(current.id))) best.set(item.seriesId, item)
    }
    next[Number(monthKey)] = items.filter((item) => {
      if (!item.seriesId || best.get(item.seriesId) === item) return true
      dropped.push(item)
      return false
    })
  }
  return { next, dropped }
}

export function carryCampaignsForward(campaigns: Record<number, CampaignRecord[]>, monthIndex: number) {
  const previous = (campaigns[monthIndex - 1] ?? []).filter((item) => item.endedFrom == null || item.endedFrom > monthIndex)
  if (monthIndex < 1 || !previous.length) return null
  const current = [...(campaigns[monthIndex] ?? [])]
  const claimed = new Set<number | string>()
  const handledSeries = new Set<string>()
  const created: CampaignRecord[] = []
  for (const source of previous) {
    const series = seriesOf(source)
    if (handledSeries.has(series)) continue
    handledSeries.add(series)
    const match = current.find((item) => !claimed.has(item.id) && (seriesOf(item) === series || (!source.seriesId && !item.seriesId && legacyKey(item) === legacyKey(source))))
    if (match) { claimed.add(match.id); continue }
    created.push({
      ...source,
      id: carriedCampaignId(series, monthIndex),
      seriesId: series,
      endedFrom: null,
      value: '0,00',
      leads: '0',
      visits: '0',
      gained: '0',
      weeklyMetrics: [],
    })
  }
  return created.length ? { ...campaigns, [monthIndex]: [...current, ...created] } : null
}

export function removeCampaignSeries(campaigns: Record<number, CampaignRecord[]>, campaign: CampaignRecord, monthIndex: number) {
  const series = seriesOf(campaign)
  const removed: CampaignRecord[] = []
  const next: Record<number, CampaignRecord[]> = {}
  for (const [monthKey, items] of Object.entries(campaigns)) {
    const month = Number(monthKey)
    next[month] = items.filter((item) => {
      const shouldRemove = month === monthIndex ? item.id === campaign.id : month > monthIndex && item.seriesId === series
      if (shouldRemove) removed.push(item)
      return !shouldRemove
    })
  }
  const source = (next[monthIndex - 1] ?? []).find((item) => item.endedFrom == null && (seriesOf(item) === series || (!item.seriesId && !campaign.seriesId && legacyKey(item) === legacyKey(campaign))))
  if (source) next[monthIndex - 1] = next[monthIndex - 1].map((item) => item === source ? { ...item, endedFrom: monthIndex } : item)
  return { next, removed }
}

export function getCampaigns(profile: DashboardProfile) { return normalizeCampaigns(localCampaigns()[profile] ?? {}) }
export function saveCampaigns(profile: DashboardProfile, rawCampaigns: Record<number, CampaignRecord[]>) {
  const campaigns = normalizeCampaigns(rawCampaigns)
  const stored = localCampaigns(); stored[profile] = campaigns
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(campaignStorageKey, JSON.stringify(stored))
    notify('campaign-data-updated', { profile })
    void fetch('/api/dashboard-content', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile, campaigns }) }).catch(() => undefined)
  }
}

export async function removeCampaign(profile: DashboardProfile, campaignId: number | string, campaigns: Record<number, CampaignRecord[]>) {
  const stored = localCampaigns(); stored[profile] = campaigns
  if (typeof window === 'undefined') return
  window.localStorage.setItem(campaignStorageKey, JSON.stringify(stored))
  notify('campaign-data-updated', { profile })
  try {
    const response = await fetch('/api/dashboard-content', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile, campaignId }) })
    if (!response.ok) throw new Error('delete failed')
  } catch (error) {
    console.error('Não foi possível excluir a campanha', error)
  }
}

export async function hydrateRemoteCampaigns(profile: DashboardProfile) {
  if (typeof window === 'undefined') return {}
  try {
    const response = await fetch(`/api/dashboard-content?profile=${profile}&resource=campaigns`, { cache: 'no-store' })
    if (!response.ok) return {}
    const campaigns = await response.json() as Record<number, CampaignRecord[]>
    const stored = localCampaigns()
    const localCampaignsForProfile = stored[profile] ?? {}
    const merged: Record<number, CampaignRecord[]> = normalizeCampaigns({ ...campaigns })
    const remoteIds = new Set(Object.values(campaigns).flat().map((item) => String(item.id)))
    for (const [month, items] of Object.entries(localCampaignsForProfile)) {
      const localOnly = items.filter((item) => !remoteIds.has(String(item.id)))
      if (localOnly.length) merged[Number(month)] = [...(merged[Number(month)] ?? []), ...localOnly]
    }
    const { next: deduped, dropped } = dedupeCampaigns(merged)
    await Promise.all(dropped.map((item) => fetch('/api/dashboard-content', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile, campaignId: item.id }) }).catch(() => undefined)))
    let visible = deduped
    if (Object.values(deduped).some((items) => items.length > 0)) {
      const saved = await fetch('/api/dashboard-content', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile, campaigns: deduped }) })
      const { skipped = [] } = saved.ok ? await saved.json().catch(() => ({})) as { skipped?: string[] } : {}
      if (skipped.length) {
        const excluded = new Set(skipped.map(String))
        visible = Object.fromEntries(Object.entries(deduped).map(([month, items]) => [month, items.filter((item) => !excluded.has(String(item.id)))])) as Record<number, CampaignRecord[]>
      }
    }
    stored[profile] = visible
    window.localStorage.setItem(campaignStorageKey, JSON.stringify(stored))
    notify('campaign-data-updated', { profile })
    return visible
  } catch {
    return {}
  }
}
