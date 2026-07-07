import { requireAdminPage } from '@/_lib/rbac/rbac.server'

export default async function UsersLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage()
  return children
}
