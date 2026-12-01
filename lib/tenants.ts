export const TENANT_IDS = ['guilherme'] as const
export type TenantId = (typeof TENANT_IDS)[number]

export type TenantConfig = {
  id: TenantId
  name: string
  firstName: string
  role: string
  initials: string
  photo?: string
}

export const TENANTS: Record<TenantId, TenantConfig> = {
  guilherme: {
    id: 'guilherme',
    name: 'Guilherme Peres',
    firstName: 'Guilherme',
    role: 'Corretor de Imóveis',
    initials: 'GP',
    photo: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Captura%20de%20tela%202026-09-21%20202400-hi4wnlQLTi6bDB1ZeDkaYbLQh1txtG.png',
  },
}
