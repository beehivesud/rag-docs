/**
 * DeleteUserDialog - Dumb Component
 * Confirmation dialog for user deletion
 */

'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface DeleteUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  email: string
  onConfirm: () => void
  isDeleting: boolean
}

export function DeleteUserDialog({
  open,
  onOpenChange,
  email,
  onConfirm,
  isDeleting,
}: DeleteUserDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Conferma Eliminazione</DialogTitle>
          <DialogDescription>
            Sei sicuro di voler eliminare l&apos;utente{' '}
            <span className="font-semibold">{email}</span>? Questa azione non può essere annullata.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col-reverse sm:flex-row gap-2 justify-end pt-4">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
            className="w-full sm:w-auto"
          >
            Annulla
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isDeleting}
            className="w-full sm:w-auto"
          >
            {isDeleting ? 'Eliminazione...' : 'Elimina'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
