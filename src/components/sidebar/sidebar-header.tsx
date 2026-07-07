'use client'

import { LayoutDashboard } from 'lucide-react'
import { SidebarHeader } from '@/components/ui/sidebar'

export function AppSidebarHeader() {
  return (
    <SidebarHeader>
      <div className="flex items-center gap-2 px-4 py-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <LayoutDashboard className="h-4 w-4" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-semibold">Next Template</span>
          <span className="text-xs text-muted-foreground">Dashboard</span>
        </div>
      </div>
    </SidebarHeader>
  )
}
