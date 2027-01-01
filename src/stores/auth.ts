
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { User } from '@/types'
import { ApiError, onUnauthorized } from '@/lib/api'
import { authService } from '@/service/auth.service'
import { useCategoriesStore } from '@/stores/categories'
import { useTransactionsStore } from '@/stores/transactions'
import { useUiStore } from '@/stores/ui.ts'
import router from '@/router'

export interface AuthResult {
  ok: boolean
  message?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const isSubmitting = ref(false)
  const initialized = ref(false)

  let restoring: Promise<void> | null = null
  let handlingUnauthorized = false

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

  const firstName = computed(
      () => user.value?.name.split(/\s+/)[0] ?? '',
  )

  /**
   * Update the authenticated user without fetching application data.
   */
  function setUser(nextUser: User) {
    user.value = nextUser
    initialized.value = true
  }

  /**
   * Initialize a new authenticated session after login/register.
   */
  async function startSession(nextUser: User) {
    setUser(nextUser)

    const categories = useCategoriesStore()
    const transactions = useTransactionsStore()

    categories.clear()
    transactions.clear()

    await Promise.allSettled([
      categories.fetchAll(),
      transactions.fetchAll(),
    ])
  }

  /**
   * Clear frontend authentication and application data.
   */
  function clearSession() {
    user.value = null
    initialized.value = false

    useCategoriesStore().clear()
    useTransactionsStore().clear()

    restoring = null
  }

  /**
   * Handle unauthorized API responses.
   */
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
            query:
                current.fullPath && current.fullPath !== '/'
                    ? { redirect: current.fullPath }
                    : {},
          })
          .finally(() => {
            handlingUnauthorized = false
          })
    } else {
      handlingUnauthorized = false
    }
  }

  /**
   * Verify an existing authenticated session.
   */
  async function verifySession(): Promise<void> {
    if (!user.value) return

    try {
      const nextUser = await authService.me()
      setUser(nextUser)
    } catch (error) {
      if (
          error instanceof ApiError &&
          error.status === 401
      ) {
        kickToLogin()
      } else {
        throw error
      }
    }
  }

  onUnauthorized(kickToLogin)

  /**
   * Execute an authentication action with loading state.
   */
  async function submit(
      action: () => Promise<void>,
  ): Promise<AuthResult> {
    isSubmitting.value = true

    try {
      await action()
      return { ok: true }
    } catch (error) {
      if (error instanceof ApiError) {
        return { ok: false, message: error.message }
      }

      throw error
    } finally {
      isSubmitting.value = false
    }
  }

  /**
   * Login with email and password.
   */
  async function login(
      email: string,
      password: string,
  ): Promise<AuthResult> {
    const normalized = email.trim().toLowerCase()

    if (!EMAIL_PATTERN.test(normalized) || password.length === 0) {
      return {
        ok: false,
        message: 'Masukkan email dan kata sandi yang valid.',
      }
    }

    return submit(async () => {
      await startSession(
          await authService.login({
            email: normalized,
            password,
          }),
      )
    })
  }

  /**
   * Register a new account.
   */
  async function register(
      name: string,
      email: string,
      password: string,
  ): Promise<AuthResult> {
    const trimmedName = name.trim()
    const normalized = email.trim().toLowerCase()

    if (trimmedName.length < 2) {
      return {
        ok: false,
        message: 'Nama minimal 2 karakter.',
      }
    }

    if (!EMAIL_PATTERN.test(normalized)) {
      return {
        ok: false,
        message: 'Format email tidak valid.',
      }
    }

    if (password.length < 8) {
      return {
        ok: false,
        message: 'Kata sandi minimal 8 karakter.',
      }
    }

    return submit(async () => {
      await startSession(
          await authService.register({
            name: trimmedName,
            email: normalized,
            password,
          }),
      )
    })
  }

  /**
   * Restore authentication from an existing backend cookie.
   * Does NOT create a new backend session.
   */
  function restore(): Promise<void> {
    if (initialized.value) {
      return Promise.resolve()
    }

    if (restoring) {
      return restoring
    }

    restoring = authService
        .me()
        .then((nextUser) => {
          setUser(nextUser)
        })
        .catch((error) => {
          user.value = null

          if (
              error instanceof ApiError &&
              error.status === 401
          ) {
            initialized.value = true
            return
          }

          // Allow retry if the server is unavailable.
          throw error
        })
        .finally(() => {
          restoring = null
        })

    return restoring
  }

  /**
   * Logout and terminate the backend session.
   */
  function logout(): Promise<AuthResult> {
    return submit(async () => {
      try {
        await authService.logout()
      } finally {
        clearSession()
      }
    })
  }

  return {
    user,
    isSubmitting,
    initialized,
    isAuthenticated,
    initials,
    firstName,
    login,
    register,
    restore,
    verifySession,
    logout,
  }
})
