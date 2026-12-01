'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { TENANTS, type TenantConfig, type TenantId } from '@/lib/tenants'
import { setActiveTenant } from '@/lib/action-tasks'
import { setContentTenant } from '@/lib/content-sync'

const TenantContext = createContext<TenantConfig>(TENANTS.guilherme)

export function TenantProvider({ tenant, children }: { tenant: TenantId; children: ReactNode }) {
  setActiveTenant()
  setContentTenant()
  return <TenantContext.Provider value={TENANTS[tenant]}>{children}</TenantContext.Provider>
}

export function useTenant() {
  return useContext(TenantContext)
}
