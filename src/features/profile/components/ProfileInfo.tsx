'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getRoleBadgeVariant, formatRoleName } from '@/_lib/rbac'

interface ProfileInfoProps {
  id: string
  role: string
  createdAt: Date | string
}

export function ProfileInfo({ id, role, createdAt }: ProfileInfoProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Informazioni Account</CardTitle>
        <CardDescription>
          Account creato il {new Date(createdAt).toLocaleDateString('it-IT')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="text-sm text-muted-foreground mb-2">ID Utente</div>
          <div className="font-mono text-sm bg-muted p-2 rounded text-foreground">{id}</div>
        </div>

        <div>
          <div className="text-sm text-muted-foreground mb-2">Ruolo</div>
          <Badge variant={getRoleBadgeVariant(role)}>{formatRoleName(role)}</Badge>
        </div>
      </CardContent>
    </Card>
  )
}
