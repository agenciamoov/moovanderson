'use client'

import { useMemo } from 'react'
import useSWR from 'swr'
import { Filter, ListChecks, Megaphone, Wallet } from 'lucide-react'
import type { MonthlyFunnelResponse } from '@/app/api/funil/historico/route'
import { useTenant } from '@/components/tenant-provider'
import { usePeriod } from '@/components/period-provider'
import { DateRangeFilter } from '@/components/funnel/date-range-filter'
import { ErrorState, LoadingState, PageHeader } from '@/components/funnel/shared'
import { ConversionChart } from '@/components/home/conversion-chart'
import { LossReasonChart, StageChart } from '@/components/home/funnel-breakdown'
import { GrowthChart } from '@/components/home/growth-chart'
import { InsightList, type Insight } from '@/components/home/insight-list'
import { KpiCard, type KpiCardProps } from '@/components/home/kpi-card'
import { MonthComparison } from '@/components/home/month-comparison'
import { useVirtusFunnels } from '@/hooks/use-virtus-funnels'
import { useActionTasks } from '@/lib/action-tasks'
import type { CampaignRecord } from '@/lib/content-sync'
import { LOSS_ACTIONS, type Severity } from '@/lib/funnel-diagnosis'
import { formatMoney, formatNumber, formatPercent } from '@/lib/format'
import { buildMonthMetrics, computeDelta, monthLabels, parseMoney, type MonthMetrics } from '@/lib/home-metrics'
import { anchorMonthKey, fullMonthKey, periodLabel, periodMonthIndexes, periodShortLabel, previousPeriod, taskInPeriod, type Period } from '@/lib/period'
import type { VirtusFunnelsResponse } from '@/lib/virtus-funnels'

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Falha ao carregar os dados.')
  return response.json() as Promise<T>
}

function useCampaignsByMonth(profile: string) {
  const { data } = useSWR<Record<number, CampaignRecord[]>>(
    `/api/dashboard-content?profile=${profile}&resource=campaigns`,
    fetchJson,
  )
  return data
}

function useMonthlyFunnel(lastMonth: string) {
  return useSWR<MonthlyFunnelResponse>(`/api/funil/historico?ate=${lastMonth}`, fetchJson, {
    revalidateOnFocus: false,
    keepPreviousData: true,
  })
}

function periodMetrics(period: Period, funnel: VirtusFunnelsResponse['destino'], spend: number): MonthMetrics {
  const key = fullMonthKey(period)
  const labels = key ? monthLabels(key) : null
  const longLabel = labels?.longLabel ?? periodLabel(period)
  return {
    key: key ?? `${period.from}_${period.to}`,
    label: periodShortLabel(period),
    longLabel: longLabel.charAt(0).toUpperCase() + longLabel.slice(1),
    leads: funnel.criados,
    sales: funnel.ganhos,
    lost: funnel.perdidos + funnel.desqualificados,
    conversion: funnel.criados > 0 ? funnel.ganhos / funnel.criados : null,
    spend,
    costPerLead: funnel.criados > 0 && spend > 0 ? spend / funnel.criados : null,
  }
}

function analyseFunnel(data: VirtusFunnelsResponse) {
  const { criados, abertos, ganhos, perdidos, desqualificados, visitasAgendadas } = data.destino
  const lost = perdidos + desqualificados
  const lostShare = criados > 0 ? lost / criados : null
  const stalled = data.funis.reduce((sum, funnel) => sum + funnel.etapas.reduce((acc, stage) => acc + stage.parados, 0), 0)
  const worstStage = data.funis
    .flatMap((funnel) => funnel.etapas)
    .sort((a, b) => b.parados - a.parados)[0]
  const topReason = [...data.motivosPerda]
    .filter((reason) => reason.nome !== 'Sem motivo informado')
    .sort((a, b) => b.quantidade - a.quantidade)[0]
  const idleCampaigns = data.campanhas.filter((campaign) => campaign.atendimentos >= 3 && campaign.ganhos === 0)
  const severity: Severity = lostShare !== null && lostShare > 0.6 ? 'critico' : lostShare !== null && lostShare > 0.4 ? 'atencao' : 'ok'
  return { criados, abertos, ganhos, lost, lostShare, visitasAgendadas, stalled, worstStage, topReason, idleCampaigns, severity }
}

