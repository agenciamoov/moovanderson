import type { FunnelAnalysis, GroupStat } from '@/lib/funnel-types'
import { formatMoney, formatPercent } from '@/lib/format'

export type Severity = 'critico' | 'atencao' | 'ok'

export type Issue = {
  id: string
  area: 'Comercial' | 'Marketing' | 'Funil'
  severity: Severity
  title: string
  detail: string
  action: string
  impact: number
}

export type StrategicAnswer = {
  question: string
  verdict: string
  severity: Severity
  evidence: string[]
  action: string
}

export type Diagnosis = {
  answers: StrategicAnswer[]
  issues: Issue[]
  campaignsToAdjust: { name: string; reason: string }[]
  creativeTests: { title: string; reason: string }[]
  costs: { investment: number; costPerLead: number | null; costPerQualified: number | null; costPerSale: number | null }
}

const MIN_SAMPLE = 5
export const LOSS_ACTIONS: Record<string, { title: string; action: string }> = {
  'sem retorno': {
    title: 'Leads somem depois do primeiro contato',
    action: 'Criar cadência de follow-up (WhatsApp no mesmo dia, 48h e 5 dias) e responder o lead novo em até 15 minutos.',
  },
  'orçamento insuficiente': {
    title: 'Leads chegam sem capacidade de compra',
    action: 'Incluir pergunta de faixa de entrada/valor no formulário do anúncio e ajustar o público e a promessa do criativo.',
  },
  'desistiu de fazer/comprar': {
    title: 'Leads desistem durante a negociação',
    action: 'Revisar o roteiro de atendimento, reforçar prova social e acompanhar de perto quem já visitou o imóvel.',
  },
  'fechou com outro': {
    title: 'Concorrência está fechando antes de nós',
    action: 'Acelerar a proposta após a visita e destacar diferenciais frente ao concorrente no follow-up.',
  },
  'clicou sem querer': {
    title: 'Anúncios geram cliques sem intenção',
    action: 'Testar criativos com a oferta mais explícita e tornar o formulário mais qualificador.',
  },
  'meu serviço não atende': {
    title: 'Leads fora do perfil do produto',
    action: 'Deixar claro no anúncio o que é oferecido (tipo de imóvel, região, valores) para filtrar antes do clique.',
  },
}

const rate = (part: number, total: number) => (total ? part / total : null)

function rankGroups(groups: GroupStat[]) {
  return groups
    .filter((group) => group.leads >= MIN_SAMPLE)
    .map((group) => ({ group, quality: (group.qualified + group.visits + group.won * 3) / group.leads }))
    .sort((a, b) => b.quality - a.quality)
}

