export const TENANT_IDS = ['anderson'] as const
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
  anderson: {
    id: 'anderson',
    name: 'Anderson',
    firstName: 'Anderson',
    role: 'Cliente Moov',
    initials: 'A',
  },
}
