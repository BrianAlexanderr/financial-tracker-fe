import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ActionResult, MonthSummary, Transaction, TransactionDraft } from '@/types'
import { isValidISODate } from '@/lib/format'
import { buildMonthSummary } from '@/lib/summary'
import { ApiError } from '@/lib/api'
import { transactionService } from '@/service/transaction.service'
import { useCategoriesStore } from '@/stores/categories'
import { useLoadingStore } from '@/stores/loading'

const MAX_AMOUNT = 999_999_999_999
const MAX_DESCRIPTION = 80

function sortKey(a: string, b: string) {
  return b.localeCompare(a)
}

function failure(error: unknown) {
  if (!(error instanceof ApiError)) throw error
  const code = error.code === 'NOT_FOUND' ? ('NOT_FOUND' as const) : ('VALIDATION' as const)
  return { ok: false as const, code, message: error.message }
}

export const useTransactionsStore = defineStore('transactions', () => {
  const items = ref<Transaction[]>([])
  const isLoading = ref(false)
  const loadError = ref<string | null>(null)
  // Berubah saat data dimuat ulang atau dibersihkan, agar respons lama diabaikan.
  let generation = 0

  const sorted = computed(() =>
    [...items.value].sort(
      (a, b) =>
        sortKey(a.transactionDate, b.transactionDate) ||
        sortKey(a.createdAt, b.createdAt) ||
        sortKey(a.id, b.id),
    ),
  )

  const countByCategory = computed<Record<string, number>>(() => {
    const map: Record<string, number> = {}
    for (const tx of items.value) map[tx.categoryId] = (map[tx.categoryId] ?? 0) + 1
    return map
  })

  async function fetchAll(): Promise<void> {
    const loadingStore = useLoadingStore()
    loadingStore.start('Memuat transaksi…')
    const current = ++generation
    isLoading.value = true
    loadError.value = null
    try {
      const data = await transactionService.listAll()
      if (current === generation) items.value = data
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (current === generation) loadError.value = error.message
    } finally {
      if (current === generation) isLoading.value = false
      loadingStore.stop()
    }
  }

  function clear() {
    generation++
    items.value = []
    isLoading.value = false
    loadError.value = null
  }

  function validate(draft: TransactionDraft, existing?: Transaction): string | null {
    if (draft.type !== 'INCOME' && draft.type !== 'EXPENSE') return 'Tipe transaksi tidak valid.'
    if (!Number.isFinite(draft.amount) || !Number.isInteger(draft.amount)) return 'Nominal harus berupa angka bulat rupiah.'
    if (draft.amount <= 0) return 'Nominal harus lebih besar dari Rp 0.'
    if (draft.amount > MAX_AMOUNT) return 'Nominal terlalu besar. Periksa kembali jumlahnya.'

    const categories = useCategoriesStore()
    const category = categories.byId[draft.categoryId]
    if (!category) return 'Pilih kategori terlebih dahulu.'
    if (category.type !== draft.type) {
      return `Kategori "${category.name}" bukan kategori ${draft.type === 'INCOME' ? 'pemasukan' : 'pengeluaran'}.`
    }
    const stillSameCategory = existing && existing.categoryId === category.id
    if (category.archivedAt && !stillSameCategory) return `Kategori "${category.name}" sudah diarsipkan. Pilih kategori lain.`

    if (!isValidISODate(draft.transactionDate)) return 'Tanggal transaksi tidak valid.'
    if (draft.description.trim().length > MAX_DESCRIPTION) return `Deskripsi maksimal ${MAX_DESCRIPTION} karakter.`
    return null
  }

  async function create(draft: TransactionDraft): Promise<ActionResult<Transaction>> {
    const error = validate(draft)
    if (error) return { ok: false, code: 'VALIDATION', message: error }
    try {
      const transaction = await transactionService.create(draft)
      // Muat ulang bila ada pemuatan berjalan, supaya hasilnya tidak menimpa data baru.
      if (isLoading.value) await fetchAll()
      else items.value.push(transaction)
      return { ok: true, data: transaction }
    } catch (e) {
      return failure(e)
    }
  }

  async function update(id: string, draft: TransactionDraft): Promise<ActionResult<Transaction>> {
    const target = items.value.find((tx) => tx.id === id)
    if (!target) return { ok: false, code: 'NOT_FOUND', message: 'Transaksi tidak ditemukan.' }
    const error = validate(draft, target)
    if (error) return { ok: false, code: 'VALIDATION', message: error }
    try {
      const transaction = await transactionService.update(id, draft)
      items.value = items.value.map((tx) => (tx.id === id ? transaction : tx))
      return { ok: true, data: transaction }
    } catch (e) {
      return failure(e)
    }
  }

  async function remove(id: string): Promise<ActionResult> {
    try {
      await transactionService.remove(id)
      items.value = items.value.filter((tx) => tx.id !== id)
      return { ok: true }
    } catch (e) {
      return failure(e)
    }
  }

  function transactionsInMonth(month: string): Transaction[] {
    return sorted.value.filter((tx) => tx.transactionDate.startsWith(month))
  }

  function summaryFor(month: string): MonthSummary {
    return buildMonthSummary(items.value, month)
  }

  return {
    items,
    sorted,
    countByCategory,
    isLoading,
    loadError,
    fetchAll,
    clear,
    create,
    update,
    remove,
    transactionsInMonth,
    summaryFor,
  }
})
