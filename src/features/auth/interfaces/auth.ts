export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData extends LoginCredentials {
  confirmPassword: string
  firstName?: string
  lastName?: string
}

export interface RegisterResponse {
  message: string
  user: {
    id: string
    email: string
  }
}
