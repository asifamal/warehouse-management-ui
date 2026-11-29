import { useMemo, useState, type ReactNode } from 'react'
import { api } from '../services/api'
import type { LoginResponse, Role, User } from '../types'
import { AuthContext } from './auth-context'

function readUser(): User | null {
  const stored = localStorage.getItem('current_user')
  return stored ? JSON.parse(stored) as User : null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readUser())

  const login = async (username: string, password: string) => {
    const response = await api.post<LoginResponse>('/api/auth/login/', { username, password })
    localStorage.setItem('access_token', response.data.access)
    localStorage.setItem('refresh_token', response.data.refresh)
    localStorage.setItem('current_user', JSON.stringify(response.data.user))
    setUser(response.data.user)
  }

  const logout = async () => {
    const refresh = localStorage.getItem('refresh_token')
    try {
      if (refresh) await api.post('/api/auth/logout/', { refresh })
    } finally {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      localStorage.removeItem('current_user')
      setUser(null)
    }
  }

  const value = useMemo(
    () => ({
      user,
      login,
      logout,
      hasRole: (...roles: Role[]) => Boolean(user && roles.includes(user.role)),
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

