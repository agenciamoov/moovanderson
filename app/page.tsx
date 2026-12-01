import Dashboard from '@/components/dashboard'
import { TenantProvider } from '@/components/tenant-provider'

export default function Page() {
  return (
    <TenantProvider tenant="guilherme">
      <Dashboard />
    </TenantProvider>
  )
}
