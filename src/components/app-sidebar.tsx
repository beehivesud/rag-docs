'use client'

import * as React from 'react'
import { Sidebar, SidebarRail } from '@/components/ui/sidebar'
import { AppSidebarHeader } from './sidebar/sidebar-header'
import { AppSidebarNav } from './sidebar/sidebar-nav'
import { AppSidebarAdmin } from './sidebar/sidebar-admin'
import { AppSidebarFooterComponent } from './sidebar/sidebar-footer'

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  user: {
    name?: string | null
    email: string
    role?: string
  }
}

export function AppSidebar({ user, ...props }: AppSidebarProps) {
  const isAdmin = user.role === 'admin'

  return (
    <Sidebar {...props}>
      <AppSidebarHeader />
      <AppSidebarNav />
      <AppSidebarAdmin isAdmin={isAdmin} />
      <AppSidebarFooterComponent user={user} />
      <SidebarRail />
    </Sidebar>
  )
}
