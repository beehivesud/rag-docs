'use client'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Users, UserMinus } from 'lucide-react'
import { getRoleBadgeVariant, formatRoleName } from '@/_lib/rbac'
import type { User } from '@/features/users/interfaces/user'

interface RoleUsersTableProps {
  users: User[]
  selectedRole: string
  currentUserId?: string
  isRemoving: string | null
  onRemoveRole: (userId: string, roleType: string) => void
  getUserDisplayName: (user: User) => string
}

export function RoleUsersTable({
  users,
  selectedRole,
  currentUserId,
  isRemoving,
  onRemoveRole,
  getUserDisplayName,
}: RoleUsersTableProps) {
  if (users.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">Nessun utente ha questo ruolo</div>
    )
  }

  return (
    <div className="space-y-4">
      <h3 className="font-semibold flex items-center gap-2">
        <Users className="h-4 w-4" />
        Utenti con questo Ruolo ({users.length})
      </h3>
      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <div className="inline-block min-w-full align-middle">
          <div className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[150px]">Utente</TableHead>
                  <TableHead className="min-w-[180px]">Email</TableHead>
                  <TableHead className="min-w-[120px]">Ruolo</TableHead>
                  <TableHead className="text-right min-w-[180px]">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const isCurrentUser = user.id === currentUserId
                  const isRemovingThis = isRemoving === `${user.id}-${selectedRole}`

                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        {getUserDisplayName(user)}
                        {isCurrentUser && (
                          <Badge variant="outline" className="ml-2">
                            Tu
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeVariant(user.role)}>
                          {formatRoleName(user.role)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onRemoveRole(user.id, selectedRole)}
                          disabled={isRemovingThis || isCurrentUser}
                          className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 whitespace-nowrap"
                        >
                          <UserMinus className="h-4 w-4 mr-1" />
                          <span className="hidden sm:inline">
                            {isRemovingThis ? 'Rimozione...' : 'Cambia Ruolo'}
                          </span>
                          <span className="sm:hidden">Cambia</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </div>
  )
}
