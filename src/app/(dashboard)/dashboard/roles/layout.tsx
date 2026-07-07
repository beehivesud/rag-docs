import { requireAdminPage } from '@/_lib/rbac/rbac.server'

export default async function RolesLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage()
  return children
}
