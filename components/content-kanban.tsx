'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';

function execEditorCommand(command: string, value?: string) {
  document.execCommand(command, false, value);
} 
import { CalendarDays, Plus, X, GripVertical, MoreHorizontal, ChevronLeft, ChevronRight, Trash2, List, LayoutGrid, Users, Tag, Check, ExternalLink } from 'lucide-react';

type ColumnId = 'parado' | 'criacao' | 'aprovacao' | 'agendados';

interface Card {
  id?: string;
  title: string;
  type: string;
  date: string;
  owner: string;
  tag: string;
  tone: 'blue' | 'amber' | 'green' | 'gray';
}

type FormState = {
  theme: string;
  date: string;
  idea: string;
  type: string;
  platforms: string[];
  otherPlatform: string;
  content: string;
  caption: string;
  canvaLink: string;
  observation: string;
  owner: string;
  status: ColumnId;
};

const emptyForm: FormState = {
  theme: '',
  date: '',
  idea: '',
  type: 'Carrossel',
  platforms: ['Instagram'],
  otherPlatform: '',
  content: '',
  caption: '',
  canvaLink: '',
  observation: '',
  owner: 'Edna',
  status: 'parado',
};

const basePlatforms = ['Instagram', 'Youtube'];

function parsePlatforms(value?: string): string[] {
  if (!value) return [];
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}
function serializePlatforms(values: string[]): string {
  return values.join(', ');
}

import { markContentDeleted, removeContent, getDeletedContent, getSavedContent, saveContent as persistContent, hydrateRemoteContent, type DashboardProfile } from '@/lib/content-sync';
import { ContentCalendar } from '@/components/content-calendar';
import { OwnerAvatar } from '@/components/owner-avatar';
import { OWNER_OPTIONS, hasOwner, parseOwners, serializeOwners } from '@/lib/owners';

const baseTypes = ['Carrossel', 'Estático', 'Reels'];

const columnIds: ColumnId[] = ['parado', 'criacao', 'aprovacao', 'agendados'];
const columnTone: Record<ColumnId, Card['tone']> = { parado: 'gray', criacao: 'blue', aprovacao: 'amber', agendados: 'green' };
const monthAbbreviations = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function toColumnId(status?: string): ColumnId {
  return columnIds.includes(status as ColumnId) ? (status as ColumnId) : 'parado';
}

function getCardMonth(date: string): { month: number; year: number } | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { month: Number(date.slice(5, 7)) - 1, year: Number(date.slice(0, 4)) };
  }
  const now = new Date();
  if (date === 'Hoje') return { month: now.getMonth(), year: now.getFullYear() };
  const abbreviated = date.toLowerCase().match(/^\d{1,2}\s+([a-zç]{3})/);
  const month = abbreviated ? monthAbbreviations.indexOf(abbreviated[1]) : -1;
  return month >= 0 ? { month, year: now.getFullYear() } : null;
}

function filterDeletedCards(cards: Record<ColumnId, Card[]>, profile: DashboardProfile) {
  const deleted = getDeletedContent(profile);
  return Object.fromEntries(Object.entries(cards).map(([column, items]) => [
    column,
    items.filter((card) => !deleted.has(card.title)),
  ])) as Record<ColumnId, Card[]>;
}

