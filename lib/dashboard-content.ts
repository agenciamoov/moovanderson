import type { DashboardProfile } from '@/lib/content-sync';

/**
 * Fonte única de verdade para prazos de conteúdo e datas comemorativas.
 * Usada pelo Dashboard, pelo Kanban de Conteúdos e pelo Calendário para
 * manter "Precisa de atenção", "Próxima publicação" e "Próximas publicações"
 * sempre sincronizados com as mesmas datas.
 */

export type DeadlineItem = { title: string; type: string; deadline: string };

// Prazos reais (fora da coluna "Agendados") de cada perfil, no formato YYYY-MM-DD.
export const deadlineItemsByProfile: Record<DashboardProfile, DeadlineItem[]> = {
  guilherme: [],
};

function getDaysLeft(deadline: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${deadline}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function formatDeadlineNote(deadline: string) {
  const daysLeft = getDaysLeft(deadline);
  if (daysLeft < 0) return `atrasado ${Math.abs(daysLeft)}d`;
  if (daysLeft === 0) return 'vence hoje';
  return `faltam ${daysLeft} dia${daysLeft > 1 ? 's' : ''}`;
}

// Conteúdos que precisam de atenção: atrasados ou com até 5 dias restantes.
export function getAttentionItems(profile: DashboardProfile) {
  return deadlineItemsByProfile[profile]
    .filter((item) => getDaysLeft(item.deadline) <= 5)
    .sort((a, b) => getDaysLeft(a.deadline) - getDaysLeft(b.deadline))
    .map((item) => ({ title: item.title, note: formatDeadlineNote(item.deadline) }));
}

export type CommemorativeDate = { title: string; type: string; month: number; day: number };

// Datas comemorativas do ano, compartilhadas entre o Dashboard e o Calendário.
export const commemorativeDates: CommemorativeDate[] = [
  { title: 'Dia Mundial da Paz', type: 'Data comemorativa', month: 0, day: 1 },
  { title: 'Dia da Gratidão', type: 'Data comemorativa', month: 0, day: 6 },
  { title: 'Janeiro Branco', type: 'Campanha do mês', month: 0, day: 1 },
  { title: 'Dia Internacional da Educação', type: 'Data comemorativa', month: 0, day: 24 },
  { title: 'Dia Mundial do Combate ao Câncer', type: 'Data comemorativa', month: 1, day: 4 },
  { title: 'Dia Internacional da Amizade', type: 'Data comemorativa', month: 1, day: 14 },
  { title: 'Carnaval', type: 'Data móvel', month: 1, day: 16 },
  { title: 'Dia Mundial da Justiça Social', type: 'Data comemorativa', month: 1, day: 20 },
  { title: 'Dia Internacional da Mulher', type: 'Data comemorativa', month: 2, day: 8 },
  { title: 'Dia Mundial do Sono', type: 'Data móvel', month: 2, day: 13 },
  { title: 'Dia Internacional da Felicidade', type: 'Data comemorativa', month: 2, day: 20 },
  { title: 'Dia Mundial da Síndrome de Down', type: 'Data comemorativa', month: 2, day: 21 },
  { title: 'Dia Mundial da Infância', type: 'Data comemorativa', month: 2, day: 21 },
  { title: 'Dia Mundial da Saúde Bucal', type: 'Data comemorativa', month: 2, day: 20 },
  { title: 'Dia Mundial da Saúde', type: 'Data comemorativa', month: 3, day: 7 },
  { title: 'Dia Nacional de Combate ao Bullying', type: 'Data comemorativa', month: 3, day: 7 },
  { title: 'Dia Mundial da Voz', type: 'Data comemorativa', month: 3, day: 16 },
  { title: 'Dia dos Povos Indígenas', type: 'Data comemorativa', month: 3, day: 19 },
  { title: 'Dia Mundial da Criatividade e Inovação', type: 'Data comemorativa', month: 3, day: 21 },
  { title: 'Dia Mundial da Segurança e Saúde no Trabalho', type: 'Data comemorativa', month: 3, day: 28 },
  { title: 'Dia do Trabalho', type: 'Data comemorativa', month: 4, day: 1 },
  { title: 'Dia Mundial da Saúde Mental Materna', type: 'Data móvel', month: 4, day: 6 },
  { title: 'Dia das Mães', type: 'Data móvel', month: 4, day: 10 },
  { title: 'Dia Internacional da Família', type: 'Data comemorativa', month: 4, day: 15 },
  { title: 'Dia Mundial de Combate à Homofobia', type: 'Data comemorativa', month: 4, day: 17 },
  { title: 'Dia Mundial dos Pais', type: 'Data móvel', month: 5, day: 14 },
  { title: 'Dia Mundial de Conscientização da Violência contra a Pessoa Idosa', type: 'Data comemorativa', month: 5, day: 15 },
  { title: 'Dia Internacional da Luta contra o Abuso e Tráfico Ilícito de Drogas', type: 'Data comemorativa', month: 5, day: 26 },
  { title: 'Dia Internacional do Orgulho LGBTQIA+', type: 'Data comemorativa', month: 5, day: 28 },
  { title: 'Dia dos Avós', type: 'Data comemorativa', month: 6, day: 26 },
  { title: 'Dia Mundial de Prevenção ao Afogamento', type: 'Data comemorativa', month: 6, day: 25 },
  { title: 'Dia Mundial da Amizade', type: 'Data comemorativa', month: 6, day: 30 },
  { title: 'Dia Nacional de Combate ao Colesterol', type: 'Data comemorativa', month: 7, day: 8 },
  { title: 'Dia Nacional de Combate à Violência contra a Mulher', type: 'Data comemorativa', month: 7, day: 10 },
  { title: 'Dia Internacional da Juventude', type: 'Data comemorativa', month: 7, day: 12 },
  { title: 'Dia dos Pais', type: 'Data móvel', month: 7, day: 9 },
  { title: 'Dia do Psicólogo', type: 'Data comemorativa', month: 7, day: 27 },
  { title: 'Setembro Amarelo', type: 'Campanha do mês', month: 8, day: 1 },
  { title: 'Dia do Irmão', type: 'Data comemorativa', month: 8, day: 5 },
  { title: 'Dia Mundial da Alfabetização', type: 'Data comemorativa', month: 8, day: 8 },
  { title: 'Dia Mundial de Prevenção ao Suicídio', type: 'Data comemorativa', month: 8, day: 10 },
  { title: 'Dia Internacional da Paz', type: 'Data comemorativa', month: 8, day: 21 },
  { title: 'Dia Nacional de Luta da Pessoa com Deficiência', type: 'Data comemorativa', month: 8, day: 21 },
  { title: 'Dia Mundial do Alzheimer', type: 'Data comemorativa', month: 8, day: 21 },
  { title: 'Dia Mundial de Prevenção da Gravidez na Adolescência', type: 'Data comemorativa', month: 8, day: 26 },
  { title: 'Dia Internacional da Pessoa Idosa', type: 'Data comemorativa', month: 9, day: 1 },
  { title: 'Dia Mundial da Saúde Mental', type: 'Data comemorativa', month: 9, day: 10 },
  { title: 'Dia das Crianças', type: 'Data comemorativa', month: 9, day: 12 },
  { title: 'Dia dos Professores', type: 'Data comemorativa', month: 9, day: 15 },
  { title: 'Dia Mundial de Combate à Pobreza', type: 'Data comemorativa', month: 9, day: 17 },
  { title: 'Dia Nacional de Combate ao Preconceito', type: 'Data comemorativa', month: 9, day: 18 },
  { title: 'Dia Internacional da Menopausa', type: 'Data comemorativa', month: 9, day: 18 },
  { title: 'Dia Mundial do Diabetes', type: 'Data comemorativa', month: 10, day: 14 },
  { title: 'Dia Internacional da Tolerância', type: 'Data comemorativa', month: 10, day: 16 },
  { title: 'Dia Mundial da Criança', type: 'Data comemorativa', month: 10, day: 20 },
  { title: 'Dia da Consciência Negra', type: 'Data comemorativa', month: 10, day: 20 },
  { title: 'Dia Internacional pela Eliminação da Violência contra as Mulheres', type: 'Data comemorativa', month: 10, day: 25 },
  { title: 'Dia Mundial de Combate à AIDS', type: 'Data comemorativa', month: 11, day: 1 },
  { title: 'Dia Internacional da Pessoa com Deficiência', type: 'Data comemorativa', month: 11, day: 3 },
  { title: 'Dia Internacional dos Direitos Humanos', type: 'Data comemorativa', month: 11, day: 10 },
  { title: 'Natal', type: 'Data comemorativa', month: 11, day: 25 },
  { title: 'Ano Novo', type: 'Data comemorativa', month: 11, day: 31 },
];

// Encontra a próxima data comemorativa a partir de hoje (ou de outra data de referência).
export function getNextCommemorativeDate(from: Date = new Date()) {
  const today = new Date(from);
  today.setHours(0, 0, 0, 0);
  let best: { title: string; type: string; date: Date } | null = null;
  for (const item of commemorativeDates) {
    let candidate = new Date(today.getFullYear(), item.month, item.day);
    if (candidate.getTime() < today.getTime()) {
      candidate = new Date(today.getFullYear() + 1, item.month, item.day);
    }
    if (!best || candidate.getTime() < best.date.getTime()) {
      best = { title: item.title, type: item.type, date: candidate };
    }
  }
  return best;
}

export function formatShortDate(date: Date) {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export type UpcomingEntry = { title: string; type: string; date: Date; commemorative?: boolean };

// Une os conteúdos pendentes do perfil com a próxima data comemorativa,
// ordenados por proximidade — usado em "Próxima publicação" e "Próximas publicações".
export function getUpcomingEntries(profile: DashboardProfile): UpcomingEntry[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const pipeline: UpcomingEntry[] = deadlineItemsByProfile[profile]
    .map((item) => ({ title: item.title, type: item.type, date: new Date(`${item.deadline}T00:00:00`) }))
    .filter((entry) => entry.date.getTime() >= today.getTime());
  const nextCommemorative = getNextCommemorativeDate(today);
  const entries = nextCommemorative
    ? [...pipeline, { title: nextCommemorative.title, type: nextCommemorative.type, date: nextCommemorative.date, commemorative: true }]
    : pipeline;
  return entries.sort((a, b) => a.date.getTime() - b.date.getTime());
}