export function buildDiagnosis(data: FunnelAnalysis, investment: number): Diagnosis {
  const { totals, stages, attention } = data
  const entry = stages[0]?.reached ?? totals.leads
  const qualifiedStage = stages.find((stage) => stage.name === data.qualifiedStageName)
  const qualifiedRate = qualifiedStage ? rate(qualifiedStage.reached, entry) : null
  const lostRate = rate(totals.lost, totals.leads)

  const dropStage = stages
    .filter((stage) => !stage.optional && stage.conversionFromPrev !== null && stage.reached + stage.droppedFromPrev >= 10)
    .sort((a, b) => (a.conversionFromPrev ?? 1) - (b.conversionFromPrev ?? 1))[0]
  const lostStage = data.lostByStage.find((item) => !item.name.startsWith('Etapa não'))
  const topReason = data.lossReasons.find((reason) => reason.name !== 'Sem motivo informado')
  const stalledStage = [...stages].sort((a, b) => b.stalledOver7 - a.stalledOver7)[0]

  const issues: Issue[] = []
  if (attention.summary.total > 0) {
    const critical = attention.leads.filter((lead) => lead.severity === 'alta').length
    issues.push({
      id: 'attention',
      area: 'Comercial',
      severity: critical > 5 ? 'critico' : 'atencao',
      title: `${attention.summary.total} leads em andamento precisam de atenção`,
      detail: `${attention.summary.noTask} sem próxima tarefa, ${attention.summary.overdueTask} com tarefa atrasada e ${attention.summary.stalled7} parados há 7 dias ou mais.`,
      action: 'Revisar a lista de leads em risco hoje e agendar uma tarefa com data para cada um.',
      impact: attention.summary.total * 3,
    })
  }
  if (stalledStage && stalledStage.stalledOver7 > 0) {
    issues.push({
      id: 'stalled',
      area: 'Funil',
      severity: stalledStage.stalledOver7 >= 5 ? 'critico' : 'atencao',
      title: `Leads acumulados em "${stalledStage.name}"`,
      detail: `${stalledStage.stalledOver7} de ${stalledStage.count} leads estão há mais de 7 dias na etapa (média de ${Math.round(stalledStage.avgDaysStalled ?? 0)} dias).`,
      action: 'Definir o próximo passo para cada lead da etapa: confirmar visita, remarcar ou encerrar com motivo de perda.',
      impact: stalledStage.stalledOver7 * 4,
    })
  }
  if (dropStage) {
    issues.push({
      id: 'drop',
      area: 'Funil',
      severity: (dropStage.conversionFromPrev ?? 1) < 0.5 ? 'critico' : 'atencao',
      title: `Maior queda de conversão: entrada em "${dropStage.name}"`,
      detail: `Só ${formatPercent(dropStage.conversionFromPrev)} dos leads da etapa anterior chegam aqui (${dropStage.droppedFromPrev} leads ficam pelo caminho).`,
      action: 'Mapear o que acontece entre as duas etapas e padronizar o roteiro de atendimento nesse ponto.',
      impact: dropStage.droppedFromPrev * 2,
    })
  }
  if (topReason && totals.lost > 0) {
    const mapped = LOSS_ACTIONS[topReason.name.toLowerCase()]
    issues.push({
      id: 'loss-reason',
      area: topReason.name.toLowerCase().includes('orçamento') || topReason.name.toLowerCase().includes('clicou') ? 'Marketing' : 'Comercial',
      severity: topReason.count / totals.lost > 0.3 ? 'critico' : 'atencao',
      title: mapped?.title ?? `Principal motivo de perda: ${topReason.name}`,
      detail: `"${topReason.name}" responde por ${topReason.count} das ${totals.lost} perdas (${formatPercent(topReason.count / totals.lost)}).`,
      action: mapped?.action ?? 'Investigar os leads perdidos por este motivo e ajustar a abordagem.',
      impact: topReason.count / 2,
    })
  }

  const campaignsToAdjust = data.sources.campaigns
    .filter((campaign) => campaign.leads >= 3 && campaign.won === 0)
    .map((campaign) => ({
      name: campaign.name,
      reason: `${campaign.leads} leads, ${campaign.qualified} qualificados e nenhuma venda registrada.`,
    }))
  if (campaignsToAdjust.length) {
    issues.push({
      id: 'campaigns',
      area: 'Marketing',
      severity: 'atencao',
      title: `${campaignsToAdjust.length} campanha(s) geram leads, mas não vendas`,
      detail: campaignsToAdjust.map((item) => item.name).join(', '),
      action: 'Revisar público, criativo e formulário dessas campanhas antes de aumentar o investimento.',
      impact: campaignsToAdjust.length * 5,
    })
  }
  issues.sort((a, b) => b.impact - a.impact)

  const costs = {
    investment,
    costPerLead: investment > 0 && totals.leads ? investment / totals.leads : null,
    costPerQualified: investment > 0 && qualifiedStage?.reached ? investment / qualifiedStage.reached : null,
    costPerSale: investment > 0 && totals.won ? investment / totals.won : null,
  }

  const campaignRank = rankGroups(data.sources.campaigns)
  const channelRank = rankGroups(data.sources.channels)
  const useCampaigns = campaignRank.length > 0 && data.sources.trackedCampaignLeads >= totals.leads * 0.2
  const ranking = useCampaigns ? campaignRank : channelRank
  const best = ranking[0]
  const worst = ranking.length > 1 ? ranking[ranking.length - 1] : null

  const q1Severity: Severity = qualifiedRate !== null && qualifiedRate < 0.3 ? 'critico' : qualifiedRate !== null && qualifiedRate < 0.5 ? 'atencao' : 'ok'
  const answers: StrategicAnswer[] = [
    {
      question: 'Estamos gerando leads, mas eles não avançam no funil?',
      severity: q1Severity,
      verdict:
        qualifiedRate === null
          ? 'Não foi possível medir a qualificação nesse pipeline.'
          : q1Severity === 'ok'
            ? `Os leads avançam: ${formatPercent(qualifiedRate)} chegam à etapa "${data.qualifiedStageName}".`
            : `Sim. Apenas ${formatPercent(qualifiedRate)} dos leads chegam à etapa "${data.qualifiedStageName}".`,
      evidence: [
        `${totals.leads} leads no total, ${totals.lost} perdidos (${formatPercent(lostRate)}) e ${totals.won} vendas ganhas.`,
        `Leads criados: ${totals.createdLast30} nos últimos 30 dias contra ${totals.createdPrev30} nos 30 dias anteriores.`,
        ...(attention.summary.stalled7 ? [`${attention.summary.stalled7} leads em andamento estão parados há 7 dias ou mais.`] : []),
      ],
      action:
        q1Severity === 'ok'
          ? 'Manter a operação e focar nas etapas finais do funil.'
          : 'Priorizar a velocidade e a qualidade do primeiro atendimento antes de investir em mais volume de leads.',
    },
    {
      question: 'Qual campanha gera os leads mais qualificados?',
      severity: best ? 'ok' : 'atencao',
      verdict: best
        ? `${best.group.name} tem o melhor desempenho: ${formatPercent(rate(best.group.qualified, best.group.leads))} qualificados e ${best.group.won} venda(s).`
        : 'Ainda não há volume suficiente por campanha ou canal para comparar.',
      evidence: [
        useCampaigns
          ? `Comparação por campanha (utm_campaign), com pelo menos ${MIN_SAMPLE} leads cada.`
          : `Só ${data.sources.trackedCampaignLeads} de ${totals.leads} leads têm campanha rastreada (utm_campaign), então a comparação usa o canal de aquisição.`,
        ...(best ? [`Melhor: ${best.group.name} — ${best.group.leads} leads, ${best.group.qualified} qualificados, ${best.group.visits} visitas.`] : []),
        ...(worst ? [`Pior: ${worst.group.name} — ${best && worst.group.name !== best.group.name ? `${formatPercent(rate(worst.group.qualified, worst.group.leads))} qualificados e ${worst.group.won} venda(s)` : ''}.`] : []),
      ],
      action: useCampaigns
        ? 'Escalar o investimento na melhor campanha e pausar ou revisar as de pior qualificação.'
        : 'Garantir que todos os anúncios enviem utm_campaign e utm_content para o Virtus CRM, para medir campanha e criativo.',
    },
    {
      question: 'Em qual etapa estamos perdendo mais oportunidades?',
      severity: lostStage || dropStage ? 'critico' : 'atencao',
      verdict: lostStage
        ? `"${lostStage.name}" concentra mais perdas registradas (${lostStage.count} leads).`
        : 'O histórico não registrou a etapa de perda da maioria dos leads.',
      evidence: [
        ...(dropStage ? [`Maior queda entre etapas: entrada em "${dropStage.name}" (${formatPercent(dropStage.conversionFromPrev)} de conversão).`] : []),
        ...(topReason ? [`Motivo mais comum: "${topReason.name}" (${topReason.count} leads).`] : []),
        ...(data.lostByStage.find((item) => item.name.startsWith('Etapa não'))
          ? [`${data.lostByStage.find((item) => item.name.startsWith('Etapa não'))!.count} perdas não têm a etapa registrada no histórico.`]
          : []),
      ],
      action: 'Padronizar o motivo de perda e agir na etapa de maior queda com roteiro e cadência de follow-up.',
    },
    {
      question: 'Quanto estamos pagando por uma venda?',
      severity: costs.costPerSale === null ? 'atencao' : 'ok',
      verdict:
        costs.costPerSale !== null
          ? `${formatMoney(costs.costPerSale)} por venda, com ${formatMoney(investment)} investidos e ${totals.won} vendas ganhas.`
          : investment <= 0
            ? 'Nenhum investimento cadastrado na aba Campanhas, por isso não dá para calcular.'
            : 'Ainda não há vendas ganhas para dividir o investimento.',
      evidence: [
        ...(costs.costPerLead !== null ? [`Custo por lead: ${formatMoney(costs.costPerLead)}.`] : []),
        ...(costs.costPerQualified !== null ? [`Custo por lead qualificado: ${formatMoney(costs.costPerQualified)}.`] : []),
        `Valor vendido: ${formatMoney(totals.wonValue)}.`,
      ],
      action: 'Cadastrar o investimento de todas as campanhas na aba Campanhas para manter o custo por venda correto.',
    },
    {
      question: 'O que devemos corrigir primeiro para melhorar o resultado?',
      severity: issues[0]?.severity ?? 'ok',
      verdict: issues[0] ? issues[0].title : 'Nenhum problema relevante foi identificado nos dados atuais.',
      evidence: issues.slice(0, 3).map((issue, index) => `${index + 1}. ${issue.title} — ${issue.detail}`),
      action: issues[0]?.action ?? 'Continuar acompanhando o funil.',
    },
  ]

  const creativeTests: Diagnosis['creativeTests'] = []
  data.lossReasons.slice(0, 3).forEach((reason) => {
    const key = reason.name.toLowerCase()
    if (key === 'orçamento insuficiente')
      creativeTests.push({ title: 'Anúncio com faixa de valor explícita', reason: `${reason.count} leads foram perdidos por orçamento insuficiente.` })
    if (key === 'clicou sem querer' || key === 'meu serviço não atende')
      creativeTests.push({ title: 'Criativo com oferta e perfil do imóvel mais claros', reason: `${reason.count} leads perdidos por "${reason.name}".` })
    if (key === 'sem retorno')
      creativeTests.push({ title: 'Formulário com WhatsApp confirmado e mensagem automática de boas-vindas', reason: `${reason.count} leads não responderam depois do contato.` })
  })
  const bestCreative = rankGroups(data.sources.creatives)[0]
  if (bestCreative) creativeTests.push({ title: `Replicar o formato do criativo "${bestCreative.group.name}"`, reason: `${formatPercent(rate(bestCreative.group.qualified, bestCreative.group.leads))} de leads qualificados.` })

  return { answers, issues, campaignsToAdjust, creativeTests, costs }
}
