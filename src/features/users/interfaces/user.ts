export interface User {
  id: string
  email: string
  name?: string | null
  role: string
  createdAt: Date | string
}

export interface MutationResponse {
  message: string
  user: Omit<User, 'role' | 'createdAt'>
}

export interface DeleteResponse {
  message: string
}
