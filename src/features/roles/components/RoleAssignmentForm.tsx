/**
 * RoleAssignmentForm - Dumb Component
 * Form for assigning role to user
 */

'use client'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UserPlus } from 'lucide-react'
import { User } from '@/features/users/interfaces/user'

interface RoleAssignmentFormProps {
  users: User[]
  selectedUserId: string
  onSelectUser: (userId: string) => void
  onAssign: () => void
  isAssigning: boolean
  getUserDisplayName: (user: User) => string
}

export function RoleAssignmentForm({
  users,
  selectedUserId,
  onSelectUser,
  onAssign,
  isAssigning,
  getUserDisplayName,
}: RoleAssignmentFormProps) {
  return (
    <div className="space-y-4">
      <h3 className="font-semibold flex items-center gap-2">
        <UserPlus className="h-4 w-4" />
        Assegna Ruolo
      </h3>
      <div className="flex flex-col sm:flex-row gap-2">
        <Select value={selectedUserId} onValueChange={onSelectUser}>
          <SelectTrigger className="flex-1 w-full">
            <SelectValue placeholder="Seleziona un utente..." />
          </SelectTrigger>
          <SelectContent>
            {users.length === 0 ? (
              <div className="p-2 text-sm text-muted-foreground">
                Tutti gli utenti hanno già questo ruolo
              </div>
            ) : (
              users.map((user) => (
                <SelectItem key={user.id} value={user.id}>
                  {getUserDisplayName(user)} ({user.email})
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
        <Button
          onClick={onAssign}
          disabled={isAssigning || !selectedUserId || users.length === 0}
          className="w-full sm:w-auto"
        >
          {isAssigning ? 'Assegnazione...' : 'Assegna'}
        </Button>
      </div>
    </div>
  )
}
