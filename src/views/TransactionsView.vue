<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ChevronDown, Download, Pencil, Plus, ReceiptText, RotateCcw, Search, Trash2 } from 'lucide-vue-next'
import MonthSwitcher from '@/components/ui/MonthSwitcher.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useUiStore } from '@/stores/ui'
import { useTransactionsStore } from '@/stores/transactions'
import { useCategoriesStore } from '@/stores/categories'
import type { Transaction, TxType } from '@/types'
import {
  formatDateShort,
  formatRupiah,
  formatSignedRupiah,
  monthLabel,
  relativeDayLabel,
  weekdayOf,
} from '@/lib/format'
import { downloadCsv, toCsv } from '@/lib/csv'

type TypeFilter = TxType | 'ALL'

const FALLBACK_COLOR = '#8b948f'
const PAGE_SIZE = 12

const ui = useUiStore()
const transactions = useTransactionsStore()
const categories = useCategoriesStore()

const isReady = ref(false)

async function loadTransactionsData() {
  try {
    await Promise.allSettled([categories.fetchAll(), transactions.fetchAll()])
  } finally {
    isReady.value = true
  }
}

onMounted(() => {
  void loadTransactionsData()
})

const month = computed(() => ui.activeMonth)
const label = computed(() => monthLabel(month.value))

const filters = reactive({
  query: '',
  type: 'ALL' as TypeFilter,
  categoryId: 'ALL',
})

watch(
    () => filters.type,
    (type) => {
      if (type === 'ALL' || filters.categoryId === 'ALL') return
      const category = categories.byId[filters.categoryId]
      if (!category || category.type !== type) filters.categoryId = 'ALL'
    },
)

const monthTransactions = computed(() => transactions.transactionsInMonth(month.value))

const categoryOptions = computed(() => ({
  income: categories.items.filter((category) => category.type === 'INCOME'),
  expense: categories.items.filter((category) => category.type === 'EXPENSE'),
}))

const hasActiveFilter = computed(
    () => filters.query.trim() !== '' || filters.type !== 'ALL' || filters.categoryId !== 'ALL',
)

function decorate(tx: Transaction) {
  const category = categories.byId[tx.categoryId]
  return {
    ...tx,
    categoryName: category?.name ?? 'Kategori dihapus',
    color: category?.color ?? FALLBACK_COLOR,
    signed: tx.type === 'INCOME' ? tx.amount : -tx.amount,
    title: tx.description || category?.name || 'Tanpa deskripsi',
  }
}

const filtered = computed(() => {
  const keyword = filters.query.trim().toLowerCase()
  return monthTransactions.value
      .filter((tx) => {
        if (filters.type !== 'ALL' && tx.type !== filters.type) return false
        if (filters.categoryId !== 'ALL' && tx.categoryId !== filters.categoryId) return false
        if (!keyword) return true
        const categoryName = categories.byId[tx.categoryId]?.name ?? ''
        return `${tx.description} ${categoryName}`.toLowerCase().includes(keyword)
      })
      .map(decorate)
})

const totals = computed(() =>
    filtered.value.reduce(
        (acc, tx) => {
          if (tx.type === 'INCOME') acc.income += tx.amount
          else acc.expense += tx.amount
          return acc
        },
        { income: 0, expense: 0 },
    ),
)

const visibleCount = ref(PAGE_SIZE)
watch([() => filters.query, () => filters.type, () => filters.categoryId, month], () => {
  visibleCount.value = PAGE_SIZE
})

const visible = computed(() => filtered.value.slice(0, visibleCount.value))
const remaining = computed(() => Math.max(0, filtered.value.length - visibleCount.value))

const grouped = computed(() => {
  const groups: Array<{ date: string; items: ReturnType<typeof decorate>[] }> = []
  for (const tx of visible.value) {
    const last = groups[groups.length - 1]
    if (last && last.date === tx.transactionDate) last.items.push(tx)
    else groups.push({ date: tx.transactionDate, items: [tx] })
  }
  return groups
})

function resetFilters() {
  filters.query = ''
  filters.type = 'ALL'
  filters.categoryId = 'ALL'
}

function loadMore() {
  visibleCount.value += PAGE_SIZE
}

