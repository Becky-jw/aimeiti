import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api/auth'
import type { AuthUser, LoginRequest, RegisterRequest } from '@workbuddy/shared-types'

const TOKEN_KEY = 'wb.token'
const USER_KEY = 'wb.user'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null)
  const user = ref<AuthUser | null>(null)

  const isAuthenticated = computed(() => !!token.value && !!user.value)
  const isAdmin = computed(() => user.value?.role === 'admin')

  function setSession(t: string, u: AuthUser) {
    token.value = t
    user.value = u
    localStorage.setItem(TOKEN_KEY, t)
    localStorage.setItem(USER_KEY, JSON.stringify(u))
  }

  function clear() {
    token.value = null
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }

  async function login(req: LoginRequest) {
    const r = await authApi.login(req)
    setSession(r.accessToken, r.user)
    return r
  }

  async function register(req: RegisterRequest) {
    const r = await authApi.register(req)
    setSession(r.accessToken, r.user)
    return r
  }

  async function refreshMe() {
    if (!token.value) return
    const me = await authApi.me()
    user.value = {
      id: me.id,
      email: me.email,
      displayName: me.displayName,
      role: me.role,
      tokenBalance: me.tokenBalance,
      createdAt: me.createdAt,
    }
    localStorage.setItem(USER_KEY, JSON.stringify(user.value))
  }

  function restoreFromStorage() {
    const t = localStorage.getItem(TOKEN_KEY)
    const u = localStorage.getItem(USER_KEY)
    if (t && u) {
      try {
        token.value = t
        user.value = JSON.parse(u) as AuthUser
      } catch {
        clear()
      }
    }
  }

  return {
    token,
    user,
    isAuthenticated,
    isAdmin,
    login,
    register,
    refreshMe,
    clear,
    restoreFromStorage,
  }
})
