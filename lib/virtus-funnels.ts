export type VirtusFunnelStage = {
  id: string | number
  nome: string
  leads: number
  parados: number
  diasMedios: number | null
}

export type VirtusFunnel = {
  id: string | number
  nome: string
  etapas: VirtusFunnelStage[]
  total: number
}

export type VirtusDestination = {
  criados: number
  abertos: number
  visitasAgendadas: number
  ganhos: number
  perdidos: number
  desqualificados: number
  valorGanho: number
}

export type VirtusLossReason = {
  nome: string
  quantidade: number
}

export type VirtusCampaign = {
  chave: string | null
  nome: string
  atendimentos: number
  ganhos: number
  perdidos: number
  desqualificados: number
  emAberto: number
  valorVendido: number
  investimento: number | null
  custoPorAtendimento: number | null
  conversasIniciadas: number | null
  variacoes?: number
}

export type VirtusLossCampaignRow = {
  chave: string | null
  nome: string
  perdidos: number
  desqualificados: number | null
  porMotivo: Record<string, number>
}

export type VirtusLossBreakdown = {
  motivos: VirtusLossReason[]
  campanhas: VirtusLossCampaignRow[]
  totalPerdidos: number
  totalDesqualificados: number
  periodo: { inicio: string; fim: string }
  atualizadoEm: string
  erro?: string
}

export type FunnelFilterState = {
  campanha: string
  de: string
  ate: string
}

export type VirtusFunnelsResponse = {
  funis: VirtusFunnel[]
  destino: VirtusDestination
  motivosPerda: VirtusLossReason[]
  campanhas: VirtusCampaign[]
  avisos: string[]
  filtros: FunnelFilterState
  atualizadoEm: string
  erro?: string
}
