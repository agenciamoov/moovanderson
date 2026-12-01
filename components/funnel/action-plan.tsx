'use client'

import { useMemo, useState } from 'react'
import { Archive, Check, CheckCircle2, Columns3, ListChecks, List, Megaphone, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { getTaskOwners } from '@/components/funnel/task-dialog'
import { SimpleTaskDialog, type SimpleTaskForm } from '@/components/funnel/simple-task-dialog'
import { Button } from '@/components/ui/button'
import { useFunnel } from '@/hooks/use-funnel'
import { useActionTasks, type ActionTask, type TaskStatus } from '@/lib/action-tasks'
import { PageHeader } from '@/components/funnel/shared'
import { Ring } from '@/components/funnel/charts'

type BoardColumn = 'todo' | 'doing' | 'done'
type ViewMode = 'list' | 'kanban'

const COLUMNS: { status: BoardColumn; label: string; header: string }[] = [
  { status: 'todo', label: 'A fazer', header: 'bg-mid' },
  { status: 'doing', label: 'Em andamento', header: 'bg-orange' },
  { status: 'done', label: 'Finalizado', header: 'bg-petrol' },
]

const OWNER_PHOTOS: Record<string, string> = { Guilherme: '/team/guilherme.png', Edna: '/team/edna.png' }
const PRIORITY_RANK = { critico: 0, atencao: 1, ok: 2 } as const

const isFinished = (task: ActionTask) => task.status === 'done' || task.status === 'closed'
const getColumn = (task: ActionTask): BoardColumn => (isFinished(task) ? 'done' : task.status === 'doing' ? 'doing' : 'todo')
const getOwners = (task: ActionTask) => Array.from(new Set((Array.isArray(task.owner) ? task.owner : String(task.owner ?? '').split(',')).map((name) => name.trim()).filter(Boolean)))
const plainText = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const checklistProgress = (task: ActionTask) => {
  const total = task.checklist?.length ?? 0
  const done = (task.checklist ?? []).filter((_, index) => task.checklistDone?.[index]).length
  return { total, done }
}

function OwnerAvatars({ owners }: { owners: string[] }) {
  return (
    <div className="flex -space-x-2" aria-label={`Responsáveis: ${owners.join(', ')}`}>
      {owners.map((name) => OWNER_PHOTOS[name]
        ? <img key={name} src={OWNER_PHOTOS[name]} alt={`Responsável ${name}`} title={name} className="size-8 rounded-full border-2 border-card object-cover" />
        : <span key={name} className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-bold text-muted-foreground" title={name}>{name.slice(0, 2).toUpperCase()}</span>)}
    </div>
  )
}

function ChecklistBadge({ task }: { task: ActionTask }) {
  const { total, done } = checklistProgress(task)
  if (!total) return null
  return <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground"><ListChecks size={14} aria-hidden="true" />{done}/{total}</span>
}

function TaskCard({ task, onOpen, onDragStart }: { task: ActionTask; onOpen: (task: ActionTask) => void; onDragStart: (task: ActionTask) => void }) {
  const { removeTask, updateTask } = useActionTasks()
  const owners = getOwners(task)

  return (
    <li draggable onDragStart={(event) => { event.stopPropagation(); event.dataTransfer.effectAllowed = 'move'; onDragStart(task) }} className="flex min-w-0 cursor-grab flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-sm transition hover:border-primary/40 hover:shadow-md active:cursor-grabbing" onClick={() => onOpen(task)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpen(task) }} role="button" tabIndex={0}>
      <div className="flex min-w-0 items-start gap-2">
        <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-petrol" aria-hidden />
        <p className={`min-w-0 flex-1 break-words text-pretty text-sm font-bold leading-snug ${isFinished(task) ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{task.title}</p>
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); removeTask(task.id) }}
          onKeyDown={(event) => event.stopPropagation()}
          aria-label={`Remover tarefa ${task.title}`}
          className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-rose-600"
        >
          <Trash2 size={14} />
        </button>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <ChecklistBadge task={task} />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {!isFinished(task) && (
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); updateTask(task.id, { status: 'done' }) }}
              onKeyDown={(event) => event.stopPropagation()}
              aria-label={`Marcar tarefa ${task.title} como feita`}
              title="Feito"
              className="flex size-7 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-petrol hover:text-white focus-visible:bg-petrol focus-visible:text-white"
            >
              <Check size={14} aria-hidden="true" />
            </button>
          )}
          <OwnerAvatars owners={owners} />
        </div>
      </div>
      {task.status === 'done' && (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); updateTask(task.id, { status: 'closed' }) }}
          onKeyDown={(event) => event.stopPropagation()}
          className="flex h-8 w-full items-center justify-center gap-2 rounded-lg bg-petrol px-3 text-xs font-semibold text-white transition-colors hover:bg-petrol"
        >
          <Archive size={14} aria-hidden="true" />
          Fechar tarefa
        </button>
      )}
      {task.status === 'closed' && (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); updateTask(task.id, { status: 'done' }) }}
          onKeyDown={(event) => event.stopPropagation()}
          className="flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <RotateCcw size={14} aria-hidden="true" />
          Reabrir no quadro
        </button>
      )}
    </li>
  )
}

function TaskRow({ task, onOpen }: { task: ActionTask; onOpen: (task: ActionTask) => void }) {
  const { removeTask, updateTask } = useActionTasks()
  const finished = isFinished(task)
  const snippet = plainText(task.description ?? task.reason ?? '')

  return (
    <li className="flex min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40">
      <button
        type="button"
        onClick={() => updateTask(task.id, { status: finished ? 'todo' : 'done' })}
        aria-label={finished ? `Reabrir tarefa ${task.title}` : `Marcar tarefa ${task.title} como feita`}
        aria-pressed={finished}
        className={`flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors ${finished ? 'border-petrol bg-petrol text-white' : 'border-border bg-background text-transparent hover:border-petrol hover:text-petrol'}`}
      >
        <Check size={14} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => onOpen(task)} className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
        <span className={`w-full truncate text-sm font-semibold ${finished ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{task.title}</span>
        {snippet && <span className="w-full truncate text-xs text-muted-foreground">{snippet}</span>}
      </button>
      <ChecklistBadge task={task} />
      <OwnerAvatars owners={getOwners(task)} />
      {task.status === 'done' && (
        <button type="button" onClick={() => updateTask(task.id, { status: 'closed' })} aria-label={`Fechar tarefa ${task.title}`} title="Fechar tarefa" className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-petrol"><Archive size={15} /></button>
      )}
      {task.status === 'closed' && (
        <button type="button" onClick={() => updateTask(task.id, { status: 'done' })} aria-label={`Reabrir tarefa ${task.title}`} title="Reabrir" className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-petrol"><RotateCcw size={15} /></button>
      )}
      <button type="button" onClick={() => removeTask(task.id)} aria-label={`Remover tarefa ${task.title}`} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-rose-600"><Trash2 size={15} /></button>
    </li>
  )
}

export function ActionPlanPage() {
  const { data, isValidating, refresh } = useFunnel()
  const { tasks, addTask, updateTask } = useActionTasks()
  const [view, setView] = useState<ViewMode>('list')
  const [ownerFilter, setOwnerFilter] = useState('all')
  const [showClosed, setShowClosed] = useState(false)
  const [dialog, setDialog] = useState<{ mode: 'create' } | { mode: 'edit'; task: ActionTask } | null>(null)
  const [draggedTask, setDraggedTask] = useState<ActionTask | null>(null)

  const moveTask = (column: BoardColumn) => {
    if (!draggedTask) return
    updateTask(draggedTask.id, { status: column as TaskStatus })
    setDraggedTask(null)
  }

  const ownerOptions = useMemo(() => {
    const names = new Set<string>(getTaskOwners())
    tasks.forEach((task) => getOwners(task).forEach((name) => names.add(name)))
    return Array.from(names)
  }, [tasks])

  const visibleTasks = useMemo(
    () => (ownerFilter === 'all' ? tasks : tasks.filter((task) => getOwners(task).includes(ownerFilter))),
    [tasks, ownerFilter],
  )
  const boardTasks = useMemo(
    () => visibleTasks.filter((task) => task.status !== 'closed').sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt - b.createdAt),
    [visibleTasks],
  )
  const closedTasks = useMemo(() => visibleTasks.filter((task) => task.status === 'closed'), [visibleTasks])

  const stats = useMemo(() => {
    const done = visibleTasks.filter(isFinished).length
    const doing = visibleTasks.filter((task) => task.status === 'doing').length
    const critical = visibleTasks.filter((task) => !isFinished(task) && task.priority === 'critico').length
    return { done, doing, critical, progress: visibleTasks.length ? done / visibleTasks.length : 0 }
  }, [visibleTasks])

  const dialogInitial: SimpleTaskForm = useMemo(() => {
    if (dialog?.mode === 'edit') {
      const task = dialog.task
      return {
        owner: getOwners(task),
        title: task.title,
        description: task.description ?? task.reason ?? '',
        checklist: task.checklist ?? [],
        checklistDone: (task.checklist ?? []).map((_, index) => Boolean(task.checklistDone?.[index])),
      }
    }
    return { owner: [ownerFilter === 'all' ? 'Guilherme' : ownerFilter], title: '', description: '', checklist: [], checklistDone: [] }
  }, [dialog, ownerFilter])

  const saveDialog = (form: SimpleTaskForm) => {
    if (dialog?.mode === 'edit') {
      updateTask(dialog.task.id, { title: form.title, reason: form.description, description: form.description, checklist: form.checklist, checklistDone: form.checklistDone, owner: form.owner })
    } else {
      addTask({ sourceKey: `manual:${crypto.randomUUID()}`, title: form.title, reason: form.description, description: form.description, checklist: form.checklist, checklistDone: form.checklistDone, owner: form.owner, priority: 'atencao', due: '' })
    }
    setDialog(null)
  }

  const openTask = (task: ActionTask) => setDialog({ mode: 'edit', task })

  const listGroups = COLUMNS.map((column) => ({ ...column, items: boardTasks.filter((task) => getColumn(task) === column.status) })).filter((group) => group.items.length > 0)

  return (
    <>
      <PageHeader
        eyebrow="Organização · tarefas"
        title="Tarefas"
        description="Organize suas tarefas por responsável e andamento."
        fetchedAt={data?.fetchedAt}
        loading={isValidating}
        onRefresh={() => void refresh()}
      />
      <div className="space-y-6 p-4 sm:p-8">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Progresso</p>
              <p className="mt-2 text-3xl font-bold leading-none text-foreground">{stats.done}/{visibleTasks.length}</p>
              <p className="mt-1 text-xs text-muted-foreground">tarefas concluídas</p>
            </div>
            <Ring size={72} stroke={9} value={stats.progress} color="#0e6b5f" label={`${Math.round(stats.progress * 100)}%`} />
          </div>
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><ListChecks size={14} /> Em andamento</p>
            <p className="mt-2 text-3xl font-bold leading-none text-foreground">{stats.doing}</p>
            <p className="mt-1 text-xs text-muted-foreground">sendo feitas agora</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Megaphone size={14} /> Críticas abertas</p>
            <p className="mt-2 text-3xl font-bold leading-none text-foreground">{stats.critical}</p>
            <p className="mt-1 text-xs text-muted-foreground">fazer primeiro</p>
          </div>
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nova tarefa</p>
            <Button type="button" onClick={() => setDialog({ mode: 'create' })}><Plus size={16} aria-hidden="true" /> Criar tarefa</Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filtrar tarefas por responsável" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Responsável</span>
            {['all', ...ownerOptions].map((option) => {
              const active = ownerFilter === option
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setOwnerFilter(option)}
                  className={`h-8 rounded-full border px-3 text-sm font-medium transition-colors ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}
                >
                  {option === 'all' ? 'Todos' : option}
                </button>
              )
            })}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Modo de visualização" className="flex h-8 items-center rounded-full border border-border bg-card p-0.5">
              {([{ value: 'list', label: 'Lista', Icon: List }, { value: 'kanban', label: 'Kanban', Icon: Columns3 }] as const).map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                  className={`flex h-7 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${view === value ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'}`}
                >
                  <Icon size={14} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-pressed={showClosed}
              onClick={() => setShowClosed((value) => !value)}
              className={`flex h-8 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors ${showClosed ? 'border-petrol bg-petrol text-white' : 'border-border bg-card text-foreground hover:bg-muted'}`}
            >
              <Archive size={14} aria-hidden="true" />
              Ver tarefas fechadas
              <span className={`rounded-full px-1.5 text-xs font-semibold ${showClosed ? 'bg-white/20' : 'bg-muted text-muted-foreground'}`}>{closedTasks.length}</span>
            </button>
          </div>
        </div>

        {showClosed && (
          <section aria-label="Tarefas fechadas" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between bg-petrol px-4 py-3 text-white">
              <h2 className="text-sm font-bold">Tarefas fechadas</h2>
              <span className="text-sm font-semibold text-white/90">{closedTasks.length}</span>
            </div>
            {closedTasks.length === 0 ? (
              <p className="m-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">Nenhuma tarefa fechada ainda.</p>
            ) : (
              <ul className="divide-y divide-border">
                {closedTasks.map((task) => <TaskRow key={task.id} task={task} onOpen={openTask} />)}
              </ul>
            )}
          </section>
        )}

        {view === 'list' ? (
          <div className="flex flex-col gap-4">
            {listGroups.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-card px-3 py-10 text-center text-sm text-muted-foreground">Nenhuma tarefa por aqui. Use &quot;Criar tarefa&quot; para começar.</p>
            ) : listGroups.map((group) => (
              <section key={group.status} aria-label={group.label} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                <div className={`flex items-center justify-between px-4 py-2.5 text-white ${group.header}`}>
                  <h2 className="text-sm font-bold">{group.label}</h2>
                  <span className="text-sm font-semibold text-white/90">{group.items.length}</span>
                </div>
                <ul className="divide-y divide-border">
                  {group.items.map((task) => <TaskRow key={task.id} task={task} onOpen={openTask} />)}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid min-w-0 auto-cols-[minmax(260px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2 lg:grid-flow-row lg:grid-cols-3">
            {COLUMNS.map((column) => {
              const items = boardTasks.filter((task) => getColumn(task) === column.status)
              return (
                <section key={column.status} aria-label={column.label} onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move' }} onDrop={(event) => { event.preventDefault(); moveTask(column.status) }} className="min-w-0 overflow-hidden rounded-xl bg-muted transition-colors has-[li[draggable]:active]:bg-primary/10">
                  <div className={`flex items-center justify-between px-4 py-3 text-white ${column.header}`}>
                    <h2 className="text-sm font-bold">{column.label}</h2>
                    <span className="text-sm font-semibold text-white/90">{items.length}</span>
                  </div>
                  <div className="min-h-32 p-3">
                    {items.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">Nenhuma tarefa aqui.</p>
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {items.map((task) => <TaskCard key={task.id} task={task} onOpen={openTask} onDragStart={setDraggedTask} />)}
                      </ul>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        )}

        {tasks.length > 0 && stats.done === tasks.length && (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-petrol-soft p-4 text-sm font-semibold text-petrol">
            <CheckCircle2 size={18} /> Todas as tarefas foram concluídas.
          </p>
        )}
      </div>

      {dialog && (
        <SimpleTaskDialog
          key={dialog.mode === 'edit' ? dialog.task.id : 'create'}
          mode={dialog.mode}
          initial={dialogInitial}
          onSave={saveDialog}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}
