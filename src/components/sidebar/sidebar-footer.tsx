'use client'

import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { authClient } from '@/_lib/auth/client'
import { SidebarFooter } from '@/components/ui/sidebar'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { formatRoleName } from '@/_lib/rbac'

interface AppSidebarFooterProps {
  user: {
    name?: string | null
    email: string
    role?: string
  }
}

export function AppSidebarFooterComponent({ user }: AppSidebarFooterProps) {
  const displayName = user.name || user.email
  const userInitials = displayName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  const router = useRouter()

  const handleLogout = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          router.refresh()
          router.push('/login')
        },
      },
    })
  }

  return (
    <SidebarFooter>
      <div className="flex flex-col gap-2 p-4 border-t">
        <div className="flex items-center gap-2">
          <Avatar className="h-8 w-8">
            <AvatarFallback>{userInitials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-col flex-1 min-w-0 gap-1">
            <span className="text-sm font-medium truncate">{displayName}</span>
            <span className="text-xs text-muted-foreground truncate">{user.email}</span>
            {user.role && (
              <span className="text-xs px-1.5 py-0.5 bg-primary/10 text-primary w-fit">
                {formatRoleName(user.role)}
              </span>
            )}
          </div>
          <ThemeToggle />
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout} className="w-full justify-start">
          <LogOut className="h-4 w-4 mr-2" />
          Logout
        </Button>
      </div>
    </SidebarFooter>
  )
}
