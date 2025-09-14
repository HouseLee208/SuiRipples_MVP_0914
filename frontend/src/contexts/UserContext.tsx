import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'

interface User {
  id: number
  wallet_address: string
  name?: string
  role: string
}

interface UserContextType {
  user: User | null
  isLoading: boolean
  login: (userData: User, token?: string) => void
  logout: () => void
  isAdmin: () => boolean
  isSuperAdmin: () => boolean
  isKOL: () => boolean
  updateUser: (userData: Partial<User>) => void
  checkAuth: () => Promise<void>
}

const UserContext = createContext<UserContextType | undefined>(undefined)

export const useUser = () => {
  const context = useContext(UserContext)
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider')
  }
  return context
}

interface UserProviderProps {
  children: ReactNode
}

export const UserProvider: React.FC<UserProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // 檢查後端會話狀態
  const checkAuth = async () => {
    setIsLoading(true)
    try {
      const response = await fetch('http://localhost:3001/api/auth/status', {
        credentials: 'include' // 重要：包含會話cookies
      })
      
      if (response.ok) {
        const data = await response.json()
        if (data.isLoggedIn && data.user) {
          setUser(data.user)
        } else {
          setUser(null)
        }
      } else {
        setUser(null)
      }
    } catch (error) {
      console.error('Auth check failed:', error)
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    checkAuth()
  }, [])

  const login = (userData: User, userToken?: string) => {
    setUser(userData)
    // 不再使用localStorage，改用session-based認證
  }

  const logout = async () => {
    try {
      // 呼叫後端登出API
      await fetch('http://localhost:3001/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      })
    } catch (error) {
      console.error('Logout API error:', error)
    }
    
    setUser(null)
    // 清除任何舊的localStorage資料
    localStorage.removeItem('sui_ripples_token')
    localStorage.removeItem('sui_ripples_user')
  }

  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData }
      setUser(updatedUser)
      // 不再使用localStorage
    }
  }

  const isAdmin = () => {
    return user?.role === 'admin' || user?.role === '超級管理員'
  }

  const isSuperAdmin = () => {
    return user?.role === '超級管理員'
  }

  const isKOL = () => {
    return user?.role === 'KOL'
  }

  const contextValue: UserContextType = {
    user,
    isLoading,
    login,
    logout,
    isAdmin,
    isSuperAdmin,
    isKOL,
    updateUser,
    checkAuth
  }

  return (
    <UserContext.Provider value={contextValue}>
      {children}
    </UserContext.Provider>
  )
}

export default UserContext