export function HomeOverview({ onNavigate }: { onNavigate: (section: string) => void }) {
  const tenant = useTenant()
  const { period, setPeriod } = usePeriod()
  const filters = useMemo(() => ({ campanha: '', de: period.from, ate: period.to }), [period])
  const { data, error, isLoading, isValidating, refresh } = useVirtusFunnels(filters)
  const { data: budgetData } = useSWR<{ monthlyAmount: string }>(`/api/budget?profile=${tenant.id}`, fetchJson)
  const campaignsByMonth = useCampaignsByMonth(tenant.id)
  const previous = useMemo(() => previousPeriod(period), [period])
  const previousFilters = useMemo(() => ({ campanha: '', de: previous?.from ?? '', ate: previous?.to ?? '' }), [previous])
  const { data: previousData } = useVirtusFunnels(previousFilters, previous !== null)
  const anchorKey = anchorMonthKey(period)
  const { data: history, mutate: refreshHistory } = useMonthlyFunnel(anchorKey)
  const { tasks: allTasks } = useActionTasks()
  const tasks = useMemo(
    () => allTasks.filter((task) => taskInPeriod(task.createdAt, task.status === 'done' || task.status === 'closed', period)),
    [allTasks, period],
  )
  const periodMonths = useMemo(() => periodMonthIndexes(period), [period])
  const campaigns = useMemo(
    () => (periodMonths.length ? periodMonths : Array.from({ length: 12 }, (_, index) => index)).flatMap((index) => campaignsByMonth?.[index] ?? []),
    [campaignsByMonth, periodMonths],
  )

  const analysis = useMemo(() => (data ? analyseFunnel(data) : null), [data])
  const months = useMemo(() => (history?.meses ? buildMonthMetrics(history.meses, campaignsByMonth) : []), [history, campaignsByMonth])

  const campaignStats = useMemo(() => {
    const active = campaigns.filter((campaign) => campaign.status !== 'paused')
    const paused = campaigns.filter((campaign) => campaign.status === 'paused')
    const spent = campaigns.reduce((sum, campaign) => sum + parseMoney(campaign.value), 0)
    const leads = campaigns.reduce((sum, campaign) => sum + (Number(campaign.leads) || 0), 0)
    return { total: campaigns.length, active: active.length, paused: paused.length, spent, leads }
  }, [campaigns])

  const currentMonth = useMemo(
    () => (data && previous ? periodMetrics(period, data.destino, campaignStats.spent) : undefined),
    [data, previous, period, campaignStats.spent],
  )
  const previousMonth = useMemo(() => {
    if (!previous || !previousData) return undefined
    const spent = periodMonthIndexes(previous)
      .flatMap((index) => campaignsByMonth?.[index] ?? [])
      .reduce((sum, campaign) => sum + parseMoney(campaign.value), 0)
    return periodMetrics(previous, previousData.destino, spent)
  }, [previous, previousData, campaignsByMonth])

  const taskStats = useMemo(() => {
    const open = tasks.filter((task) => task.status === 'todo' || task.status === 'doing')
    const doing = tasks.filter((task) => task.status === 'doing').length
    const done = tasks.filter((task) => task.status === 'done' || task.status === 'closed').length
    const total = open.length + done
    return { open: open.length, doing, done, total, progress: total > 0 ? done / total : null }
  }, [tasks])

  const monthsInPeriod = periodMonths.length || Math.max(months.length, 1)
  const budget = parseMoney(budgetData?.monthlyAmount ?? '') * monthsInPeriod
  const available = budget - campaignStats.spent
  const usedShare = budget > 0 ? campaignStats.spent / budget : null

  const errorMessage = error instanceof Error ? error.message : data?.erro

  const header = (
    <PageHeader
      title="Dashboard"
      description="Uma leitura rápida do seu funil, campanhas, orçamento e tarefas, com o que precisa de atenção."
      fetchedAt={data?.atualizadoEm}
      loading={isLoading || isValidating}
      onRefresh={() => void Promise.all([refresh(), refreshHistory()])}
      filters={<DateRangeFilter from={period.from} to={period.to} onChange={setPeriod} />}
    />
  )

  if (isLoading && !data) return <div className="fx">{header}<LoadingState label="Montando o resumo do seu marketing…" /></div>
  if (errorMessage || !data || !analysis) {
    return <div className="fx">{header}<ErrorState message={errorMessage ?? 'Resposta vazia da API da Virtus.'} onRetry={() => void refresh()} /></div>
  }

  const budgetSeverity: Severity = budget <= 0 ? 'atencao' : available < 0 ? 'critico' : usedShare !== null && usedShare > 0.9 ? 'atencao' : 'ok'
  const taskProgress = taskStats.progress ?? 0
  const budgetTone: 'good' | 'warn' | 'bad' = usedShare !== null && usedShare > 1 ? 'bad' : usedShare !== null && usedShare > 0.9 ? 'warn' : 'good'
  const versus = `vs ${previousMonth?.longLabel.toLowerCase() ?? 'período anterior'}`

  const cards: (Omit<KpiCardProps, 'onOpen' | 'index'> & { section: string })[] = [
    {
      id: 'funil',
      section: 'dashboard',
      icon: Filter,
      label: 'Funil',
      value: `${formatNumber(analysis.criados)} leads`,
      caption: 'no período selecionado',
      delta: currentMonth && previousMonth ? computeDelta(currentMonth.leads, previousMonth.leads) : undefined,
      deltaTone: 'up-good',
      deltaCaption: versus,
      spark: months.map((month) => month.leads),
      lines: [
        `${formatNumber(analysis.abertos)} em atendimento · ${formatNumber(analysis.ganhos)} ${analysis.ganhos === 1 ? 'venda' : 'vendas'} no período`,
        `${formatPercent(analysis.lostShare)} dos leads perdidos ou desqualificados`,
      ],
    },
    {
      id: 'campanhas',
      section: 'campanhas',
      icon: Megaphone,
      label: 'Campanhas',
      value: campaignStats.total === 0 ? 'Nenhuma' : `${campaignStats.active} ativa${campaignStats.active === 1 ? '' : 's'}`,
      caption: campaignStats.total === 0 ? 'Nenhuma campanha neste período' : `${campaignStats.paused} pausada${campaignStats.paused === 1 ? '' : 's'} no período`,
      delta: currentMonth && previousMonth ? computeDelta(currentMonth.spend, previousMonth.spend) : undefined,
      deltaTone: 'neutral',
      deltaCaption: `investimento ${versus}`,
      spark: months.map((month) => month.spend ?? 0),
      lines: [
        `${formatMoney(campaignStats.spent)} investidos no período`,
        `${formatNumber(campaignStats.leads)} leads registrados nas campanhas`,
      ],
    },
    {
      id: 'orcamento',
      section: 'campanhas',
      icon: Wallet,
      label: 'Orçamento',
      value: budget > 0 ? formatMoney(Math.abs(available)) : 'Não definido',
      caption: budget <= 0 ? 'Defina o orçamento mensal' : available < 0 ? 'acima do orçamento' : 'ainda disponível',
      progress: usedShare !== null ? { share: usedShare, tone: budgetTone } : undefined,
      lines: [
        budget > 0 ? `${formatMoney(budget)} de orçamento no período` : 'Sem limite cadastrado',
        usedShare !== null ? `${formatPercent(usedShare)} já utilizado` : `${formatMoney(campaignStats.spent)} investidos até agora`,
      ],
    },
    {
      id: 'tarefas',
      section: 'tarefas',
      icon: ListChecks,
      label: 'Tarefas',
      value: `${taskStats.open} aberta${taskStats.open === 1 ? '' : 's'}`,
      caption: `${taskStats.doing} em andamento`,
      progress: { share: taskProgress, tone: taskProgress >= 0.5 || taskStats.total === 0 ? 'good' : 'warn' },
      lines: [
        `${taskStats.done} de ${taskStats.total} concluídas`,
        taskStats.progress !== null ? `${formatPercent(taskStats.progress)} do plano concluído` : 'Nenhuma tarefa criada ainda',
      ],
    },
  ]

  const negatives: Insight[] = []
  const improvements: Insight[] = []

  if (analysis.lostShare !== null && analysis.lostShare > 0.4) {
    negatives.push({
      title: `${formatPercent(analysis.lostShare)} dos leads foram perdidos`,
      detail: `${formatNumber(analysis.lost)} de ${formatNumber(analysis.criados)} leads saíram do funil como perdidos ou desqualificados.`,
    })
  }
  if (analysis.topReason) {
    const mapped = LOSS_ACTIONS[analysis.topReason.nome.toLowerCase()]
    negatives.push({
      title: `Principal motivo de perda: ${analysis.topReason.nome}`,
      detail: `${formatNumber(analysis.topReason.quantidade)} leads foram perdidos por esse motivo.`,
    })
    improvements.push({
      title: mapped?.title ?? `Reduzir perdas por "${analysis.topReason.nome}"`,
      detail: mapped?.action ?? 'Revisar os leads perdidos por esse motivo e ajustar a abordagem e o anúncio.',
    })
  }
  if (analysis.stalled > 0 && analysis.worstStage) {
    negatives.push({
      title: `${formatNumber(analysis.stalled)} leads parados no funil`,
      detail: `"${analysis.worstStage.nome}" concentra ${formatNumber(analysis.worstStage.parados)} leads sem movimentação recente.`,
    })
    improvements.push({
      title: 'Destravar os leads parados',
      detail: `Defina o próximo passo para cada lead de "${analysis.worstStage.nome}": confirmar visita, remarcar ou encerrar com motivo.`,
    })
  }
  if (analysis.idleCampaigns.length > 0) {
    negatives.push({
      title: `${analysis.idleCampaigns.length} campanha${analysis.idleCampaigns.length === 1 ? '' : 's'} sem nenhuma venda`,
      detail: analysis.idleCampaigns.slice(0, 3).map((campaign) => campaign.nome).join(', '),
    })
    improvements.push({
      title: 'Revisar campanhas que geram leads, mas não vendas',
      detail: 'Ajuste público, criativo e formulário antes de aumentar o investimento nelas.',
    })
  }
  if (analysis.ganhos === 0 && analysis.criados > 0) {
    negatives.push({
      title: 'Nenhuma venda registrada no período',
      detail: 'Os leads estão entrando, mas ainda não houve fechamento no CRM.',
    })
  }
  if (budgetSeverity === 'critico') {
    negatives.push({ title: 'Investimento acima do orçamento', detail: `O período já passou ${formatMoney(Math.abs(available))} do limite definido.` })
    improvements.push({ title: 'Reequilibrar o investimento', detail: 'Pause as campanhas de pior resultado até voltar ao limite do mês.' })
  } else if (budget <= 0) {
    improvements.push({ title: 'Definir o orçamento mensal', detail: 'Com o valor cadastrado você acompanha quanto ainda pode investir.' })
  } else if (usedShare !== null && usedShare > 0.9) {
    negatives.push({ title: 'Orçamento quase esgotado', detail: `${formatPercent(usedShare)} do orçamento do período já foi utilizado.` })
  }
  if (campaignStats.paused > 0) {
    negatives.push({
      title: `${campaignStats.paused} campanha${campaignStats.paused === 1 ? '' : 's'} pausada${campaignStats.paused === 1 ? '' : 's'}`,
      detail: 'Campanhas pausadas não geram novos leads até serem retomadas.',
    })
    improvements.push({ title: 'Decidir o destino das campanhas pausadas', detail: 'Retome as que performaram bem ou remova as que não fazem mais sentido.' })
  }
  if (campaignStats.total === 0) {
    negatives.push({ title: 'Nenhuma campanha cadastrada neste período', detail: 'Sem campanhas registradas não dá para medir o retorno do investimento.' })
    improvements.push({ title: 'Cadastrar as campanhas do mês', detail: 'Registre valor investido, leads e visitas para calcular o custo por venda.' })
  }
  if (taskStats.open >= 5) {
    negatives.push({ title: `${taskStats.open} tarefas abertas acumuladas`, detail: 'Muitas pendências ao mesmo tempo reduzem a velocidade de execução.' })
    improvements.push({ title: 'Priorizar as tarefas de maior impacto', detail: 'Escolha até 3 tarefas para concluir primeiro e mova as demais para depois.' })
  } else if (taskStats.total === 0) {
    improvements.push({ title: 'Criar o plano de ação', detail: 'Transforme cada ponto de melhoria em uma tarefa com responsável.' })
  }
  const positives: Insight[] = []
  if (analysis.ganhos > 0) {
    positives.push({
      title: `${formatNumber(analysis.ganhos)} ${analysis.ganhos === 1 ? 'venda fechada' : 'vendas fechadas'}`,
      detail: `De ${formatNumber(analysis.criados)} leads recebidos, o funil já converteu em fechamento.`,
    })
  }
  if (currentMonth && previousMonth && previousMonth.leads > 0 && currentMonth.leads > previousMonth.leads) {
    positives.push({
      title: `Mais leads que em ${previousMonth.longLabel.toLowerCase()}`,
      detail: `${formatNumber(currentMonth.leads)} leads neste período contra ${formatNumber(previousMonth.leads)} no anterior.`,
    })
  }
  if (currentMonth?.conversion != null && previousMonth?.conversion != null && currentMonth.conversion > previousMonth.conversion) {
    positives.push({
      title: 'Conversão em alta',
      detail: `A taxa de leads que viram venda subiu para ${formatPercent(currentMonth.conversion)}.`,
    })
  }
  if (currentMonth?.costPerLead != null && previousMonth?.costPerLead != null && currentMonth.costPerLead < previousMonth.costPerLead) {
    positives.push({
      title: 'Custo por lead menor',
      detail: `Cada lead custou ${formatMoney(currentMonth.costPerLead)}, abaixo dos ${formatMoney(previousMonth.costPerLead)} do período anterior.`,
    })
  }
  if (budget > 0 && available >= 0) {
    positives.push({
      title: 'Investimento dentro do orçamento',
      detail: `Ainda restam ${formatMoney(available)} para investir neste período.`,
    })
  }
  if (campaignStats.active > 0) {
    positives.push({
      title: `${campaignStats.active} campanha${campaignStats.active === 1 ? '' : 's'} ativa${campaignStats.active === 1 ? '' : 's'}`,
      detail: 'Gerando leads agora e alimentando o funil.',
    })
  }
  if (analysis.abertos > 0) {
    positives.push({
      title: `${formatNumber(analysis.abertos)} leads em atendimento`,
      detail: 'Existem oportunidades abertas avançando pelas etapas do CRM.',
    })
  }
  if (taskStats.done > 0) {
    positives.push({
      title: `${taskStats.done} tarefa${taskStats.done === 1 ? '' : 's'} concluída${taskStats.done === 1 ? '' : 's'}`,
      detail: 'O plano de ação está sendo executado.',
    })
  }
  if (improvements.length === 0) {
    improvements.push({ title: 'Manter o ritmo atual', detail: 'Nenhum ajuste urgente identificado. Continue acompanhando o funil e as campanhas.' })
  }

  return (
    <div className="fx">
      {header}
      <main className={`mx-auto flex w-full max-w-[1400px] flex-col gap-8 p-4 transition-opacity sm:p-6 ${isValidating ? 'opacity-70' : ''}`} aria-busy={isValidating}>
        <section aria-label="Resumo geral" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ section, ...card }, index) => (
            <KpiCard key={card.id} {...card} index={index} onOpen={() => onNavigate(section)} />
          ))}
        </section>

        {months.length > 0 ? (
          <>
            <section aria-label="Crescimento comparado com outros meses" className="grid gap-4 lg:grid-cols-5">
              <div className={currentMonth && previousMonth ? 'lg:col-span-3' : 'lg:col-span-5'}><GrowthChart months={months} budget={parseMoney(budgetData?.monthlyAmount ?? '')} selectedKey={anchorKey} /></div>
              {currentMonth && previousMonth ? <div className="lg:col-span-2"><MonthComparison current={currentMonth} previous={previousMonth} /></div> : null}
            </section>

            <section aria-label="Conversão e funil" className="grid gap-4 lg:grid-cols-2">
              <ConversionChart months={months} />
              <StageChart funnel={data.funis[0]} />
            </section>
          </>
        ) : (
          <div className="fx-panel rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
            {history?.erro ?? 'Carregando o comparativo mensal…'}
          </div>
        )}

        <section aria-label="Diagnóstico" className="grid gap-4 lg:grid-cols-3">
          <InsightList
            title="Pontos negativos"
            description="O que está pesando contra o resultado agora."
            tone="bad"
            items={negatives}
            emptyText="Nenhum ponto negativo relevante nos dados atuais."
          />
          <InsightList
            title="Pontos de melhoria"
            description="Ações sugeridas para melhorar o funil e o retorno."
            tone="warn"
            items={improvements}
            emptyText="Sem melhorias sugeridas no momento."
          />
          <InsightList
            title="Pontos positivos"
            description="O que está funcionando e deve ser mantido."
            tone="good"
            items={positives}
            emptyText="Ainda não há resultados positivos nos dados atuais."
          />
        </section>

        <LossReasonChart reasons={data.motivosPerda} />
      </main>
    </div>
  )
}