const deletingId = ref<string | null>(null)
const isDeleting = computed(() => deletingId.value !== null)

const pendingDelete = ref<ReturnType<typeof decorate> | null>(null)
const deleteOpen = computed({
  get: () => pendingDelete.value !== null,
  set: (value: boolean) => {
    if (!value && !isDeleting.value) pendingDelete.value = null
  },
})
const deleteDescription = computed(() => {
  const target = pendingDelete.value
  if (!target) return ''
  return `"${target.title}" sebesar ${formatRupiah(target.amount)} akan dihapus dari catatan ${label.value}. Tindakan ini tidak bisa dibatalkan.`
})

async function confirmDelete() {
  const target = pendingDelete.value
  if (!target || isDeleting.value) return
  deletingId.value = target.id
  try {
    const result = await transactions.remove(target.id)
    if (!result.ok) {
      ui.notify({ title: 'Gagal menghapus transaksi', message: result.message, tone: 'danger' })
      return
    }
    pendingDelete.value = null
    ui.notify({
      title: 'Transaksi dihapus',
      message: `${target.title} · ${formatRupiah(target.amount)}`,
      tone: 'info',
    })
  } finally {
    deletingId.value = null
  }
}

function exportCsv() {
  if (filtered.value.length === 0) {
    ui.notify({
      title: 'Tidak ada transaksi untuk diekspor',
      message: 'Ubah filter atau catat transaksi terlebih dahulu.',
      tone: 'info',
    })
    return
  }

  const rows: Array<Array<string | number>> = [
    ['Tanggal', 'Tipe', 'Kategori', 'Deskripsi', 'Nominal (IDR)'],
    ...filtered.value.map((tx) => [
      tx.transactionDate,
      tx.type === 'INCOME' ? 'PEMASUKAN' : 'PENGELUARAN',
      tx.categoryName,
      tx.description,
      tx.amount,
    ]),
    ['', '', '', 'Total pemasukan', totals.value.income],
    ['', '', '', 'Total pengeluaran', totals.value.expense],
    ['', '', '', 'Selisih bersih', totals.value.income - totals.value.expense],
  ]

  const filename = `rinci-transaksi-${month.value}${hasActiveFilter.value ? '-terfilter' : ''}.csv`
  downloadCsv(filename, toCsv(rows))
  ui.notify({
    title: 'Laporan CSV diunduh',
    message: `${filtered.value.length} transaksi · ${label.value}`,
  })
}
</script>

