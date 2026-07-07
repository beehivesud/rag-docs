/**
 * RolesGrid - Dumb Component
 * Displays roles in a grid layout
 */

'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Shield, Users } from 'lucide-react'
import { getRoleBadgeVariant, formatRoleName } from '@/_lib/rbac'
import type { RoleCount } from '../interfaces/role'

interface RolesGridProps {
  roles: RoleCount[]
  selectedRole: string | null
  onSelectRole: (roleType: string) => void
}

export function RolesGrid({ roles, selectedRole, onSelectRole }: RolesGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {roles.map((role) => (
        <Card
          key={role.type}
          className={`cursor-pointer transition-all ${
            selectedRole === role.type ? 'ring-2 ring-primary' : 'hover:shadow-md'
          }`}
          onClick={() => onSelectRole(role.type)}
        >
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                <CardTitle>{formatRoleName(role.type)}</CardTitle>
              </div>
              <Badge variant={getRoleBadgeVariant(role.type)}>{role.type}</Badge>
            </div>
            {role.description && <CardDescription>{role.description}</CardDescription>}
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />
              <span>
                {role.usersCount} {role.usersCount === 1 ? 'utente' : 'utenti'}
              </span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
