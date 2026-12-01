'use client'

import { useCallback, useState } from 'react'
import { Check, ListPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { addDays, useActionTasks, type ActionTask } from '@/lib/action-tasks'
import type { Issue, Severity } from '@/lib/funnel-diagnosis'
import { TaskDialog, type TaskForm } from '@/components/funnel/task-dialog'

type TaskDraft = Pick<ActionTask, 'sourceKey' | 'title' | 'reason' | 'owner' | 'priority'> & { dueInDays: number }

export const OWNER_BY_AREA: Record<Issue['area'], string> = { Comercial: 'Guilherme', Marketing: 'Marketing', Funil: 'Guilherme' }
export const DUE_BY_SEVERITY: Record<Severity, number> = { critico: 1, atencao: 3, ok: 7 }

export function issueToDraft(issue: Issue): TaskDraft {
  return {
    sourceKey: `issue:${issue.id}`,
    title: issue.action,
    reason: issue.title,
    owner: OWNER_BY_AREA[issue.area],
    priority: issue.severity,
    dueInDays: DUE_BY_SEVERITY[issue.severity],
  }
}

export function AddTaskButton({
  draft,
  label = 'Criar tarefa',
  size = 'sm',
  iconOnly = false,
}: {
  draft: TaskDraft
  label?: string
  size?: 'sm' | 'default'
  iconOnly?: boolean
}) {
  const { tasks, addTask, updateTask, removeTask } = useActionTasks()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  const matches = tasks.filter((item) => item.sourceKey === draft.sourceKey)
  const task = matches.find((item) => item.status !== 'done' && item.status !== 'closed') ?? matches[matches.length - 1]
  const done = task?.status === 'done' || task?.status === 'closed'
  const statusLabel = done ? 'Concluída' : 'No plano'

  const initial: TaskForm = task
? { title: task.title, reason: task.reason, description: task.description ?? task.reason, checklist: task.checklist ?? [], checklistDone: task.checklistDone ?? [], platform: Array.isArray(task.platform) ? task.platform.join(', ') : task.platform ?? '', owner: Array.isArray(task.owner) ? task.owner.join(', ') : task.owner, due: task.due, priority: task.priority, status: task.status }
  : { title: draft.title, reason: draft.reason, description: draft.reason, checklist: [], platform: '', owner: Array.isArray(draft.owner) ? draft.owner.join(', ') : draft.owner, due: addDays(draft.dueInDays), priority: draft.priority, status: 'todo' }

  const save = (form: TaskForm) => {
    if (task) updateTask(task.id, form)
    else addTask({ sourceKey: draft.sourceKey, ...form })
    close()
  }

  return (
    <>
      <Button
        type="button"
        size={iconOnly ? 'icon' : size}
        aria-haspopup="dialog"
        aria-label={task ? `${statusLabel}. Abrir para editar ou excluir` : label}
        title={task ? `${statusLabel}. Clique para editar ou excluir` : label}
        onClick={() => setOpen(true)}
        className={task ? 'bg-(--status-good) text-primary-foreground hover:bg-(--status-good) hover:brightness-110' : undefined}
      >
        {task ? <Check size={16} /> : <ListPlus size={16} />}
        {!iconOnly && (task ? statusLabel : label)}
      </Button>
      {open && (
        <TaskDialog
          mode={task ? 'edit' : 'create'}
          initial={initial}
          onSave={save}
          onDelete={task ? () => { removeTask(task.id); close() } : undefined}
          onClose={close}
        />
      )}
    </>
  )
}
