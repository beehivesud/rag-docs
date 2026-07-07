export function getUserDisplayName(user: { name?: string | null; email: string }): string {
  if (user.name) {
    return user.name
  }
  return user.email
}

export function formatRoleName(role: string): string {
  const roleMap: Record<string, string> = {
    admin: 'Amministratore',
    user: 'Utente',
  }
  return roleMap[role] || role
}

export function getRoleBadgeVariant(role: string): 'default' | 'secondary' | 'outline' {
  const variantMap: Record<string, 'default' | 'secondary' | 'outline'> = {
    admin: 'default',
    user: 'secondary',
  }
  return variantMap[role] || 'outline'
}