<template>
  <div v-if="isReady">
    <div class="mb-4 flex items-center justify-between gap-3 lg:hidden">
      <p class="eyebrow text-muted">Periode</p>
      <MonthSwitcher />
    </div>

    <section class="card animate-rise p-4" aria-label="Filter transaksi">
      <div class="flex flex-col gap-2.5 md:flex-row md:items-center">
        <div class="relative min-w-0 flex-1">
          <Search :size="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
              v-model="filters.query"
              type="search"
              placeholder="Cari deskripsi atau kategori…"
              class="input h-10 pl-9"
              aria-label="Cari transaksi berdasarkan deskripsi atau kategori"
          />
        </div>

        <div class="grid grid-cols-2 gap-2.5 md:flex md:items-center">
          <div class="relative">
            <select v-model="filters.type" class="input select h-10" aria-label="Filter tipe transaksi">
              <option value="ALL">Semua tipe</option>
              <option value="INCOME">Pemasukan</option>
              <option value="EXPENSE">Pengeluaran</option>
            </select>
            <ChevronDown :size="15" class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-hidden="true" />
          </div>

          <div class="relative">
            <select v-model="filters.categoryId" class="input select h-10 md:w-48" aria-label="Filter kategori">
              <option value="ALL">Semua kategori</option>
              <optgroup label="Pemasukan">
                <option v-for="category in categoryOptions.income" :key="category.id" :value="category.id">
                  {{ category.name }}
                </option>
              </optgroup>
              <optgroup label="Pengeluaran">
                <option v-for="category in categoryOptions.expense" :key="category.id" :value="category.id">
                  {{ category.name }}
                </option>
              </optgroup>
            </select>
            <ChevronDown :size="15" class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-hidden="true" />
          </div>
        </div>

        <button
            v-if="hasActiveFilter"
            type="button"
            class="btn btn-md btn-ghost md:px-3"
            @click="resetFilters"
        >
          <RotateCcw :size="15" aria-hidden="true" />
          Reset
        </button>
      </div>

      <div class="mt-3.5 flex flex-col gap-3 border-t border-line pt-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
          <span class="font-medium text-ink">{{ filtered.length }} transaksi</span>
          <span class="text-muted">
            Masuk <span class="tabular font-semibold text-income">{{ formatRupiah(totals.income) }}</span>
          </span>
          <span class="text-muted">
            Keluar <span class="tabular font-semibold text-expense">{{ formatRupiah(totals.expense) }}</span>
          </span>
        </div>

        <button
            type="button"
            class="btn btn-md btn-secondary w-full sm:w-auto"
            :disabled="filtered.length === 0"
            @click="exportCsv"
        >
          <Download :size="16" aria-hidden="true" />
          Ekspor CSV
        </button>
      </div>
    </section>

    <div v-if="monthTransactions.length === 0" class="card animate-rise mt-3 flex flex-col items-center px-6 py-14 text-center">
      <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-spruce-tint text-spruce">
        <ReceiptText :size="22" aria-hidden="true" />
      </span>
      <h2 class="mt-4 text-base font-bold tracking-tight text-ink">Belum ada transaksi di {{ label }}</h2>
      <p class="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
        Catat pemasukan atau pengeluaranmu, nanti semuanya muncul di sini dan bisa difilter.
      </p>
      <button type="button" class="btn btn-md btn-primary mt-5" @click="ui.openTransactionForm()">
        <Plus :size="16" :stroke-width="2.4" aria-hidden="true" />
        Catat transaksi
      </button>
    </div>

    <div v-else-if="filtered.length === 0" class="card animate-rise mt-3 flex flex-col items-center px-6 py-14 text-center">
      <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-ink-soft">
        <Search :size="21" aria-hidden="true" />
      </span>
      <h2 class="mt-4 text-base font-bold tracking-tight text-ink">Tidak ada transaksi yang cocok</h2>
      <p class="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
        Coba kata kunci lain, atau hapus filter untuk melihat semua transaksi {{ label }}.
      </p>
      <button type="button" class="btn btn-md btn-secondary mt-5" @click="resetFilters">
        <RotateCcw :size="15" aria-hidden="true" />
        Hapus semua filter
      </button>
    </div>

    <template v-else>
      <!-- Tabel desktop -->
      <div class="card animate-rise mt-3 hidden overflow-hidden md:block [animation-delay:60ms]">
        <table class="w-full text-left text-sm">
          <caption class="sr-only">
            Daftar transaksi {{ label }}. Kolom: tanggal, deskripsi, kategori, nominal, dan aksi.
          </caption>
          <thead class="border-b border-line bg-paper/60">
          <tr class="text-[11px] tracking-wider text-muted uppercase">
            <th scope="col" class="px-5 py-3 font-semibold">Tanggal</th>
            <th scope="col" class="px-5 py-3 font-semibold">Deskripsi</th>
            <th scope="col" class="px-5 py-3 font-semibold">Kategori</th>
            <th scope="col" class="px-5 py-3 text-right font-semibold">Nominal</th>
            <th scope="col" class="w-24 px-5 py-3"><span class="sr-only">Aksi</span></th>
          </tr>
          </thead>
          <tbody class="divide-y divide-line">
          <tr v-for="tx in visible" :key="tx.id" class="transition-colors hover:bg-paper/60">
            <td class="px-5 py-3.5 whitespace-nowrap">
              <p class="font-medium text-ink">{{ formatDateShort(tx.transactionDate) }}</p>
              <p class="mt-0.5 text-xs text-muted">{{ weekdayOf(tx.transactionDate) }}</p>
            </td>
            <td class="max-w-[300px] px-5 py-3.5">
              <button
                  type="button"
                  class="block max-w-full truncate text-left font-medium text-ink underline-offset-2 hover:underline"
                  @click="ui.openTransactionForm(tx.id)"
              >
                {{ tx.title }}
              </button>
            </td>
            <td class="px-5 py-3.5 whitespace-nowrap">
                <span class="inline-flex items-center gap-2 rounded-full border border-line bg-paper/60 px-2.5 py-1 text-xs font-medium text-ink-soft">
                  <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: tx.color }" aria-hidden="true" />
                  {{ tx.categoryName }}
                </span>
            </td>
            <td
                class="tabular px-5 py-3.5 text-right font-bold whitespace-nowrap"
                :class="tx.signed > 0 ? 'text-income' : 'text-ink'"
            >
              {{ formatSignedRupiah(tx.signed) }}
            </td>
            <td class="px-5 py-3">
              <div class="flex items-center justify-end gap-0.5">
                <button
                    type="button"
                    class="icon-btn icon-btn-spruce"
                    :disabled="deletingId === tx.id"
                    :aria-label="`Ubah transaksi ${tx.title}`"
                    title="Ubah"
                    @click="ui.openTransactionForm(tx.id)"
                >
                  <Pencil :size="15" />
                </button>
                <button
                    type="button"
                    class="icon-btn icon-btn-danger"
                    :disabled="deletingId === tx.id"
                    :aria-label="`Hapus transaksi ${tx.title}`"
                    title="Hapus"
                    @click="pendingDelete = tx"
                >
                  <Trash2 :size="15" />
                </button>
              </div>
            </td>
          </tr>
          </tbody>
        </table>
      </div>

      <!-- Daftar mobile -->
      <div class="animate-rise mt-3 flex flex-col gap-3 [animation-delay:60ms] md:hidden">
        <section v-for="group in grouped" :key="group.date" class="card overflow-hidden">
          <header class="flex items-center justify-between gap-3 border-b border-line bg-paper/50 px-4 py-2.5">
            <p class="text-xs font-semibold text-ink-soft">
              {{ relativeDayLabel(group.date) ?? weekdayOf(group.date) }} · {{ formatDateShort(group.date) }}
            </p>
            <p class="tabular text-xs text-muted">{{ group.items.length }} transaksi</p>
          </header>
          <ul class="divide-y divide-line">
            <li v-for="tx in group.items" :key="tx.id" class="flex items-center gap-0.5 pr-1.5">
              <button
                  type="button"
                  class="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-paper/70"
                  :disabled="deletingId === tx.id"
                  :aria-label="`Ubah transaksi ${tx.title}`"
                  @click="ui.openTransactionForm(tx.id)"
              >
                <span
                    class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    :style="{ backgroundColor: `${tx.color}1f` }"
                    aria-hidden="true"
                >
                  <span class="h-2.5 w-2.5 rounded-full" :style="{ backgroundColor: tx.color }" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold text-ink">{{ tx.title }}</span>
                  <span class="mt-0.5 block truncate text-xs text-muted">{{ tx.categoryName }}</span>
                </span>
                <span
                    class="tabular shrink-0 text-sm font-bold"
                    :class="tx.signed > 0 ? 'text-income' : 'text-ink'"
                >
                  {{ formatSignedRupiah(tx.signed) }}
                </span>
              </button>
              <button
                  type="button"
                  class="icon-btn icon-btn-danger"
                  :disabled="deletingId === tx.id"
                  :aria-label="`Hapus transaksi ${tx.title}`"
                  @click="pendingDelete = tx"
              >
                <Trash2 :size="16" />
              </button>
            </li>
          </ul>
        </section>
      </div>

      <div v-if="remaining > 0" class="mt-4 flex flex-col items-center gap-2">
        <button type="button" class="btn btn-md btn-secondary w-full sm:w-auto" @click="loadMore">
          Muat {{ Math.min(remaining, PAGE_SIZE) }} transaksi lagi
        </button>
        <p class="text-xs text-muted">Menampilkan {{ visible.length }} dari {{ filtered.length }} transaksi</p>
      </div>
    </template>

    <ConfirmDialog
        v-model:open="deleteOpen"
        title="Hapus transaksi ini?"
        :description="deleteDescription"
        confirm-label="Ya, hapus"
        cancel-label="Batal"
        :loading="isDeleting"
        @confirm="confirmDelete"
    />
  </div>
</template>
