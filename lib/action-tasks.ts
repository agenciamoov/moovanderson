'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import type { Severity } from '@/lib/funnel-diagnosis'

// "closed" é uma tarefa já finalizada que foi arquivada: sai do quadro e só aparece em "Ver tarefas fechadas".
export type TaskStatus = 'todo' | 'doing' | 'done' | 'closed'

export type ActionTask = {
  id: string
  sourceKey: string
  title: string
  reason: string
  description?: string
  checklist?: string[]
  checklistDone?: boolean[]
  platform?: string | string[]
  owner: string | string[]
  due: string
  status: TaskStatus
  priority: Severity
  createdAt: number
}

const STORAGE_KEY = 'funnel-action-tasks'
const ACTIVE_TENANT = 'guilherme'

export function setActiveTenant() {
  cachedRaw = undefined
  cachedTasks = EMPTY
}

const EMPTY: ActionTask[] = []
const listeners = new Set<() => void>()
let cachedRaw: string | null | undefined
let cachedTasks: ActionTask[] = EMPTY

// O banco devolve null em colunas vazias (due, owner, priority...); a interface espera strings.
function normalizeTask(task: ActionTask): ActionTask {
  return {
    ...task,
    sourceKey: task.sourceKey ?? `remote:${task.id}`,
    title: task.title ?? '',
    reason: task.reason ?? '',
    due: task.due ? String(task.due).slice(0, 10) : '',
    owner: task.owner ?? 'Guilherme',
    status: task.status === 'doing' || task.status === 'done' || task.status === 'closed' ? task.status : 'todo',
    priority: task.priority === 'critico' || task.priority === 'ok' ? task.priority : 'atencao',
    checklist: task.checklist ?? [],
    checklistDone: task.checklistDone ?? [],
    createdAt: Number(task.createdAt) || Date.now(),
  }
}

function readTasks(): ActionTask[] {
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (raw !== cachedRaw) {
    cachedRaw = raw
    try {
      cachedTasks = raw ? (JSON.parse(raw) as ActionTask[]) : EMPTY
    } catch {
      cachedTasks = EMPTY
    }
  }
  return cachedTasks
}

function writeTasks(next: ActionTask[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export const addDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

// Alterações locais ainda não confirmadas pelo servidor: uma busca remota atrasada não pode apagá-las.
const pendingSaves = new Map<string, ActionTask>()
const pendingDeletes = new Set<string>()
let remoteLoad: Promise<void> | null = null

function applyRemote(remote: ActionTask[]) {
  const merged = remote
    .map(normalizeTask)
    .filter((task) => !pendingDeletes.has(task.id))
    .map((task) => pendingSaves.get(task.id) ?? task)
  const known = new Set(merged.map((task) => task.id))
  pendingSaves.forEach((task) => { if (!known.has(task.id)) merged.push(task) })
  writeTasks(merged)
}

function loadRemote() {
  if (remoteLoad) return remoteLoad
  remoteLoad = fetch(`/api/action-tasks?profile=${ACTIVE_TENANT}`, { cache: 'no-store' })
    .then(async (response) => { if (response.ok) applyRemote(await response.json() as ActionTask[]) })
    .catch(() => undefined)
    .finally(() => { remoteLoad = null })
  return remoteLoad
}

function persist(task: ActionTask) {
  pendingSaves.set(task.id, task)
  void fetch('/api/action-tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...task, profile: ACTIVE_TENANT }) })
    .then((response) => {
      if (!response.ok) return console.error('Não foi possível salvar a tarefa', response.status)
      if (pendingSaves.get(task.id) === task) pendingSaves.delete(task.id)
    })
    .catch((error) => console.error('Não foi possível salvar a tarefa', error))
}

export function useActionTasks() {
  const tasks = useSyncExternalStore(subscribe, readTasks, () => EMPTY)

  useEffect(() => {
    void loadRemote()
    const onFocus = () => void loadRemote()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  const addTask = useCallback((task: Omit<ActionTask, 'id' | 'createdAt' | 'status'> & { status?: TaskStatus }) => {
    const current = readTasks()
    if (current.some((item) => item.sourceKey === task.sourceKey && item.status !== 'done' && item.status !== 'closed')) return false
    const next = { ...task, status: task.status ?? 'todo', id: crypto.randomUUID(), createdAt: Date.now() }
    writeTasks([...current, next])
    persist(next)
    return true
  }, [])

  const updateTask = useCallback((id: string, patch: Partial<ActionTask>) => {
    const next = readTasks().map((task) => (task.id === id ? { ...task, ...patch } : task))
    writeTasks(next)
    const updated = next.find((task) => task.id === id)
    if (updated) persist(updated)
  }, [])

  const removeTask = useCallback((id: string) => {
    writeTasks(readTasks().filter((task) => task.id !== id))
    pendingSaves.delete(id)
    pendingDeletes.add(id)
    void fetch('/api/action-tasks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, profile: ACTIVE_TENANT }) })
      .then((response) => { if (response.ok) pendingDeletes.delete(id) })
      .catch((error) => console.error('Não foi possível excluir a tarefa', error))
  }, [])

  const hasOpenTask = useCallback(
    (sourceKey: string) => tasks.some((task) => task.sourceKey === sourceKey && task.status !== 'done' && task.status !== 'closed'),
    [tasks],
  )

  return { tasks, addTask, updateTask, removeTask, hasOpenTask }
}
