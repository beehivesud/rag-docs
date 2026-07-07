'use client'

import { Suspense, lazy } from 'react'
import { useRolesList, useRoleAssignment } from '@/features/roles/hooks'
import { RolesGrid, EmptyRoleState } from '@/features/roles/components'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatRoleName } from '@/_lib/rbac'

const RoleAssignmentForm = lazy(() =>
  import('@/features/roles/components').then((m) => ({
    default: m.RoleAssignmentForm,
  })),
)

const RoleUsersTable = lazy(() =>
  import('@/features/roles/components').then((m) => ({
    default: m.RoleUsersTable,
  })),
)

function RoleManagementSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="h-12 bg-muted rounded animate-pulse" />
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="h-32 bg-muted rounded animate-pulse" />
        <div className="h-48 bg-muted rounded animate-pulse" />
      </CardContent>
    </Card>
  )
}

export default function RolesPage() {
  const {
    roles,
    isLoading,
    selectedRole,
    setSelectedRole,
    getUsersWithRole,
    getUsersWithoutRole,
    getUserDisplayName,
    refetch,
    canManageRoles,
    currentUserId,
  } = useRolesList()

  const {
    selectedUserId,
    setSelectedUserId,
    isAssigning,
    isRemoving,
    handleAssignRole,
    handleRemoveRole,
  } = useRoleAssignment(refetch)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-lg">Caricamento...</div>
      </div>
    )
  }

  if (!canManageRoles) {
    return null
  }

  return (
    <div className="max-w-7xl mx-auto w-full space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Gestione Ruoli</h2>
        <p className="text-muted-foreground">Visualizza e gestisci i ruoli degli utenti</p>
      </div>

      {/* Roles Grid */}
      <RolesGrid roles={roles} selectedRole={selectedRole} onSelectRole={setSelectedRole} />

      {/* Role Management Section */}
      {selectedRole ? (
        <Suspense fallback={<RoleManagementSkeleton />}>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Gestisci Ruolo: {formatRoleName(selectedRole)}</CardTitle>
                  <CardDescription>Assegna o rimuovi questo ruolo dagli utenti</CardDescription>
                </div>
                <Badge variant="outline">{selectedRole}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Assign Role Form */}
              <RoleAssignmentForm
                users={getUsersWithoutRole(selectedRole)}
                selectedUserId={selectedUserId}
                onSelectUser={setSelectedUserId}
                onAssign={() => handleAssignRole(selectedRole)}
                isAssigning={isAssigning}
                getUserDisplayName={getUserDisplayName}
              />

              {/* Users with Role Table */}
              <RoleUsersTable
                users={getUsersWithRole(selectedRole)}
                selectedRole={selectedRole}
                currentUserId={currentUserId}
                isRemoving={isRemoving}
                onRemoveRole={handleRemoveRole}
                getUserDisplayName={getUserDisplayName}
              />
            </CardContent>
          </Card>
        </Suspense>
      ) : (
        <EmptyRoleState />
      )}
    </div>
  )
}
