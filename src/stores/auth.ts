import {defineStore} from 'pinia'
import {computed, ref} from 'vue'
import type {User} from '@/types'
import {ApiError, onUnauthorized} from '@/lib/api'
import {authService} from '@/service/auth.service'
import {useCategoriesStore} from '@/stores/categories'
import {useTransactionsStore} from '@/stores/transactions'
import {useUiStore} from "@/stores/ui.ts";
import router from "@/router";

export interface AuthResult {
  ok: boolean
  message?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const isSubmitting = ref(false)
  let restoring: Promise<void> | null = null

  const isAuthenticated = computed(() => user.value !== null)
  const initials = computed(() => {
    if (!user.value) return ''
    return user.value.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join('')
  })
  const firstName = computed(() => user.value?.name.split(/\s+/)[0] ?? '')

  async function startSession(nextUser: User) {
    user.value = nextUser

    const categories = useCategoriesStore()
    const transactions = useTransactionsStore()

    categories.clear()
    transactions.clear()

    await Promise.allSettled([
      categories.fetchAll(),
      transactions.fetchAll(),
    ])
  }


  let handlingUnauthorized = false

  function clearSession() {
    user.value = null
    useCategoriesStore().clear()
    useTransactionsStore().clear()
    restoring = null
  }

  function kickToLogin() {
    clearSession()

    if (handlingUnauthorized) return
    handlingUnauthorized = true

    const current = router.currentRoute.value
    const isAlreadyOnLogin = current.name === 'login'

    if (!current.meta.public && !isAlreadyOnLogin) {
      useUiStore().notify({
        title: 'Sesi berakhir',
        message: 'Silakan login kembali.',
        tone: 'danger',
      })
      void router
          .replace({
            name: 'login',
            query: current.fullPath && current.fullPath !== '/' ? { redirect: current.fullPath } : {},
          })
          .finally(() => {
            handlingUnauthorized = false
          })
    } else {
      handlingUnauthorized = false
    }
  }

  async function verifySession(): Promise<void> {
    const current = router.currentRoute.value
    if (current.name === 'login' || current.meta.public || !user.value) return

    try {
      user.value = await authService.me()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        kickToLogin()
      }
    }
  }

  onUnauthorized(kickToLogin)

  async function submit(action: () => Promise<void>): Promise<AuthResult> {
    isSubmitting.value = true
    try {
      await action()
      return { ok: true }
    } catch (error) {
      if (error instanceof ApiError) return { ok: false, message: error.message }
      throw error
    } finally {
      isSubmitting.value = false
    }
  }

  async function login(email: string, password: string): Promise<AuthResult> {
    const normalized = email.trim().toLowerCase()
    if (!EMAIL_PATTERN.test(normalized) || password.length === 0) {
      return { ok: false, message: 'Masukkan email dan kata sandi yang valid.' }
    }
    return submit(async () => startSession(await authService.login({ email: normalized, password })))
  }

  async function register(name: string, email: string, password: string): Promise<AuthResult> {
    const trimmedName = name.trim()
    const normalized = email.trim().toLowerCase()
    if (trimmedName.length < 2) return { ok: false, message: 'Nama minimal 2 karakter.' }
    if (!EMAIL_PATTERN.test(normalized)) return { ok: false, message: 'Format email tidak valid.' }
    if (password.length < 8) return { ok: false, message: 'Kata sandi minimal 8 karakter.' }
    return submit(async () =>
      startSession(await authService.register({ name: trimmedName, email: normalized, password })),
    )
  }

  /** Memulihkan sesi dari cookie setelah halaman dimuat ulang. */
  function restore(): Promise<void> {
    restoring ??= authService.me().then(startSession, (error) => {
      // 401 berarti belum login. Kegagalan lain boleh dicoba lagi.
      if (!(error instanceof ApiError && error.status === 401)) restoring = null
    })
    return restoring
  }

  function logout(): Promise<AuthResult> {
    return submit(async () => {
      await authService.logout()
      clearSession()
    })
  }

  return {
    user,
    isSubmitting,
    isAuthenticated,
    initials,
    firstName,
    login,
    register,
    restore,
    logout,
    verifySession
  }
})
