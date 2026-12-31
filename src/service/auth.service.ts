import { api } from '@/lib/api.ts'
import type { User } from '@/types'

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload extends LoginPayload {
  name: string
}

interface AuthResponse {
  user: User
}

export const authService = {
  login: async (payload: LoginPayload) => (await api.post<AuthResponse>('/auth/login', payload)).user,
  register: async (payload: RegisterPayload) =>
    (await api.post<AuthResponse>('/auth/register', payload)).user,
  me: async () => (await api.get<AuthResponse>('/auth/me')).user,
  logout: () => api.post<void>('/auth/logout'),
}
