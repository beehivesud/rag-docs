export interface UserProfile {
  id: string
  email: string
  name: string | null
  role: string
  createdAt: Date | string
}

export type UpdateProfileInput = Partial<Omit<UserProfile, 'id' | 'createdAt' | 'role'>> & {
  password?: string
}
