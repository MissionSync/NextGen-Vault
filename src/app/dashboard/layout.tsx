import { getClientBrand } from '@/lib/firms/branding'
import { DashboardShell } from './dashboard-shell'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const brand = await getClientBrand()
    return <DashboardShell brand={brand}>{children}</DashboardShell>
}
