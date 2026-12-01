export type AppSection = 'inicio' | 'dashboard' | 'campanhas' | 'tarefas'

export const NAVIGATE_EVENT = 'app-navigate'

export function navigateTo(section: AppSection) {
  window.dispatchEvent(new CustomEvent<AppSection>(NAVIGATE_EVENT, { detail: section }))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
