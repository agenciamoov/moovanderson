'use client'

import { AlertOctagon, Info, Layers, Megaphone } from 'lucide-react'
import { LossReasonsBlock } from '@/components/funnel/loss-reasons-block'
import { formatMoney, formatNumber, formatPercent } from '@/lib/format'
import type { VirtusCampaign, VirtusFunnelsResponse } from '@/lib/virtus-funnels'

const MIN_CAMPAIGN_VOLUME = 5

const delay = (value: number) => ({ '--d': `${value}ms` }) as React.CSSProperties

function lossesOf(campaign: VirtusCampaign) {
  return campaign.perdidos + campaign.desqualificados
}

function InsightCard({
  icon: Icon,
  label,
  title,
  detail,
  index,
}: {
  icon: typeof AlertOctagon
  label: string
  title: string
  detail: string
  index: number
}) {
  return (
    <div className="fx-panel fx-rise flex gap-4 rounded-xl border border-border bg-card p-5" style={delay(index * 70)}>
      <span className="status-bad flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-pretty text-base font-semibold leading-snug text-foreground">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
      </div>
    </div>
  )
}

function Panel({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="fx-panel flex flex-col rounded-xl border border-border bg-card p-5">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-5 flex flex-1 flex-col">{children}</div>
    </section>
  )
}