export function ContentKanban({ profile = 'guilherme', initialView = 'kanban' }: { profile?: 'guilherme'; initialView?: 'kanban' | 'lista' | 'calendario' }) {
  const [cards, setCards] = useState<Record<ColumnId, Card[]>>({
    parado: [],
    criacao: [],
    aprovacao: [],
    agendados: [],
  });

  const [showForm, setShowForm] = useState(false);
  const [editingCard, setEditingCard] = useState<{ card: Card; column: ColumnId } | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [dragged, setDragged] = useState<{ card: Card; from: ColumnId } | null>(null);
  const [viewDate, setViewDate] = useState(() => ({
    month: new Date().getMonth(),
    year: new Date().getFullYear(),
  }));
  const { month: monthIndex, year: viewYear } = viewDate;
  const [view, setView] = useState<'kanban' | 'lista' | 'calendario'>(initialView);
  const [filterOwner, setFilterOwner] = useState('todos');
  const [filterType, setFilterType] = useState('todos');
  const [contentExpanded, setContentExpanded] = useState(false);
  const contentEditorRef = useRef<HTMLDivElement>(null);

  const runContentCommand = (command: string, value?: string) => {
    contentEditorRef.current?.focus();
    execEditorCommand(command, value);
    if (contentEditorRef.current) {
      updateForm('content', contentEditorRef.current.innerHTML);
    }
  };

  const handleContentInput = (event: FormEvent<HTMLDivElement>) => {
    updateForm('content', event.currentTarget.innerHTML);
  };

  useEffect(() => {
    if (!showForm) setContentExpanded(false);
  }, [showForm]);

  // Só reescreve o DOM quando o valor mudou por fora do editor; reescrever a cada tecla joga o cursor para o início.
  useEffect(() => {
    const editor = contentEditorRef.current;
    if (editor && editor.innerHTML !== form.content) editor.innerHTML = form.content;
  }, [form.content, showForm]);

  const openEditor = (card: Card, column: ColumnId) => {
    const saved = getSavedContent(profile).find((item) => item.id === card.id || item.title === card.title);
    setEditingCard({ card, column });
    setForm({
      ...emptyForm,
      theme: card.title,
      date: card.date === 'Sem prazo' ? '' : card.date,
      type: card.type,
      owner: serializeOwners(parseOwners(card.owner)) || emptyForm.owner,
      idea: saved?.idea ?? '',
      content: saved?.content ?? '',
      caption: saved?.caption ?? '',
      canvaLink: saved?.canvaLink ?? '',
      observation: saved?.observation ?? '',
      status: column,
      platforms: (() => {
        const items = parsePlatforms(saved?.platform);
        if (!items.length) return saved ? [] : emptyForm.platforms;
        const known = items.filter((item) => basePlatforms.includes(item));
        return items.length > known.length ? [...known, 'Outro'] : known;
      })(),
      otherPlatform: parsePlatforms(saved?.platform).filter((item) => !basePlatforms.includes(item)).join(', '),
    });
    setShowForm(true);
  };

  const togglePlatform = (name: string) => {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(name) ? prev.platforms.filter((item) => item !== name) : [...prev.platforms, name],
    }));
  };

  const formPlatformValue = () => serializePlatforms([
    ...form.platforms.filter((item) => item !== 'Outro'),
    ...(form.platforms.includes('Outro') ? parsePlatforms(form.otherPlatform) : []),
  ]);

  const toggleOwner = (name: string) => {
    setForm((prev) => {
      const current = parseOwners(prev.owner);
      if (current.includes(name)) {
        if (current.length === 1) return prev;
        return { ...prev, owner: serializeOwners(current.filter((item) => item !== name)) };
      }
      return { ...prev, owner: serializeOwners([...current, name]) };
    });
  };

  useEffect(() => {
    hydrateRemoteContent(profile);
    setCards({ parado: [], criacao: [], aprovacao: [], agendados: [] });
  }, [profile]);

  useEffect(() => {
    const loadSaved = () => {
      const deleted = getDeletedContent(profile);
      const saved = getSavedContent(profile).filter((item) => !deleted.has(item.title));
      if (!saved.length) return;

      setCards((current) => {
        const next = Object.fromEntries(columnIds.map((columnId) => [
          columnId,
          current[columnId].filter((card) => !saved.some((item) => item.id === card.id || item.title === card.title)),
        ])) as Record<ColumnId, Card[]>;
        for (const item of saved) {
          const columnId = toColumnId(item.status);
          next[columnId] = [...next[columnId], {
            id: item.id,
            title: item.title,
            type: item.type,
            date: item.date || 'Sem prazo',
            owner: item.owner,
            tag: item.platform || '',
            tone: columnTone[columnId],
          }];
        }
        return next;
      });
    };

    loadSaved();
    window.addEventListener('content-data-updated', loadSaved);
    return () => window.removeEventListener('content-data-updated', loadSaved);
  }, [profile]);

  const deleteCard = (columnId: ColumnId, cardToDelete: Card) => {
    if (!window.confirm(`Excluir o conteúdo “${cardToDelete.title}”?`)) return;
  markContentDeleted(profile, cardToDelete.title);
  removeContent(profile, cardToDelete.title);
  setCards((current) => ({
      ...current,
      [columnId]: current[columnId].filter((card) => card !== cardToDelete),
    }));
    window.dispatchEvent(new CustomEvent('content-deleted', {
      detail: { title: cardToDelete.title, owner: cardToDelete.owner, profile },
    }));
    window.dispatchEvent(new CustomEvent('dashboard-data-updated', {
      detail: { type: 'content-deleted', profile, title: cardToDelete.title },
    }));
  };

  const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const columns = [
    { id: 'parado', title: 'Parado', color: 'bg-mid', background: 'bg-secondary' },
    { id: 'criacao', title: 'Em Criação', color: 'bg-petrol', background: 'bg-secondary' },
    { id: 'aprovacao', title: 'Aprovação', color: 'bg-orange', background: 'bg-secondary' },
    { id: 'agendados', title: 'Agendados', color: 'bg-petrol', background: 'bg-secondary' },
  ];

  const updateForm = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const getDeadlineStatus = (card: Card, columnId: ColumnId) => {
    if (columnId === 'agendados') {
      return { color: 'bg-petrol', label: 'Agendado' };
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(card.date)) {
      const deadline = new Date(`${card.date}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const daysLeft = Math.ceil((deadline.getTime() - today.getTime()) / 86400000);
      if (daysLeft <= 5) return { color: 'bg-red-500', label: daysLeft < 0 ? 'Atrasado' : 'Urgente' };
      if (daysLeft <= 7) return { color: 'bg-orange', label: 'Atenção' };
    }
    return { color: 'bg-orange', label: card.tag };
  };

  const moveCard = (to: ColumnId) => {
    if (dragged) {
      const { card, from } = dragged;
      if (from !== to) {
        setCards((prev) => ({
          ...prev,
          [from]: prev[from].filter((c) => c.title !== card.title),
          [to]: [...prev[to], { ...card, tone: columnTone[to] }],
        }));
        const savedItem = getSavedContent(profile).find((item) => item.id === card.id || item.title === card.title);
        if (savedItem) persistContent(profile, { ...savedItem, status: to });
      }
      setDragged(null);
    }
  };

  const saveContent = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedCard: Card = {
      title: form.theme,
      type: form.type,
      date: form.date || 'Sem prazo',
      owner: form.owner,
      tag: form.observation || '',
        tone: editingCard?.card.tone || 'gray',
        id: editingCard?.card.id || `${profile}-${form.theme}`,
    };

    const parsedDate = form.date ? new Date(`${form.date}T12:00:00`) : null;
    const hasValidDate = parsedDate !== null && !Number.isNaN(parsedDate.getTime());
    const platformValue = formPlatformValue();
    updatedCard.tag = platformValue;
    updatedCard.tone = columnTone[form.status];

    const savedFields = {
      title: updatedCard.title,
      type: updatedCard.type,
      date: form.date || undefined,
      owner: updatedCard.owner,
      platform: platformValue,
      content: form.content,
      caption: form.caption,
      canvaLink: form.canvaLink,
      idea: form.idea,
      observation: form.observation,
      status: form.status,
    };

    if (hasValidDate) setViewDate({ month: parsedDate.getMonth(), year: parsedDate.getFullYear() });

    if (editingCard) {
      persistContent(profile, {
        id: editingCard.card.id || `${profile}-${editingCard.card.title}`,
        ...savedFields,
        month: hasValidDate ? parsedDate.getMonth() : undefined,
        day: hasValidDate ? parsedDate.getDate() : undefined,
      });
    } else {
      persistContent(profile, {
        id: `${profile}-${updatedCard.title}`,
        ...savedFields,
        month: hasValidDate ? parsedDate.getMonth() : monthIndex,
        day: hasValidDate ? parsedDate.getDate() : undefined,
      });
      window.dispatchEvent(new CustomEvent('content-created', { detail: {
        title: updatedCard.title,
        month: hasValidDate ? parsedDate.getMonth() : monthIndex,
        year: hasValidDate ? parsedDate.getFullYear() : viewYear,
        date: hasValidDate ? parsedDate.getDate() : undefined,
        type: updatedCard.type,
        owner: updatedCard.owner,
        status: form.status,
        time: undefined,
        content: form.content,
        idea: form.idea,
        platform: platformValue,
        observation: form.observation,
      } }));
    }

    setCards((prev) => {
      const originalTitle = editingCard?.card.title ?? updatedCard.title;
      const withoutOld = Object.fromEntries(columnIds.map((columnId) => [
        columnId,
        prev[columnId].filter((card) => card.title !== originalTitle && card.title !== updatedCard.title),
      ])) as Record<ColumnId, Card[]>;
      return { ...withoutOld, [form.status]: [...withoutOld[form.status], updatedCard] };
    });
    setForm(emptyForm);
    setEditingCard(null);
    setShowForm(false);
  };

  const visibleCards = Object.fromEntries(
    Object.entries(cards).map(([column, items]) => [
      column,
      items.filter((card) => {
        if (filterOwner !== 'todos' && !hasOwner(card.owner, filterOwner)) return false;
        if (filterType !== 'todos' && card.type !== filterType) return false;
        const cardMonth = getCardMonth(card.date);
        if (!cardMonth) return true;
        return cardMonth.month === monthIndex && cardMonth.year === viewYear;
      }),
    ]),
  ) as Record<ColumnId, Card[]>;

  const typeOptions = Array.from(new Set([...baseTypes, ...Object.values(cards).flat().map((card) => card.type)])).filter(Boolean);

  const deleteContent = () => {
    if (!editingCard) return;
    const { card, column } = editingCard;
    if (!window.confirm(`Excluir o conteúdo “${card.title}”?`)) return;

  markContentDeleted(profile, card.title);
  removeContent(profile, card.title);
  setCards((prev) => ({
      ...prev,
      [column]: prev[column].filter((item) => item.title !== card.title),
    }));
    setEditingCard(null);
    setForm(emptyForm);
    setShowForm(false);
    window.dispatchEvent(new CustomEvent('content-deleted', {
      detail: { title: card.title, owner: card.owner, profile },
    }));
    window.dispatchEvent(new CustomEvent('dashboard-data-updated', {
      detail: { type: 'content-deleted', profile, title: card.title },
    }));
  };

  const totalVisible = Object.values(visibleCards).flat().length;

  return (
    <section className="min-h-screen bg-background p-6 lg:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Fluxo de trabalho</p>
          <h1 className="mt-1 text-3xl font-bold text-foreground">Conteúdos</h1>
          <p className="mt-2 text-sm text-muted-foreground">Organize, acompanhe e mova cada conteúdo até a publicação.</p>
        </div>
        <button
          onClick={() => { setEditingCard(null); setForm(emptyForm); setShowForm(true); }}
          className="!flex !items-center !gap-2 !rounded-lg !border !border-mid !bg-ink !px-4 !py-2.5 !text-sm !font-medium !text-white !shadow-md transition hover:!bg-ink"
        >
          <Plus size={18} />
          Novo conteúdo
        </button>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1" aria-label="Modo de visualização">
          <button type="button" onClick={() => setView('kanban')} className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition ${view === 'kanban' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}><LayoutGrid size={15} /> Quadro</button>
          <button type="button" onClick={() => setView('lista')} className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition ${view === 'lista' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}><List size={15} /> Lista</button>
          <button type="button" onClick={() => setView('calendario')} className={`flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition ${view === 'calendario' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}><CalendarDays size={15} /> Calendário</button>
        </div>

        <span className="hidden h-6 w-px bg-border sm:block" aria-hidden />
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative flex items-center">
            <span className="sr-only">Filtrar por pessoa</span>
            <Users size={14} className="pointer-events-none absolute left-3 text-muted-foreground" />
            <select
              value={filterOwner}
              onChange={(event) => setFilterOwner(event.target.value)}
              className="h-9 cursor-pointer appearance-none rounded-lg border border-border bg-background py-0 pl-8 pr-8 text-xs font-semibold text-foreground transition hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="todos">Todas as pessoas</option>
              {OWNER_OPTIONS.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronRight size={13} className="pointer-events-none absolute right-3 rotate-90 text-muted-foreground" />
          </label>
          <label className="relative flex items-center">
            <span className="sr-only">Filtrar por tipo de conteúdo</span>
            <Tag size={14} className="pointer-events-none absolute left-3 text-muted-foreground" />
            <select
              value={filterType}
              onChange={(event) => setFilterType(event.target.value)}
              className="h-9 cursor-pointer appearance-none rounded-lg border border-border bg-background py-0 pl-8 pr-8 text-xs font-semibold text-foreground transition hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="todos">Todos os tipos</option>
              {typeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
            <ChevronRight size={13} className="pointer-events-none absolute right-3 rotate-90 text-muted-foreground" />
          </label>
          {(filterOwner !== 'todos' || filterType !== 'todos') && (
            <button
              type="button"
              onClick={() => { setFilterOwner('todos'); setFilterType('todos'); }}
              className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X size={13} /> Limpar
            </button>
          )}
        </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-4">
          {view === 'kanban' && (
            <div className="flex items-center gap-1 rounded-lg bg-muted p-1" aria-label="Mês de prazo">
              <button
                type="button"
                aria-label="Mês anterior"
                onClick={() => setViewDate((current) => {
                  const next = new Date(current.year, current.month - 1, 1);
                  return { month: next.getMonth(), year: next.getFullYear() };
                })}
                className="rounded-md p-1.5 text-muted-foreground transition hover:bg-background hover:text-foreground"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="min-w-32 rounded-md bg-background px-3 py-1.5 text-center text-xs font-semibold text-foreground shadow-sm">
                {months[monthIndex]} {viewYear}
              </span>
              <button
                type="button"
                aria-label="Próximo mês"
                onClick={() => setViewDate((current) => {
                  const next = new Date(current.year, current.month + 1, 1);
                  return { month: next.getMonth(), year: next.getFullYear() };
                })}
                className="rounded-md p-1.5 text-muted-foreground transition hover:bg-background hover:text-foreground"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          <div className="flex items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-primary" />
            <strong className="text-foreground">{totalVisible} {totalVisible === 1 ? 'conteúdo' : 'conteúdos'}</strong> no pipeline
          </div>
        </div>
      </div>

      {view === 'lista' && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="hidden grid-cols-[1fr_150px_150px_180px] gap-4 border-b border-border bg-muted/40 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid"><span>Conteúdo</span><span>Status</span><span>Data</span><span>Plataforma</span></div>
          <div className="divide-y divide-border">
            {columns.flatMap((column) => visibleCards[column.id as ColumnId].map((card) => ({ ...card, status: column.title, column: column.id as ColumnId }))).map((card) => (
              <button key={card.id ?? `${card.column}-${card.title}`} type="button" onClick={() => openEditor(card, card.column)} className="grid w-full gap-2 px-5 py-4 text-left transition hover:bg-muted/40 md:grid-cols-[1fr_150px_150px_180px] md:items-center md:gap-4">
                <span className="flex items-center gap-3"><OwnerAvatar owner={card.owner} size={32} /><span><strong className="block text-sm text-foreground">{card.title}</strong><span className="text-xs text-muted-foreground">{card.type}</span></span></span><span className="text-sm text-muted-foreground">{card.status}</span><span className="text-sm text-muted-foreground">{card.date}</span><span className="text-sm text-muted-foreground">{card.tag}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {view === 'calendario' && <div className="rounded-xl border border-border bg-card p-2 shadow-sm"><ContentCalendar profile={profile} filterOwner={filterOwner} filterType={filterType} onContentClick={(item) => openEditor({ id: item.id, title: item.title, type: item.type, date: item.year ? `${item.year}-${String(item.month + 1).padStart(2, '0')}-${String(item.date).padStart(2, '0')}` : '', owner: item.owner, tag: item.observation ?? '', tone: item.status === 'agendados' ? 'green' : item.status === 'aprovacao' ? 'amber' : item.status === 'criacao' ? 'blue' : 'gray' }, toColumnId(item.status))} onCommemorativeClick={(item) => { setEditingCard(null); setForm({ ...emptyForm, date: `${item.year}-${String(item.month + 1).padStart(2, '0')}-${String(item.date).padStart(2, '0')}`, observation: item.title }); setShowForm(true); }} /></div>}

      {view === 'kanban' && <div className="grid gap-6 overflow-x-auto pb-4 lg:grid-cols-4">
        {columns.map((column) => (
          <div
            key={column.id}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => moveCard(column.id as ColumnId)}
            className={`kanban-column min-w-[270px] overflow-hidden rounded-xl ${column.background}`}
          >
            <div className={`flex items-center justify-between px-4 py-2.5 text-white ${column.color}`}>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">{column.title}</h3>
                <span className="text-sm font-medium opacity-80">
                  {visibleCards[column.id as ColumnId].length}
                </span>
              </div>
              <button
                aria-label={`Opções de ${column.title}`}
                className="rounded-md p-1 text-white/80 transition hover:bg-white/20 hover:text-white"
              >
                <MoreHorizontal size={17} />
              </button>
            </div>
            <div className="space-y-3 p-3">
              {visibleCards[column.id as ColumnId].map((card) => (
                <article
                  key={card.id ?? `${column.id}-${card.title}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEditor(card, column.id as ColumnId)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openEditor(card, column.id as ColumnId);
                    }
                  }}
                  draggable
                  onDragStart={() => setDragged({ card, from: column.id as ColumnId })}
                  className="flex min-h-[124px] cursor-grab flex-col gap-2.5 rounded-lg border border-border bg-card p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:cursor-grabbing"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-muted px-2 py-1 text-[11px] font-medium leading-none text-muted-foreground">
                      {card.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Excluir ${card.title}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteCard(column.id as ColumnId, card);
                        }}
                        onPointerDown={(event) => event.stopPropagation()}
                        className="rounded-md p-1.5 text-muted-foreground transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={14} />
                      </button>
                      <GripVertical size={16} className="text-muted-foreground/60" />
                    </div>
                  </div>
                  <h4 className="line-clamp-2 text-sm font-semibold leading-5 text-foreground">{card.title}</h4>
                  <div className="mt-auto flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs leading-none text-muted-foreground">
                      <CalendarDays size={13} className="shrink-0" /> {card.date}
                    </div>
                    <OwnerAvatar owner={card.owner} size={26} />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" aria-label={`Status do prazo: ${getDeadlineStatus(card, column.id as ColumnId).label}`}>
                      <div className={`h-full w-full rounded-full ${getDeadlineStatus(card, column.id as ColumnId).color}`} />
                    </div>
                    {card.tag && (
                      <span className="shrink-0 whitespace-nowrap text-[10px] font-medium leading-none text-muted-foreground">{card.tag}</span>
                    )}
                  </div>
                </article>
              ))}
              <button
                onClick={() => { setEditingCard(null); setForm({ ...emptyForm, status: column.id as ColumnId }); setShowForm(true); }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card/70 py-3 text-xs font-medium text-foreground transition hover:border-mid hover:bg-card hover:text-foreground"
              >
                <Plus size={15} /> Adicionar conteúdo
              </button>
            </div>
          </div>
        ))}
      </div>}

      {showForm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/40 p-4">
          <form
            onSubmit={saveContent}
            className="flex max-h-[92vh] w-full max-w-5xl min-w-0 flex-col overflow-x-hidden overflow-y-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
              <div>
                <p className="text-sm font-medium text-primary">{editingCard ? 'Editar conteúdo' : 'Novo conteúdo'}</p>
                <h3 className="mt-0.5 text-2xl font-bold text-foreground">{editingCard ? 'Detalhes da publicação' : 'Criar publicação'}</h3>
              </div>
              <button
                type="button"
                aria-label="Fechar formulário"
                onClick={() => setShowForm(false)}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
              >
                <X size={19} />
              </button>
            </div>

            <div className="grid min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto md:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
              <div className="min-w-0 space-y-5 border-b border-border bg-muted/40 p-6 md:border-b-0 md:border-r">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Configurações</p>

                <label className="block space-y-2 text-sm font-medium">
                  Data da Postagem
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => updateForm('date', e.target.value)}
                    className="field"
                  />
                </label>

                <label className="block space-y-2 text-sm font-medium">
                  Tipo de Conteúdo
                  <select value={form.type} onChange={(e) => updateForm('type', e.target.value)} className="field">
                    {Array.from(new Set([...baseTypes, form.type])).map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Status</legend>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {columns.map((column) => {
                      const active = form.status === column.id;
                      return (
                        <button
                          key={column.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setForm((prev) => ({ ...prev, status: column.id as ColumnId }))}
                          className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${active ? `${column.color} border-transparent text-white shadow-sm` : 'border-border bg-card text-muted-foreground hover:bg-muted'}`}
                        >
                          {!active && <span className={`h-2 w-2 rounded-full ${column.color}`} />}
                          {column.title}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Plataforma <span className="font-normal text-muted-foreground">(escolha uma ou mais)</span></legend>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {[...basePlatforms, 'Outro'].map((name) => {
                      const checked = form.platforms.includes(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => togglePlatform(name)}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${checked ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground hover:bg-muted'}`}
                        >
                          {checked && <Check size={13} className="text-primary" />}
                          {name}
                        </button>
                      );
                    })}
                  </div>
                  {form.platforms.includes('Outro') && (
                    <input
                      required
                      value={form.otherPlatform}
                      onChange={(e) => updateForm('otherPlatform', e.target.value)}
                      placeholder="Qual plataforma? (separe por vírgula)"
                      aria-label="Outra plataforma"
                      className="field"
                    />
                  )}
                </fieldset>

                <label className="block space-y-2 text-sm font-medium">
                  Ideias e Referências
                  <textarea
                    value={form.idea}
                    onChange={(e) => updateForm('idea', e.target.value)}
                    placeholder="Link ou descrição da referência"
                    className="field min-h-[80px] resize-none"
                  />
                </label>

                <label className="block space-y-2 text-sm font-medium">
                  Observação
                  <textarea
                    value={form.observation}
                    onChange={(e) => updateForm('observation', e.target.value)}
                    placeholder="Adicione uma observação"
                    className="field min-h-[80px] resize-none"
                  />
                </label>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Responsável <span className="font-normal text-muted-foreground">(escolha um ou mais)</span></legend>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {OWNER_OPTIONS.map((name) => {
                      const checked = parseOwners(form.owner).includes(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => toggleOwner(name)}
                          className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-semibold transition ${checked ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-card text-muted-foreground hover:bg-muted'}`}
                        >
                          <OwnerAvatar owner={name} size={24} />
                          {name}
                          {checked && <Check size={13} className="text-primary" />}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              <div className="min-w-0 space-y-5 overflow-x-hidden p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Conteúdo</p>

                <label className="block space-y-2 text-sm font-medium">
                  Tema do Conteúdo
                  <input
                    required
                    value={form.theme}
                    onChange={(e) => updateForm('theme', e.target.value)}
                    placeholder="Ex.: Ansiedade no dia a dia"
                    className="field"
                  />
                </label>

                <div className="space-y-2">
                  <label htmlFor="canva-link" className="text-sm font-medium">Link Canva</label>
                  <div className="flex items-center gap-2">
                    <input
                      id="canva-link"
                      type="url"
                      value={form.canvaLink}
                      onChange={(e) => updateForm('canvaLink', e.target.value)}
                      placeholder="Cole aqui o link do conteúdo no Canva"
                      className="field"
                    />
                    {form.canvaLink && (
                      <a
                        href={form.canvaLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Abrir link do Canva"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <ExternalLink size={16} />
                      </a>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="content-text" className="text-sm font-medium">Conteúdo</label>
                    <button
                      type="button"
                      onClick={() => setContentExpanded((current) => !current)}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      {contentExpanded ? 'Ver menos' : 'Ver mais'}
                    </button>
                  </div>
  <div className="overflow-hidden rounded-lg border border-border bg-background focus-within:ring-2 focus-within:ring-primary/20">
  <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/40 p-2" role="toolbar" aria-label="Formatação do conteúdo">
  <button type="button" onClick={() => runContentCommand('bold')} aria-label="Negrito" className="flex size-8 items-center justify-center rounded-md text-sm font-bold text-foreground transition hover:bg-background">B</button>
  <button type="button" onClick={() => runContentCommand('italic')} aria-label="Itálico" className="flex size-8 items-center justify-center rounded-md text-sm italic text-foreground transition hover:bg-background">I</button>
  <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
  <label className="sr-only" htmlFor="content-font-size">Tamanho da letra</label>
  <select id="content-font-size" defaultValue="3" onChange={(event) => runContentCommand('fontSize', event.target.value)} className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30">
    <option value="2">Pequena</option>
    <option value="3">Normal</option>
    <option value="4">Grande</option>
    <option value="5">Muito grande</option>
  </select>
  <label className="ml-1 flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2 text-xs text-muted-foreground">
    Cor da letra
    <input type="color" defaultValue="#111827" onChange={(event) => runContentCommand('foreColor', event.target.value)} aria-label="Cor da letra" className="size-5 cursor-pointer border-0 bg-transparent p-0" />
  </label>
  <button type="button" onClick={() => runContentCommand('removeFormat')} className="ml-auto rounded-md px-2 py-1.5 text-xs text-muted-foreground transition hover:bg-background hover:text-foreground">Limpar formatação</button>
  </div>
  <div
    ref={contentEditorRef}
    id="content-text"
    contentEditable
    suppressContentEditableWarning
    onInput={handleContentInput}
    data-placeholder="Descreva o conteúdo aqui (textos de cada card, indicações visuais...)"
    className={`prose prose-sm max-w-none break-words [overflow-wrap:anywhere] overflow-x-hidden overflow-y-auto px-3 py-3 text-sm text-foreground outline-none [&:empty]:before:text-muted-foreground [&:empty]:before:content-[attr(data-placeholder)] ${contentExpanded ? 'min-h-[380px]' : 'min-h-[120px] max-h-[180px]'}`}
    role="textbox"
    aria-label="Conteúdo"
  />
  </div>
                </div>

                <label className="block space-y-2 text-sm font-medium">
                  Legenda do Conteúdo
                  <textarea
                    value={form.caption}
                    onChange={(e) => updateForm('caption', e.target.value)}
                    placeholder="Escreva aqui a legenda que será publicada"
                    className="field min-h-[140px] resize-none"
                  />
                </label>
              </div>
            </div>

            <div className="flex gap-3 border-t border-border bg-card px-6 py-4">
              {editingCard && (
                <button
                  type="button"
                  onClick={deleteContent}
                  className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                >
                  Excluir
                </button>
              )}
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90"
              >
                {editingCard ? 'Salvar alterações' : 'Criar conteúdo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export default ContentKanban;
