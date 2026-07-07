'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Users, Shield } from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

interface AppSidebarAdminProps {
  isAdmin: boolean
}

export function AppSidebarAdmin({ isAdmin }: AppSidebarAdminProps) {
  const pathname = usePathname()

  if (!isAdmin) {
    return null
  }

  const adminNavigation = [
    {
      title: 'Gestione Utenti',
      url: '/dashboard/users',
      icon: Users,
    },
    {
      title: 'Gestione Ruoli',
      url: '/dashboard/roles',
      icon: Shield,
    },
  ]

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Amministrazione</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {adminNavigation.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild isActive={pathname === item.url}>
                <Link href={item.url}>
                  <item.icon className="h-4 w-4" />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