function DestinationPanel({ data }: { data: VirtusFunnelsResponse }) {
  const { criados, ganhos, abertos, perdidos, desqualificados } = data.destino
  const segments = [
    { label: 'Ganhos', value: ganhos, color: 'bg-(--status-good)' },
    { label: 'Em aberto', value: abertos, color: 'bg-primary' },
    { label: 'Perdidos', value: perdidos, color: 'bg-(--status-bad)' },
    { label: 'Desqualificados', value: desqualificados, color: 'bg-muted-foreground/60' },
  ]

  return (
    <Panel title="Destino dos leads" description="Para onde foram os leads recebidos na seleção atual.">
      {criados === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum lead na seleção atual.</p>
      ) : (
        <>
          <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Distribuição dos leads por destino">
            {segments.map((segment) =>
              segment.value > 0 ? (
                <span
                  key={segment.label}
                  className={`fx-grow ${segment.color}`}
                  style={{ width: `${(segment.value / criados) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <ul className="mt-5 flex flex-1 flex-col justify-between divide-y divide-border">
            {segments.map((segment) => (
              <li key={segment.label} className="flex flex-1 items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                <span className="flex items-center gap-2.5 text-foreground">
                  <span className={`h-3 w-3 rounded-sm ${segment.color}`} aria-hidden />
                  {segment.label}
                </span>
                <span className="flex items-baseline gap-2 tabular-nums">
                  <strong className="text-2xl font-semibold text-foreground">{formatNumber(segment.value)}</strong>
                  <span className="w-10 text-right text-muted-foreground">{formatPercent(segment.value / criados)}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  )
}

function CampaignLossTable({
  data,
  selected,
  onSelect,
}: {
  data: VirtusFunnelsResponse
  selected: string
  onSelect: (key: string) => void
}) {
  const rows = data.campanhas
    .filter((campaign) => campaign.atendimentos > 0 && (!selected || campaign.chave === selected))
    .sort((a, b) => lossesOf(b) - lossesOf(a))

  return (
    <Panel
      title={selected ? 'Perda da campanha filtrada' : 'Perda por campanha'}
      description={
        selected
          ? 'Atendimentos gerados pela campanha filtrada e quantos deles se perderam. Clique no nome para remover o filtro.'
          : 'Atendimentos gerados por cada campanha e quantos deles se perderam pelo caminho. Clique em uma campanha para filtrar toda a análise.'
      }
    >
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma campanha com atendimentos no período.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="pb-2 pr-4 font-medium">Campanha</th>
                <th scope="col" className="pb-2 pr-4 text-right font-medium">Atend.</th>
                <th scope="col" className="pb-2 pr-4 text-right font-medium">Ganhos</th>
                <th scope="col" className="pb-2 pr-4 text-right font-medium">Perdidos</th>
                <th scope="col" className="pb-2 pr-4 text-right font-medium">Desqual.</th>
                <th scope="col" className="pb-2 pr-4 font-medium">Taxa de perda</th>
                <th scope="col" className="pb-2 pr-4 text-right font-medium">Investido</th>
                <th scope="col" className="pb-2 text-right font-medium">Custo/atend.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((campaign) => {
                const rate = lossesOf(campaign) / campaign.atendimentos
                const isSelected = campaign.chave !== null && campaign.chave === selected
                return (
                  <tr key={campaign.chave ?? 'sem-campanha'} className={`border-b border-border last:border-0 ${isSelected ? 'bg-primary/5' : ''}`}>
                    <td className="max-w-[260px] py-3 pr-4">
                      {campaign.chave ? (
                        <button
                          type="button"
                          onClick={() => onSelect(isSelected ? '' : (campaign.chave ?? ''))}
                          aria-pressed={isSelected}
                          className="block max-w-full truncate text-left font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                          title={campaign.nome}
                        >
                          {campaign.nome}
                          {campaign.variacoes && campaign.variacoes > 1 && (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">{campaign.variacoes} campanhas</span>
                          )}
                        </button>
                      ) : (
                        <span className="block truncate text-muted-foreground">{campaign.nome}</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{formatNumber(campaign.atendimentos)}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{formatNumber(campaign.ganhos)}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{formatNumber(campaign.perdidos)}</td>
                    <td className="py-3 pr-4 text-right tabular-nums">{formatNumber(campaign.desqualificados)}</td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 rounded-full bg-muted" aria-hidden>
                          <div className="h-full rounded-full bg-(--status-bad)" style={{ width: `${Math.min(rate, 1) * 100}%` }} />
                        </div>
                        <span className="w-10 text-xs font-semibold tabular-nums text-foreground">{formatPercent(rate)}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{campaign.investimento === null ? '—' : formatMoney(campaign.investimento)}</td>
                    <td className="py-3 text-right tabular-nums">{campaign.custoPorAtendimento === null ? '—' : formatMoney(campaign.custoPorAtendimento)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  )
}

export function LossAnalysis({
  data,
  selectedCampaign,
  onSelectCampaign,
  period,
}: {
  data: VirtusFunnelsResponse
  selectedCampaign: string
  onSelectCampaign: (key: string) => void
  period: { de: string; ate: string }
}) {
  const topReason = data.motivosPerda[0]
  const totalReasons = data.motivosPerda.reduce((sum, reason) => sum + reason.quantidade, 0)

  const selected = selectedCampaign ? data.campanhas.find((campaign) => campaign.chave === selectedCampaign) : undefined
  const scopeLabel = selectedCampaign ? (selected?.nome ?? 'campanha filtrada') : undefined
  const selectedRate = selected && selected.atendimentos > 0 ? lossesOf(selected) / selected.atendimentos : null

  const worstCampaign = [...data.campanhas]
    .filter((campaign) => campaign.atendimentos >= MIN_CAMPAIGN_VOLUME && lossesOf(campaign) > 0)
    .sort((a, b) => lossesOf(b) - lossesOf(a))[0]

  const bottleneck = data.funis
    .flatMap((funnel) => funnel.etapas.map((stage) => ({ ...stage, funnel: funnel.nome })))
    .filter((stage) => stage.parados > 0)
    .sort((a, b) => b.parados - a.parados)[0]

  return (
    <section aria-labelledby="loss-title" className="flex flex-col gap-4">
      <div>
        <h2 id="loss-title" className="text-xl font-semibold tracking-tight text-foreground">
          Perda no funil
          {scopeLabel && <span className="text-primary"> · {scopeLabel}</span>}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {scopeLabel
            ? `Onde estamos perdendo leads de ${scopeLabel}, por motivo e etapa.`
            : 'Onde estamos perdendo mais leads, por motivo, campanha e etapa.'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <InsightCard
          index={0}
          icon={AlertOctagon}
          label="Principal motivo de perda"
          title={topReason ? topReason.nome : 'Sem perdas registradas'}
          detail={topReason ? `${formatNumber(topReason.quantidade)} leads, ${formatPercent(topReason.quantidade / totalReasons)} de todas as perdas` : 'Nenhum lead perdido na seleção atual.'}
        />
        {selectedCampaign ? (
          <InsightCard
            index={1}
            icon={Megaphone}
            label={`Taxa de perda · ${scopeLabel}`}
            title={selectedRate === null ? 'Sem atendimentos no período' : formatPercent(selectedRate)}
            detail={
              selected && selectedRate !== null
                ? `${formatNumber(lossesOf(selected))} perdas em ${formatNumber(selected.atendimentos)} atendimentos`
                : 'Nenhum atendimento gerado por esta campanha no período.'
            }
          />
        ) : (
          <InsightCard
            index={1}
            icon={Megaphone}
            label="Campanha que mais perde"
            title={worstCampaign ? worstCampaign.nome : 'Sem dados suficientes'}
            detail={
              worstCampaign
                ? `${formatNumber(lossesOf(worstCampaign))} perdas em ${formatNumber(worstCampaign.atendimentos)} atendimentos (${formatPercent(lossesOf(worstCampaign) / worstCampaign.atendimentos)})`
                : `Nenhuma campanha com ${MIN_CAMPAIGN_VOLUME}+ atendimentos e perdas.`
            }
          />
        )}
        <InsightCard
          index={2}
          icon={Layers}
          label="Etapa com mais leads parados"
          title={bottleneck ? bottleneck.nome : 'Nenhum lead parado'}
          detail={bottleneck ? `${formatNumber(bottleneck.parados)} leads sem movimentação há +7 dias em ${bottleneck.funnel}` : 'Todos os leads abertos se movimentaram na última semana.'}
        />
      </div>

      <LossReasonsBlock period={period} campaign={selectedCampaign} campaignLabel={scopeLabel} />

      <DestinationPanel data={data} />

      <CampaignLossTable data={data} selected={selectedCampaign} onSelect={onSelectCampaign} />

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        A Virtus não registra em qual etapa o lead foi perdido. Por isso a perda é analisada por motivo, campanha de origem e leads parados em cada etapa. A tabela de campanhas considera os atendimentos do período; os demais indicadores consideram os leads criados na seleção.
      </p>
    </section>
  )
}
