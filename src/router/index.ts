
import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui.ts'

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true, title: 'Masuk' },
    },
    {
      path: '/',
      component: () => import('@/layouts/AppShell.vue'),
      children: [
        {
          path: '',
          name: 'dashboard',
          component: () => import('@/views/DashboardView.vue'),
          meta: { title: 'Ringkasan', showMonth: true },
        },
        {
          path: 'transaksi',
          name: 'transactions',
          component: () => import('@/views/TransactionsView.vue'),
          meta: { title: 'Transaksi', showMonth: true },
        },
        {
          path: 'kategori',
          name: 'categories',
          component: () => import('@/views/CategoriesView.vue'),
          meta: { title: 'Kategori', showMonth: false },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  const ui = useUiStore()

  // 1. Restore authentication from the existing backend session.
  if (!auth.initialized) {
    try {
      await auth.restore()
    } catch {
      ui.notify({
        title: 'Server tidak tersedia',
        message: 'Gagal memverifikasi sesi. Silakan coba kembali.',
        tone: 'danger',
      })

      return false
    }
  }

  // 2. Handle public routes.
  if (to.meta.public) {
    if (to.name === 'login' && auth.isAuthenticated) {
      return { name: 'dashboard' }
    }

    return true
  }

  // 3. Protect authenticated routes.
  if (!auth.isAuthenticated) {
    ui.notify({
      title: 'Akses ditolak',
      message: 'Silakan login terlebih dahulu.',
      tone: 'danger',
    })

    return {
      name: 'login',
      query: to.fullPath !== '/'
          ? { redirect: to.fullPath }
          : {},
    }
  }

  return true
})

router.afterEach((to) => {
  const title =
      typeof to.meta.title === 'string'
          ? to.meta.title
          : null

  document.title = title
      ? `${title} · Rinci`
      : 'Rinci — Pencatat Keuangan Pribadi'
})

export default router
