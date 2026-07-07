/**
 * EmptyRoleState - Dumb Component
 * Displays when no role is selected
 */

'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Shield } from 'lucide-react'

export function EmptyRoleState() {
  return (
    <Card>
      <CardContent className="py-12">
        <div className="text-center text-muted-foreground">
          <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Seleziona un ruolo qui sopra per gestire le assegnazioni</p>
        </div>
      </CardContent>
    </Card>
  )
}
