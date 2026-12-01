'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X, CalendarDays, UserRound } from 'lucide-react';
import { useTenant } from '@/components/tenant-provider';

type Status = 'parado' | 'criacao' | 'aprovacao' | 'agendados';

const statuses: Status[] = ['parado', 'criacao', 'aprovacao', 'agendados'];
const toStatus = (value?: string): Status => (statuses.includes(value as Status) ? (value as Status) : 'criacao');

type CalendarItem = {
  id?: string;
  title: string;
  month: number;
  year?: number;
  date: number;
  type: string;
  owner: string;
  status: Status;
  time?: string;
  commemorative?: boolean;
  completed?: boolean;
  content?: string;
  idea?: string;
  platform?: string;
  observation?: string;
};

import { hasOwner } from '@/lib/owners';
import { useActionTasks, type ActionTask } from '@/lib/action-tasks';
import { TaskDialog, type TaskForm } from '@/components/funnel/task-dialog';
import { getDeletedContent, getSavedContent, markContentDeleted, hydrateRemoteContent, type DashboardProfile } from '@/lib/content-sync';
import { commemorativeDates } from '@/lib/dashboard-content';

const nationalHolidays2026 = [
  ['Confraternização Universal', 0, 1], ['Paixão de Cristo', 3, 3], ['Tiradentes', 3, 21], ['Dia Mundial do Trabalho', 4, 1],
  ['Independência do Brasil', 8, 7], ['Nossa Senhora Aparecida', 9, 12], ['Finados', 10, 2], ['Proclamação da República', 10, 15],
  ['Dia Nacional de Zumbi e da Consciência Negra', 10, 20], ['Natal', 11, 25],
] as const;
const optionalHolidays2026 = [
  ['Carnaval', 1, 16], ['Carnaval', 1, 17], ['Quarta-feira de Cinzas', 1, 18], ['Corpus Christi', 5, 4], ['Dia do Servidor Público', 9, 28],
] as const;

const statusStyles: Record<Status, { label: string; dot: string; card: string }> = {
  parado: { label: 'Parado', dot: 'bg-mid', card: 'border-border bg-secondary text-foreground' },
  criacao: { label: 'Em criação', dot: 'bg-petrol', card: 'border-petrol-line bg-petrol-soft text-petrol' },
  aprovacao: { label: 'Aprovação', dot: 'bg-orange', card: 'border-orange-line bg-orange-soft text-orange-ink' },
  agendados: { label: 'Agendado', dot: 'bg-petrol', card: 'border-petrol-line bg-petrol-soft text-petrol' },
};

