import type { VirtusCampaign } from '@/lib/virtus-funnels'

const NAME_SEPARATOR = /\.(?:\s|$)|\|/
const KEY_SEPARATOR = ','
const MAX_KEYS = 25

export type AdGroup = { key: string; label: string }
export type AdEntry = { ad: VirtusCampaign; campaignName: string | null }

function fold(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function campaignBaseName(name: string) {
  const clean = (value: string) => value.replace(/\s+/g, ' ').trim()
  return clean(name.split(NAME_SEPARATOR)[0] ?? '') || clean(name)
}

export function campaignGroupKey(name: string) {
  return fold(campaignBaseName(name))
}

export function campaignGroupLabel(name: string) {
  const base = campaignBaseName(name)
  if (base !== base.toUpperCase()) return base
  return base
    .toLocaleLowerCase('pt-BR')
    .replace(/(^|\s)(\S)/gu, (_match, space: string, letter: string) => `${space}${letter.toLocaleUpperCase('pt-BR')}`)
}

export function joinCampaignKeys(keys: string[]) {
  return [...new Set(keys)].sort().join(KEY_SEPARATOR)
}

export function splitCampaignKeys(value: string) {
  return [...new Set(value.split(KEY_SEPARATOR).map((key) => key.trim()).filter(Boolean))].slice(0, MAX_KEYS)
}

// Regras de agrupamento: Nova Torres e Morada da Lagoa ficam separados; o criativo
// "V1 | CBN" entra junto com as campanhas de loteamento; campanhas de imóveis ficam juntas.
export function adGroup(adName: string, campaignName: string | null): AdGroup {
  const ad = fold(adName)
  const campaign = fold(campaignName ?? '')

  if (/nova\s+(torres|terra)/.test(ad)) return { key: 'nova-torres', label: 'Nova Torres' }
  if (ad.includes('morada da lagoa')) return { key: 'morada-da-lagoa', label: 'Morada da Lagoa' }
  if (/\bv1\s*\|\s*cbn\b/.test(ad) || campaign.includes('loteamento')) return { key: 'loteamento', label: 'Loteamento' }
  if (campaign.includes('imoveis')) return { key: 'imoveis', label: 'Imóveis' }

  const base = campaignName && campaignName.trim() ? campaignName : adName
  return { key: campaignGroupKey(base), label: campaignGroupLabel(base) }
}

function mergeAds(label: string, members: VirtusCampaign[]): VirtusCampaign {
  const total = (pick: (campaign: VirtusCampaign) => number) => members.reduce((sum, campaign) => sum + pick(campaign), 0)
  const spends = members.map((campaign) => campaign.investimento).filter((value): value is number => value !== null)
  const investimento = spends.length > 0 ? spends.reduce((sum, value) => sum + value, 0) : null
  const atendimentos = total((campaign) => campaign.atendimentos)
  const conversations = members.map((campaign) => campaign.conversasIniciadas).filter((value): value is number => value !== null)

  return {
    chave: joinCampaignKeys(members.map((campaign) => campaign.chave).filter((key): key is string => key !== null)),
    nome: label,
    atendimentos,
    ganhos: total((campaign) => campaign.ganhos),
    perdidos: total((campaign) => campaign.perdidos),
    desqualificados: total((campaign) => campaign.desqualificados),
    emAberto: total((campaign) => campaign.emAberto),
    valorVendido: total((campaign) => campaign.valorVendido),
    investimento,
    custoPorAtendimento: investimento !== null && atendimentos > 0 ? investimento / atendimentos : null,
    conversasIniciadas: conversations.length > 0 ? conversations.reduce((sum, value) => sum + value, 0) : null,
    variacoes: members.length,
  }
}

export function groupAds(entries: AdEntry[], unattributed: VirtusCampaign[] = []): VirtusCampaign[] {
  const groups = new Map<string, { label: string; members: VirtusCampaign[] }>()

  for (const { ad, campaignName } of entries) {
    const group = adGroup(ad.nome, campaignName)
    const bucket = groups.get(group.key)
    if (bucket) bucket.members.push(ad)
    else groups.set(group.key, { label: group.label, members: [ad] })
  }

  const merged = [...groups.values()].map((group) => mergeAds(group.label, group.members))
  return [...merged, ...unattributed].sort((a, b) => b.atendimentos - a.atendimentos)
}
