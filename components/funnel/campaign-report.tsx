'use client'

import { formatNumber, formatPercent } from '@/lib/format'
import { splitCampaignKeys } from '@/lib/campaign-groups'
import type { VirtusCampaign } from '@/lib/virtus-funnels'

const MIN_CAMPAIGN_VOLUME = 5

function currency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value)
}

function qualifiedLeads(campaign: VirtusCampaign) {
  return Math.max(0, campaign.atendimentos - campaign.desqualificados)
}

function qualificationRate(campaign: VirtusCampaign) {
  return campaign.atendimentos > 0 ? qualifiedLeads(campaign) / campaign.atendimentos : null
}

type CampaignCard = {
  campaign: VirtusCampaign
  badge: string
  tone: 'good' | 'warn' | 'neutral'
  description: string
}

function makeCards(campaigns: VirtusCampaign[]): CampaignCard[] {
  const eligible = campaigns.filter((campaign) => campaign.atendimentos >= MIN_CAMPAIGN_VOLUME)
  const ranked = [...eligible].sort((a, b) => (qualificationRate(b) ?? 0) - (qualificationRate(a) ?? 0))
  const best = ranked[0]
  const lowerQuality = ranked
    .filter((campaign) => campaign.chave !== best?.chave)
    .sort((a, b) => (qualificationRate(a) ?? 0) - (qualificationRate(b) ?? 0) || b.atendimentos - a.atendimentos)[0]
  const noCrm = campaigns
    .filter((campaign) => campaign.atendimentos === 0 && (campaign.conversasIniciadas ?? 0) > 0)
    .sort((a, b) => (b.conversasIniciadas ?? 0) - (a.conversasIniciadas ?? 0))[0]

  const cards: CampaignCard[] = []
  if (best) {
    cards.push({
      campaign: best,
      badge: 'Melhor campanha',
      tone: 'good',
      description: `${formatPercent(qualificationRate(best))} dos leads passaram da triagem. É a campanha com a maior taxa de qualificação no período.`,
    })
  }
  if (lowerQuality) {
    cards.push({
      campaign: lowerQuality,
      badge: (qualificationRate(lowerQuality) ?? 1) < 0.5 ? 'Volume alto, qualidade baixa' : 'Qualidade a acompanhar',
      tone: (qualificationRate(lowerQuality) ?? 1) < 0.5 ? 'warn' : 'neutral',
      description: `${formatNumber(lowerQuality.desqualificados)} de ${formatNumber(lowerQuality.atendimentos)} leads foram desqualificados. Revise público e mensagem do anúncio.`,
    })
  }
  if (noCrm) {
    cards.push({
      campaign: noCrm,
      badge: 'Lead não chega ao CRM',
      tone: 'neutral',
      description: `Gerou conversas no WhatsApp, mas nenhuma virou lead na Virtus. Confira a integração da campanha com o CRM.`,
    })
  }

  if (cards.length < 3) {
    for (const campaign of [...campaigns].sort((a, b) => b.atendimentos - a.atendimentos)) {
      if (cards.some((card) => card.campaign.chave === campaign.chave)) continue
      cards.push({
        campaign,
        badge: 'Em acompanhamento',
        tone: 'neutral',
        description: `${formatNumber(qualifiedLeads(campaign))} de ${formatNumber(campaign.atendimentos)} leads passaram da triagem.`,
      })
      if (cards.length === 3) break
    }
  }

  return cards
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  )
}

export function CampaignReport({ campaigns, selectedCampaign }: { campaigns: VirtusCampaign[]; selectedCampaign: string }) {
  const selectedKeys = splitCampaignKeys(selectedCampaign)
  const visibleCampaigns = selectedKeys.length
    ? campaigns.filter((campaign) => campaign.chave?.split(',').some((key) => selectedKeys.includes(key)))
    : campaigns
  const cards = makeCards(visibleCampaigns)
  const totalInvestment = visibleCampaigns.reduce((sum, campaign) => sum + (campaign.investimento ?? 0), 0)
  const scope = selectedKeys.length > 0 ? visibleCampaigns[0]?.nome : null

  return (
    <section aria-labelledby="campaign-report-title" className="flex flex-col gap-4">
      <div>
        <h2 id="campaign-report-title" className="text-xl font-semibold tracking-tight text-foreground">
          Relatório do funil{scope ? <span className="text-primary"> · {scope}</span> : ''}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Comparativo de qualidade, investimento e avanço das campanhas no período selecionado.
        </p>
      </div>

      <div className="fx-panel flex flex-col rounded-xl border border-border bg-card p-5">
        <h3 className="text-base font-semibold text-foreground">Campanhas lado a lado</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Investimento total em anúncios: <strong className="font-semibold text-foreground">{currency(totalInvestment)}</strong>. Variações de mesmo nome foram somadas.
        </p>

        {cards.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">Nenhuma campanha com dados suficientes no período selecionado.</p>
        ) : (
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            {cards.map(({ campaign, badge, tone, description }) => {
              const qualified = qualifiedLeads(campaign)
              const rate = qualificationRate(campaign)
              const costPerQualified = qualified > 0 && campaign.investimento !== null ? campaign.investimento / qualified : null

              return (
                <article key={campaign.chave ?? campaign.nome} className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-5">
                  <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${tone === 'good' ? 'status-good' : tone === 'warn' ? 'status-warn' : 'bg-muted text-muted-foreground'}`}>
                    {badge}
                  </span>
                  <h4 className="text-base font-semibold text-foreground">{campaign.nome}</h4>
                  <dl className="flex flex-col gap-2">
                    <Metric label="Investimento" value={campaign.investimento === null ? '—' : currency(campaign.investimento)} />
                    <Metric label="Leads no CRM" value={formatNumber(campaign.atendimentos)} />
                    <Metric label="Qualificados" value={`${formatNumber(qualified)}${rate === null ? '' : ` · ${formatPercent(rate)}`}`} />
                    {campaign.atendimentos > 0 && <Metric label="Ainda em aberto" value={formatNumber(campaign.emAberto)} />}
                    {campaign.atendimentos > 0 && <Metric label="Perdidos" value={formatNumber(campaign.perdidos)} />}
                    {campaign.conversasIniciadas !== null && campaign.atendimentos === 0 && (
                      <Metric label="Conversas iniciadas" value={formatNumber(campaign.conversasIniciadas)} />
                    )}
                    {costPerQualified !== null && <Metric label="Custo por qualificado" value={currency(costPerQualified)} />}
                  </dl>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
