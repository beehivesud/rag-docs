'use client'

import { useState, Suspense, lazy } from 'react'
import { useSession } from '@/features/auth/hooks'
import { usePermissions } from '@/features/auth/hooks'
import { useUsersList, useUserForm, useUserDelete } from '@/features/users/hooks'
import { UsersTable, UsersSearchBar, DeleteUserDialog } from '@/features/users/components'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { UserPlus } from 'lucide-react'
import type { User } from '@/features/users/interfaces/user'

const UserForm = lazy(() =>
  import('@/features/users/components/UserForm').then((m) => ({
    default: m.UserForm,
  })),
)

function FormLoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-8">
      <div className="text-sm text-muted-foreground">Caricamento form...</div>
    </div>
  )
}

export default function UsersPage() {
  const { user: currentUser } = useSession()
  const { canCreateUsers, canEditUsers, canDeleteUsers } = usePermissions()

  const { users, totalUsers, isLoading, searchQuery, setSearchQuery, refetch, canViewUsers } =
    useUsersList()

  const { isDeleting, selectedUser, setSelectedUser, handleDelete } = useUserDelete(refetch)

  // Dialog states (UI-only)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)

  // Form handlers
  const { isSubmitting: isCreating, handleSubmit: handleCreate } = useUserForm({
    mode: 'create',
    onSuccess: () => {
      setIsCreateDialogOpen(false)
      refetch()
    },
  })

  const { isSubmitting: isUpdating, handleSubmit: handleUpdate } = useUserForm({
    mode: 'edit',
    userId: editingUser?.id,
    onSuccess: () => {
      setIsEditDialogOpen(false)
      setEditingUser(null)
      refetch()
    },
  })

  const onDeleteConfirm = () => {
    handleDelete()
    setIsDeleteDialogOpen(false)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-lg">Caricamento...</div>
      </div>
    )
  }

  if (!canViewUsers) {
    return null
  }

  return (
    <div className="max-w-7xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Gestione Utenti</h2>
          <p className="text-muted-foreground">Visualizza e gestisci gli utenti del sistema</p>
        </div>
        {canCreateUsers && (
          <Button onClick={() => setIsCreateDialogOpen(true)} className="w-full sm:w-auto">
            <UserPlus className="mr-2 h-4 w-4" />
            Nuovo Utente
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Utenti Registrati</CardTitle>
          <CardDescription>Totale utenti: {totalUsers}</CardDescription>
          <div className="pt-4">
            <UsersSearchBar value={searchQuery} onChange={setSearchQuery} />
          </div>
        </CardHeader>
        <CardContent>
          <UsersTable
            users={users}
            currentUserId={currentUser?.id}
            canEdit={canEditUsers}
            canDelete={canDeleteUsers}
            onEdit={(user) => {
              setEditingUser(user)
              setIsEditDialogOpen(true)
            }}
            onDelete={(user) => {
              setSelectedUser(user)
              setIsDeleteDialogOpen(true)
            }}
          />
        </CardContent>
      </Card>

      {/* Create User Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Crea Nuovo Utente</DialogTitle>
            <DialogDescription>Inserisci i dati del nuovo utente del sistema</DialogDescription>
          </DialogHeader>
          {isCreateDialogOpen && (
            <Suspense fallback={<FormLoadingSpinner />}>
              <UserForm
                mode="create"
                onSubmit={handleCreate}
                onCancel={() => setIsCreateDialogOpen(false)}
                isLoading={isCreating}
              />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifica Utente</DialogTitle>
            <DialogDescription>
              Aggiorna i dati dell&apos;utente {editingUser?.email}
            </DialogDescription>
          </DialogHeader>
          {isEditDialogOpen && editingUser && (
            <Suspense fallback={<FormLoadingSpinner />}>
              <UserForm
                mode="edit"
                defaultValues={{
                  id: editingUser.id,
                  email: editingUser.email,
                  name: editingUser.name || '',
                  role: editingUser.role as 'admin' | 'user',
                  password: '',
                }}
                onSubmit={handleUpdate}
                onCancel={() => {
                  setIsEditDialogOpen(false)
                  setEditingUser(null)
                }}
                isLoading={isUpdating}
              />
            </Suspense>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete User Dialog */}
      {selectedUser && (
        <DeleteUserDialog
          open={isDeleteDialogOpen}
          onOpenChange={setIsDeleteDialogOpen}
          email={selectedUser.email}
          onConfirm={onDeleteConfirm}
          isDeleting={isDeleting}
        />
      )}
    </div>
  )
}
