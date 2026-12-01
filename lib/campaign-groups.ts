import type { VirtusCampaign } from '@/lib/virtus-funnels'

const NAME_SEPARATOR = /\.(?:\s|$)|\|/
const KEY_SEPARATOR = ','
const MAX_KEYS = 25

export function campaignBaseName(name: string) {
  const clean = (value: string) => value.replace(/\s+/g, ' ').trim()
  return clean(name.split(NAME_SEPARATOR)[0] ?? '') || clean(name)
}

export function campaignGroupKey(name: string) {
  return campaignBaseName(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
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

function mergeCampaigns(members: VirtusCampaign[]): VirtusCampaign {
  const total = (pick: (campaign: VirtusCampaign) => number) => members.reduce((sum, campaign) => sum + pick(campaign), 0)
  const spends = members.map((campaign) => campaign.investimento).filter((value): value is number => value !== null)
  const investimento = spends.length > 0 ? spends.reduce((sum, value) => sum + value, 0) : null
  const atendimentos = total((campaign) => campaign.atendimentos)
  const conversations = members.map((campaign) => campaign.conversasIniciadas).filter((value): value is number => value !== null)

  return {
    chave: joinCampaignKeys(members.map((campaign) => campaign.chave).filter((key): key is string => key !== null)),
    nome: campaignGroupLabel(members[0].nome),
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

export function groupCampaigns(campaigns: VirtusCampaign[]): VirtusCampaign[] {
  const unattributed = campaigns.filter((campaign) => campaign.chave === null)
  const groups = new Map<string, VirtusCampaign[]>()

  for (const campaign of campaigns) {
    if (campaign.chave === null) continue
    const key = campaignGroupKey(campaign.nome)
    const members = groups.get(key)
    if (members) members.push(campaign)
    else groups.set(key, [campaign])
  }

  const merged = [...groups.values()].map(mergeCampaigns)
  return [...merged, ...unattributed].sort((a, b) => b.atendimentos - a.atendimentos)
}