export function ContentCalendar({ profile = 'guilherme', filterOwner = 'todos', filterType = 'todos', onContentClick, onCommemorativeClick }: { profile?: 'guilherme'; filterOwner?: string; filterType?: string; onContentClick?: (item: CalendarItem) => void; onCommemorativeClick?: (item: CalendarItem) => void }) {
  const tenant = useTenant()
  const [viewDate, setViewDate] = useState(() => ({
    month: new Date().getMonth(),
    year: new Date().getFullYear(),
  }));
  const { month, year } = viewDate;
  const [selected, setSelected] = useState<CalendarItem | null>(null);
  const [selectedTask, setSelectedTask] = useState<ActionTask | null>(null);
  const [selectedCommemorative, setSelectedCommemorative] = useState<CalendarItem | null>(null);
  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const [createdItems, setCreatedItems] = useState<CalendarItem[]>([]);
  const { tasks, updateTask, removeTask } = useActionTasks();
  const [calendarView, setCalendarView] = useState<'special' | 'tasks' | 'all'>('all');

  const [deletedItems, setDeletedItems] = useState<string[]>([]);

  useEffect(() => {
    const loadSavedContent = () => {
      const saved = getSavedContent(profile as DashboardProfile).map((item) => ({
        id: item.id,
        title: item.title,
        month: item.date ? Number(item.date.split('-')[1]) - 1 : item.month ?? new Date().getMonth(),
        year: item.date ? Number(item.date.split('-')[0]) : new Date().getFullYear(),
        date: item.date ? Number(item.date.split('-')[2]) : item.day ?? 0,
        type: item.type,
        owner: item.owner,
        status: toStatus(item.status),
        content: item.content,
        idea: item.idea,
        platform: item.platform,
        observation: item.observation,
      }));
      setCreatedItems(saved);
      setDeletedItems(Array.from(getDeletedContent(profile as DashboardProfile)));
    };

    hydrateRemoteContent(profile);
    loadSavedContent();
    const handleCreatedContent = (event: Event) => {
      const detail = (event as CustomEvent<CalendarItem & { profile?: DashboardProfile }>).detail;
      if (detail.profile && detail.profile !== profile) return;
      setCreatedItems((current) => [
        ...current.filter((item) => item.title !== detail.title),
        { ...detail, id: detail.id ?? `${detail.title}-${Date.now()}` },
      ]);
    };
    const handleDeletedContent = (event: Event) => {
      const detail = (event as CustomEvent<{ title: string; profile?: DashboardProfile }>).detail;
      if (detail.profile && detail.profile !== profile) return;
      const deleted = markContentDeleted(profile as DashboardProfile, detail.title);
      setDeletedItems(Array.from(deleted));
      setCreatedItems((current) => current.filter((item) => item.title !== detail.title));
      setSelected((current) => current?.title === detail.title ? null : current);
    };
    window.addEventListener('content-created', handleCreatedContent);
    window.addEventListener('content-deleted', handleDeletedContent);
    window.addEventListener('content-data-updated', loadSavedContent);
    window.addEventListener('storage', loadSavedContent);
    return () => {
      window.removeEventListener('content-created', handleCreatedContent);
      window.removeEventListener('content-deleted', handleDeletedContent);
      window.removeEventListener('content-data-updated', loadSavedContent);
      window.removeEventListener('storage', loadSavedContent);
    };
  }, [profile]);

  const taskItems: CalendarItem[] = tasks.filter((task) => task.due).map((task: ActionTask) => {
    const [taskYear, taskMonth, taskDate] = task.due.split('-').map(Number);
    return {
      id: `task-${task.id}`,
      title: task.title,
      month: taskMonth - 1,
      year: taskYear,
      date: taskDate,
      type: 'Tarefa',
      owner: Array.isArray(task.owner) ? task.owner.join(', ') : task.owner,
      status: task.status === 'done' || task.status === 'closed' ? 'agendados' : task.status === 'doing' ? 'aprovacao' : 'criacao',
      completed: task.status === 'done' || task.status === 'closed',
      content: task.description,
    };
  });
  const fixedDates: CalendarItem[] = [
    ...nationalHolidays2026.map(([title, holidayMonth, date]) => ({ id: `holiday-${holidayMonth}-${date}-${title}`, title: `Feriado: ${title}`, month: holidayMonth, year, date, type: 'Feriado nacional', owner: 'Todos', status: 'parado' as Status, commemorative: true })),
    ...optionalHolidays2026.map(([title, holidayMonth, date]) => ({ id: `optional-${holidayMonth}-${date}-${title}`, title: `Ponto facultativo: ${title}`, month: holidayMonth, year, date, type: 'Ponto facultativo', owner: 'Todos', status: 'parado' as Status, commemorative: true })),
    ...commemorativeDates.map((item) => ({ id: `commemorative-${item.month}-${item.day}-${item.title}`, title: item.title, month: item.month, year, date: item.day, type: item.type, owner: 'Todos', status: 'parado' as Status, commemorative: true })),
  ];
  const deletedTitles = new Set(deletedItems);
  const visibleItems = [...fixedDates, ...createdItems, ...taskItems].filter((item) => {
    if (calendarView === 'special' && !item.commemorative) return false;
    if (calendarView === 'tasks' && item.type !== 'Tarefa') return false;
    if (!item.commemorative && deletedTitles.has(item.title)) return false;
    if (!item.commemorative && filterOwner !== 'todos' && !hasOwner(item.owner, filterOwner)) return false;
    if (!item.commemorative && filterType !== 'todos' && item.type !== filterType) return false;
    return true;
  });
  const moveMonth = (direction: -1 | 1) => {
    setViewDate((current) => {
      const next = new Date(current.year, current.month + direction, 1);
      return { month: next.getMonth(), year: next.getFullYear() };
    });
  };

  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, index) => {
    const day = index - firstDay + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });

  return (
    <section className="min-h-screen bg-background p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Planejamento</p>
          <h1 className="mt-1 text-3xl font-bold text-foreground">Calendário · {tenant.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Visualize os conteúdos programados e acompanhe o status de cada publicação.</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1 shadow-sm">
          <button type="button" aria-label="Mês anterior" onClick={() => moveMonth(-1)} className="rounded-lg p-2 text-foreground hover:bg-secondary hover:text-foreground"><ChevronLeft size={18} /></button>
          <span className="min-w-36 text-center text-sm font-semibold text-foreground">{months[month]} {year}</span>
          <button type="button" aria-label="Próximo mês" onClick={() => moveMonth(1)} className="rounded-lg p-2 text-foreground hover:bg-secondary hover:text-foreground"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-sm"><span className="mr-2 font-semibold text-foreground">Exibir:</span><button type="button" onClick={() => setCalendarView('special')} aria-pressed={calendarView === 'special'} className={`rounded-full border px-3 py-1.5 font-medium transition ${calendarView === 'special' ? 'border-success-line bg-success-soft text-success' : 'border-border text-muted-foreground'}`}><span className="mr-2 inline-block h-2 w-2 rounded-full bg-success" />Datas especiais</button><button type="button" onClick={() => setCalendarView('tasks')} aria-pressed={calendarView === 'tasks'} className={`rounded-full border px-3 py-1.5 font-medium transition ${calendarView === 'tasks' ? 'border-orange-line bg-orange-soft text-orange-ink' : 'border-border text-muted-foreground'}`}><span className="mr-2 inline-block h-2 w-2 rounded-full bg-orange" />Minhas tarefas</button><button type="button" onClick={() => setCalendarView('all')} aria-pressed={calendarView === 'all'} className={`rounded-full border px-3 py-1.5 font-medium transition ${calendarView === 'all' ? 'border-petrol-line bg-petrol-soft text-petrol' : 'border-border text-muted-foreground'}`}>Ver todos</button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="grid grid-cols-7 border-b border-border bg-muted/40">
          {['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'].map((day) => <div key={day} className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{day}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, index) => {
            const dayItems = visibleItems.filter((item) => (item.year ?? year) === year && item.month === month && item.date === day);
            return <div key={`${day}-${index}`} className="min-h-36 border-b border-r border-border p-2 last:border-r-0">
              {day && <><div className="mb-2 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold text-foreground">{day}</div><div className="space-y-2">{dayItems.map((item) => <button key={item.id ?? `${item.title}-${item.month}-${item.date}-${item.owner}`} type="button" onClick={() => { if (item.commemorative) setSelectedCommemorative(item); else if (item.id?.startsWith('task-')) { const task = tasks.find((candidate) => `task-${candidate.id}` === item.id); if (task) setSelectedTask(task); } else if (onContentClick) onContentClick(item); else setSelected(item) }} className={`block w-full rounded-md border px-1.5 py-1 text-left text-[11px] transition hover:-translate-y-0.5 hover:shadow-sm ${item.commemorative ? 'border-success-line bg-success-soft text-success shadow-sm' : item.type === 'Tarefa' ? item.completed ? 'border-border bg-card text-foreground' : 'border-orange-line bg-orange-soft text-orange-ink' : statusStyles[item.status].card}`}><p className="flex items-center gap-1 truncate font-medium leading-4" title={item.title}>{item.completed && <Check size={13} className="shrink-0 text-success" aria-label="Tarefa concluída" />}<span className="truncate">{item.title}</span></p><p className="mt-0.5 truncate text-[10px] leading-3 opacity-70">{item.type}{item.time ? ` · ${item.time}` : ''}</p></button>)}</div></>}
            </div>;
          })}
        </div>
      </div>

      {selectedCommemorative && <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" onClick={() => setSelectedCommemorative(null)}><div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-xl border border-success-line bg-success-soft p-6 shadow-xl" onClick={(event) => event.stopPropagation()}><p className="text-sm font-semibold text-success">Data especial</p><h2 className="mt-1 text-xl font-bold text-success">{selectedCommemorative.title}</h2><p className="mt-2 text-sm text-success">{selectedCommemorative.date.toString().padStart(2, '0')}/{String(selectedCommemorative.month + 1).padStart(2, '0')}/{selectedCommemorative.year}</p><button type="button" onClick={() => { onCommemorativeClick?.(selectedCommemorative); setSelectedCommemorative(null); }} className="mt-5 w-full rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-success">Criar conteúdo</button></div></div>}
  {selectedTask && <TaskDialog mode="edit" initial={{ title: selectedTask.title, reason: selectedTask.reason, description: selectedTask.description ?? selectedTask.reason, checklist: selectedTask.checklist ?? [], checklistDone: selectedTask.checklistDone, platform: Array.isArray(selectedTask.platform) ? selectedTask.platform[0] ?? '' : selectedTask.platform ?? '', owner: Array.isArray(selectedTask.owner) ? selectedTask.owner[0] ?? '' : selectedTask.owner, due: selectedTask.due, priority: selectedTask.priority, status: selectedTask.status }} onClose={() => setSelectedTask(null)} onDelete={() => { removeTask(selectedTask.id); setSelectedTask(null) }} onSave={(form: TaskForm) => { updateTask(selectedTask.id, { title: form.title, reason: form.reason, description: form.description, checklist: form.checklist, checklistDone: form.checklistDone, platform: form.platform, owner: form.owner, due: form.due, priority: form.priority, status: form.status }); setSelectedTask(null) }} />}
  {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4" onClick={() => setSelected(null)}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-primary">Detalhes do conteúdo</p><h2 className="mt-1 text-xl font-bold text-foreground">{selected.title}</h2></div><button type="button" aria-label="Fechar detalhes" onClick={() => setSelected(null)} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={18} /></button></div><div className="mt-6 space-y-4 text-sm"><div className="flex items-center gap-3 text-muted-foreground"><CalendarDays size={17} /><span>Dia {selected.date}{selected.time ? ` às ${selected.time}` : ''}</span></div><div className="flex items-center gap-3 text-muted-foreground"><UserRound size={17} /><span>Responsável: {selected.owner}</span></div><div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${selected.commemorative ? 'bg-success' : statusStyles[selected.status].dot}`} /><span className="font-medium text-foreground">{selected.commemorative ? 'Data especial' : statusStyles[selected.status].label}</span></div><div className="space-y-3 rounded-lg bg-muted p-3 text-muted-foreground"><p>Tipo de conteúdo: <strong className="text-foreground">{selected.type}</strong></p>{selected.platform && <p>Plataforma: <strong className="text-foreground">{selected.platform}</strong></p>}{selected.idea && <div><p className="text-xs font-medium uppercase tracking-wide">Ideia</p><p className="mt-1 text-foreground">{selected.idea}</p></div>}{selected.content && <div><p className="text-xs font-medium uppercase tracking-wide">Conteúdo</p><div className="prose prose-sm mt-1 max-w-none text-foreground [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5" dangerouslySetInnerHTML={{ __html: selected.content }} /></div>}{selected.observation && <div><p className="text-xs font-medium uppercase tracking-wide">Observação</p><p className="mt-1 text-foreground">{selected.observation}</p></div>}</div></div></div></div>}
    </section>
  );
}
