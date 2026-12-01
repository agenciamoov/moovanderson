export type BreakdownItem = { name: string; count: number; value: number }

export type StageBreakdown = {
  products: BreakdownItem[]
  channels: BreakdownItem[]
  campaigns: BreakdownItem[]
}

export type StageStat = {
  id: number
  breakdown: StageBreakdown
  name: string
  color?: string
  count: number
  value: number
  reached: number
  optional?: boolean
  conversionFromPrev: number | null
  droppedFromPrev: number
  avgDaysStalled: number | null
  maxDaysStalled: number | null
  stalledOver7: number
  lostHere: number
}

export type LeadAlert = {
  id: number
  name: string
  stageName: string
  daysInStage: number
  reasons: string[]
  price: number
  severity: 'alta' | 'media'
}

export type GroupStat = {
  name: string
  leads: number
  qualified: number
  visits: number
  won: number
  lost: number
  open: number
  value: number
}

export type FunnelAnalysis = {
  pipelineId: number
  accountUrl: string
  fetchedAt: string
  totals: {
    leads: number
    open: number
    won: number
    lost: number
    openValue: number
    wonValue: number
    winRate: number | null
    avgCycleDays: number | null
    createdLast30: number
    createdPrev30: number
  }
  stages: StageStat[]
  qualifiedStageName: string | null
  visitStageName: string | null
  attention: {
    summary: { noTask: number; overdueTask: number; stalled7: number; newUntouched: number; total: number }
    leads: LeadAlert[]
  }
  lossReasons: { name: string; count: number }[]
  lostByStage: { name: string; count: number }[]
  sources: {
    channels: GroupStat[]
    campaigns: GroupStat[]
    creatives: GroupStat[]
    products: GroupStat[]
    trackedCampaignLeads: number
  }
  history: { eventsAnalyzed: number; truncated: boolean; leadsWithoutHistory: number }
  filters: {
    products: { name: string; count: number }[]
    campaigns: { name: string; count: number }[]
    applied: { product: string | null; campaign: string | null; from: string | null; to: string | null }
    totalLeads: number
  }
}
