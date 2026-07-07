'use client'

import { useSession } from '@/features/auth/hooks'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getRoleBadgeVariant, formatRoleName } from '@/_lib/rbac'

export default function DashboardPage() {
  const { user } = useSession()

  if (!user) {
    return null
  }

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Benvenuto, {user.name ?? user.email}!</h2>
        <p className="text-muted-foreground">Questa è la tua dashboard personale</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informazioni Account</CardTitle>
          <CardDescription>Dettagli del tuo account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm font-medium text-muted-foreground mb-2">Email</div>
            <div>{user.email}</div>
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground mb-2">ID</div>
            <div className="font-mono text-sm text-foreground">{user.id}</div>
          </div>

          {user.role && (
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-2">Ruolo</div>
              <div className="flex gap-4 flex-wrap">
                <Badge variant={getRoleBadgeVariant(user.role)}>{formatRoleName(user.role)}</Badge>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
