import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ActionResult, Category, CategoryDraft, TxType } from '@/types'
import { seedCategories } from '@/lib/seed'
import { useTransactionsStore } from '@/stores/transactions'
import { useLoadingStore } from '@/stores/loading'
import { categoriesService } from '@/service/categories.service'
import { ApiError } from '@/lib/api'

function mapApiError(error: unknown, fallbackMessage: string): ActionResult<never> {
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return { ok: false, code: 'NOT_FOUND', message: error.message || 'Kategori tidak ditemukan.' }
    }
    if (error.code === 'CATEGORY_IN_USE') {
      return { ok: false, code: 'IN_USE', message: error.message }
    }
    if (error.code === 'CATEGORY_EXISTS' || error.status === 409) {
      return { ok: false, code: 'VALIDATION', message: error.message }
    }
    if (error.status === 400 || error.status === 422) {
      return { ok: false, code: 'VALIDATION', message: error.message }
    }
    return { ok: false, code: 'VALIDATION', message: error.message || fallbackMessage }
  }
  return { ok: false, code: 'VALIDATION', message: fallbackMessage }
}

export const useCategoriesStore = defineStore('categories', () => {
  const items = ref<Category[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const byId = computed<Record<string, Category>>(() =>
      Object.fromEntries(items.value.map((category) => [category.id, category])),
  )
  const active = computed(() =>
      [...items.value]
          .filter((category) => category.archivedAt === null)
          .sort((a, b) => a.name.localeCompare(b.name, 'id')),
  )
  const archived = computed(() =>
      [...items.value]
          .filter((category) => category.archivedAt !== null)
          .sort((a, b) => a.name.localeCompare(b.name, 'id')),
  )

  function activeByType(type: TxType): Category[] {
    return active.value.filter((category) => category.type === type)
  }

  async function fetchAll(): Promise<void> {
    const loadingStore = useLoadingStore()
    loadingStore.start('Memuat kategori…')
    loading.value = true
    error.value = null
    try {
      items.value = await categoriesService.list()
    } catch (err) {
      error.value = err instanceof ApiError ? err.message : 'Gagal memuat kategori.'
      throw err
    } finally {
      loading.value = false
      loadingStore.stop()
    }
  }

  // Tetap dipertahankan untuk fallback/testing lokal jika dibutuhkan
  function loadDefaults(now: Date = new Date()) {
    items.value = seedCategories(now)
  }

  function clear() {
    items.value = []
    error.value = null
  }

  function validate(draft: CategoryDraft, ignoreId?: string): string | null {
    const name = draft.name.trim()
    if (name.length < 2) return 'Nama kategori minimal 2 karakter.'
    if (name.length > 28) return 'Nama kategori maksimal 28 karakter.'
    if (draft.type !== 'INCOME' && draft.type !== 'EXPENSE') return 'Tipe kategori tidak valid.'
    const duplicate = items.value.some(
        (category) =>
            category.id !== ignoreId &&
            category.type === draft.type &&
            category.name.toLowerCase() === name.toLowerCase(),
    )
    if (duplicate) {
      return `Kategori "${name}" sudah ada di daftar ${draft.type === 'INCOME' ? 'pemasukan' : 'pengeluaran'}.`
    }
    return null
  }

  function upsertLocal(category: Category) {
    const index = items.value.findIndex((item) => item.id === category.id)
    if (index === -1) {
      items.value.push(category)
    } else {
      items.value[index] = category
    }
  }

  async function create(draft: CategoryDraft): Promise<ActionResult<Category>> {
    const validationError = validate(draft)
    if (validationError) return { ok: false, code: 'VALIDATION', message: validationError }

    try {
      const created = await categoriesService.create(draft)
      upsertLocal(created)
      return { ok: true, data: created }
    } catch (err) {
      return mapApiError(err, 'Gagal membuat kategori.')
    }
  }

  async function update(id: string, draft: CategoryDraft): Promise<ActionResult<Category>> {
    const target = items.value.find((category) => category.id === id)
    if (!target) return { ok: false, code: 'NOT_FOUND', message: 'Kategori tidak ditemukan.' }

    const validationError = validate(draft, id)
    if (validationError) return { ok: false, code: 'VALIDATION', message: validationError }

    const transactions = useTransactionsStore()
    if (draft.type !== target.type && transactions.countByCategory[id]) {
      return {
        ok: false,
        code: 'VALIDATION',
        message: 'Tipe kategori yang sudah dipakai transaksi tidak dapat diubah.',
      }
    }

    try {
      const updated = await categoriesService.patch(id, {
        name: draft.name,
        type: draft.type,
        color: draft.color,
      })
      upsertLocal(updated)
      return { ok: true, data: updated }
    } catch (err) {
      return mapApiError(err, 'Gagal memperbarui kategori.')
    }
  }

  async function archive(id: string): Promise<ActionResult> {
    const target = items.value.find((category) => category.id === id)
    if (!target) return { ok: false, code: 'NOT_FOUND', message: 'Kategori tidak ditemukan.' }
    if (target.archivedAt) return { ok: true }

    try {
      const updated = await categoriesService.patch(id, { archived: true })
      upsertLocal(updated)
      return { ok: true }
    } catch (err) {
      return mapApiError(err, 'Gagal mengarsipkan kategori.')
    }
  }

  async function restore(id: string): Promise<ActionResult> {
    const target = items.value.find((category) => category.id === id)
    if (!target) return { ok: false, code: 'NOT_FOUND', message: 'Kategori tidak ditemukan.' }

    try {
      const updated = await categoriesService.patch(id, { archived: false })
      upsertLocal(updated)
      return { ok: true }
    } catch (err) {
      return mapApiError(err, 'Gagal memulihkan kategori.')
    }
  }

  async function remove(id: string): Promise<ActionResult> {
    const target = items.value.find((category) => category.id === id)
    if (!target) return { ok: false, code: 'NOT_FOUND', message: 'Kategori tidak ditemukan.' }

    const used = useTransactionsStore().countByCategory[id] ?? 0
    if (used > 0) {
      return {
        ok: false,
        code: 'IN_USE',
        message: `Kategori masih dipakai oleh ${used} transaksi. Arsipkan kategori ini agar riwayat lama tetap utuh.`,
        count: used,
      }
    }

    try {
      await categoriesService.remove(id)
      items.value = items.value.filter((category) => category.id !== id)
      return { ok: true }
    } catch (err) {
      return mapApiError(err, 'Gagal menghapus kategori.')
    }
  }

  return {
    items,
    loading,
    error,
    byId,
    active,
    archived,
    activeByType,
    fetchAll,
    loadDefaults,
    clear,
    create,
    update,
    archive,
    restore,
    remove,
  }
})
