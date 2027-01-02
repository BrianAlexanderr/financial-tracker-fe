<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import CategoryFormModal from '@/components/categories/CategoryFormModal.vue'
import { useCategoriesStore } from '@/stores/categories'
import { useTransactionsStore } from '@/stores/transactions'
import { useUiStore } from '@/stores/ui'
import type { Category, TxType } from '@/types'
import { formatRupiah, monthLabel } from '@/lib/format'

const categories = useCategoriesStore()
const transactions = useTransactionsStore()
const ui = useUiStore()

const month = computed(() => ui.activeMonth)
const monthShort = computed(() => monthLabel(month.value, { short: true }))

const monthUsage = computed(() => {
  const map = new Map<string, { count: number; total: number }>()
  for (const tx of transactions.transactionsInMonth(month.value)) {
    const entry = map.get(tx.categoryId) ?? { count: 0, total: 0 }
    entry.count += 1
    entry.total += tx.amount
    map.set(tx.categoryId, entry)
  }
  return map
})

function usageText(category: Category): string {
  const usage = monthUsage.value.get(category.id)
  const totalUsed = transactions.countByCategory[category.id] ?? 0
  if (!usage) {
    return totalUsed > 0
        ? `Tidak ada transaksi di ${monthShort.value} · ${totalUsed} total`
        : 'Belum pernah dipakai'
  }
  const base = `${usage.count} transaksi · ${formatRupiah(usage.total)} di ${monthShort.value}`
  return totalUsed > usage.count ? `${base} · ${totalUsed} total` : base
}

const panels = computed(() => [
  {
    type: 'EXPENSE' as TxType,
    title: 'Pengeluaran',
    hint: 'Untuk semua uang yang keluar.',
    dot: 'bg-expense',
    items: categories.active.filter((category) => category.type === 'EXPENSE'),
  },
  {
    type: 'INCOME' as TxType,
    title: 'Pemasukan',
    hint: 'Untuk semua uang yang masuk.',
    dot: 'bg-income',
    items: categories.active.filter((category) => category.type === 'INCOME'),
  },
])

const busyId = ref<string | null>(null)
const deleting = ref(false)
const archivingBlocked = ref(false)

async function loadCategories() {
  try {
    await categories.fetchAll()
  } catch {
    // Error sudah disimpan di categories.error
  }
}

async function loadCategoriesData() {
  await Promise.allSettled([loadCategories(), transactions.fetchAll()])
}

onMounted(() => {
  void loadCategoriesData()
})

const formOpen = ref(false)
const editingCategory = ref<Category | null>(null)
const initialType = ref<TxType>('EXPENSE')

function openCreate(type: TxType) {
  editingCategory.value = null
  initialType.value = type
  formOpen.value = true
}

function openEdit(category: Category) {
  editingCategory.value = category
  initialType.value = category.type
  formOpen.value = true
}

async function archiveCategory(category: Category): Promise<boolean> {
  if (busyId.value === category.id) return false
  busyId.value = category.id
  try {
    const result = await categories.archive(category.id)
    if (!result.ok) {
      ui.notify({ title: 'Gagal mengarsipkan kategori', message: result.message, tone: 'danger' })
      return false
    }
    ui.notify({
      title: 'Kategori diarsipkan',
      message: `${category.name} tidak lagi muncul saat mencatat transaksi baru.`,
      tone: 'info',
    })
    return true
  } finally {
    busyId.value = null
  }
}

async function restoreCategory(category: Category) {
  if (busyId.value === category.id) return
  busyId.value = category.id
  try {
    const result = await categories.restore(category.id)
    if (!result.ok) {
      ui.notify({ title: 'Gagal memulihkan kategori', message: result.message, tone: 'danger' })
      return
    }
    ui.notify({ title: 'Kategori dipulihkan', message: `${category.name} kembali bisa dipakai.` })
  } finally {
    busyId.value = null
  }
}

// Penghapusan: kategori terpakai diarahkan ke arsip (FR-05).
const blockedTarget = ref<Category | null>(null)
const blockedOpen = computed({
  get: () => blockedTarget.value !== null,
  set: (value: boolean) => {
    if (!value && !archivingBlocked.value) blockedTarget.value = null
  },
})
const blockedDescription = computed(() => {
  const target = blockedTarget.value
  if (!target) return ''
  const used = transactions.countByCategory[target.id] ?? 0
  return used > 0
      ? `"${target.name}" masih dipakai oleh ${used} transaksi.`
      : `"${target.name}" masih dipakai oleh transaksi yang ada.`
})

async function archiveBlocked() {
  const target = blockedTarget.value
  if (!target || archivingBlocked.value) return
  archivingBlocked.value = true
  try {
    const ok = await archiveCategory(target)
    if (ok) blockedTarget.value = null
  } finally {
    archivingBlocked.value = false
  }
}

const pendingDelete = ref<Category | null>(null)
const deleteOpen = computed({
  get: () => pendingDelete.value !== null,
  set: (value: boolean) => {
    if (!value && !deleting.value) pendingDelete.value = null
  },
})
const deleteTitle = computed(() =>
    pendingDelete.value ? `Hapus kategori "${pendingDelete.value.name}"?` : 'Hapus kategori?',
)
const deleteDescription = computed(() =>
    pendingDelete.value
        ? `Kategori "${pendingDelete.value.name}" belum dipakai transaksi apa pun, jadi aman dihapus permanen.`
        : '',
)

function askRemove(category: Category) {
  const used = transactions.countByCategory[category.id] ?? 0
  if (used > 0) {
    blockedTarget.value = category
    return
  }
  pendingDelete.value = category
}

async function confirmDelete() {
  const target = pendingDelete.value
  if (!target || deleting.value) return
  deleting.value = true
  try {
    const result = await categories.remove(target.id)
    if (!result.ok) {
      pendingDelete.value = null
      if (result.code === 'IN_USE') {
        blockedTarget.value = target
        return
      }
      ui.notify({ title: 'Gagal menghapus kategori', message: result.message, tone: 'danger' })
      return
    }
    pendingDelete.value = null
    ui.notify({
      title: 'Kategori dihapus',
      message: `${target.name} sudah tidak ada di daftar.`,
      tone: 'info',
    })
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div>
    <div class="animate-rise mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="max-w-2xl text-[13px] leading-relaxed text-muted">
        Kategori bawaan bisa diubah namanya, diganti warnanya, atau diarsipkan. Kategori yang masih dipakai
        transaksi tidak bisa dihapus agar riwayat lama tetap utuh.
      </p>
      <button type="button" class="btn btn-md btn-primary shrink-0 self-start sm:self-auto" @click="openCreate('EXPENSE')">
        <Plus :size="16" :stroke-width="2.4" aria-hidden="true" />
        Tambah kategori
      </button>
    </div>

    <div
        v-if="categories.error && categories.items.length === 0"
        class="card mb-3 flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm"
        role="alert"
    >
      <p class="text-danger">{{ categories.error }}</p>
      <button type="button" class="btn btn-secondary h-9 px-3 text-[13px]" @click="loadCategories">
        Coba lagi
      </button>
    </div>

    <div v-if="categories.loading && categories.items.length === 0" class="grid gap-3 lg:grid-cols-2">
      <section v-for="n in 2" :key="n" class="card p-5">
        <div class="h-5 w-32 animate-pulse rounded bg-paper" />
        <div class="mt-4 space-y-3">
          <div v-for="row in 3" :key="row" class="h-11 animate-pulse rounded-xl bg-paper" />
        </div>
      </section>
    </div>

    <div v-else class="grid items-start gap-3 lg:grid-cols-2">
      <section
          v-for="(panel, index) in panels"
          :key="panel.type"
          class="card animate-rise overflow-hidden"
          :style="{ animationDelay: `${index * 60}ms` }"
          :aria-labelledby="`panel-${panel.type}`"
      >
        <header class="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
          <div>
            <h2 :id="`panel-${panel.type}`" class="flex items-center gap-2 text-[15px] font-bold tracking-tight text-ink">
              <span class="h-2 w-2 rounded-full" :class="panel.dot" aria-hidden="true" />
              {{ panel.title }}
            </h2>
            <p class="mt-0.5 text-[13px] text-muted">{{ panel.hint }}</p>
          </div>
          <span class="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-ink-soft">
            {{ panel.items.length }} kategori
          </span>
        </header>

        <ul v-if="panel.items.length > 0" class="divide-y divide-line border-t border-line">
          <li v-for="category in panel.items" :key="category.id" class="flex items-center gap-2.5 px-4 py-3 sm:gap-3 sm:px-5">
            <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                :style="{ backgroundColor: `${category.color}1f` }"
                aria-hidden="true"
            >
              <span class="h-2.5 w-2.5 rounded-full" :style="{ backgroundColor: category.color }" />
            </span>

            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-ink">{{ category.name }}</p>
              <p class="mt-0.5 truncate text-xs text-muted">{{ usageText(category) }}</p>
            </div>

            <div class="flex shrink-0 items-center gap-0">
              <button
                  type="button"
                  class="icon-btn icon-btn-spruce"
                  :disabled="busyId === category.id || deleting"
                  :aria-label="`Ubah kategori ${category.name}`"
                  title="Ubah"
                  @click="openEdit(category)"
              >
                <Pencil :size="15" />
              </button>
              <button
                  type="button"
                  class="icon-btn"
                  :disabled="busyId === category.id || deleting"
                  :aria-label="`Arsipkan kategori ${category.name}`"
                  title="Arsipkan"
                  @click="archiveCategory(category)"
              >
                <Archive :size="15" />
              </button>
              <button
                  type="button"
                  class="icon-btn icon-btn-danger"
                  :disabled="busyId === category.id || deleting"
                  :aria-label="`Hapus kategori ${category.name}`"
                  :title="(transactions.countByCategory[category.id] ?? 0) > 0 ? 'Masih dipakai transaksi' : 'Hapus'"
                  @click="askRemove(category)"
              >
                <Trash2 :size="15" />
              </button>
            </div>
          </li>
        </ul>

        <div v-else class="border-t border-line px-5 py-8 text-center text-sm text-muted">
          Belum ada kategori {{ panel.title.toLowerCase() }}.
          <button
              type="button"
              class="font-semibold text-spruce underline underline-offset-2"
              @click="openCreate(panel.type)"
          >
            Tambah sekarang
          </button>
        </div>
      </section>
    </div>

    <section v-if="categories.archived.length > 0" class="card animate-rise mt-3 overflow-hidden" aria-labelledby="archived-heading">
      <header class="flex items-start justify-between gap-3 px-5 py-4">
        <div>
          <h2 id="archived-heading" class="text-[15px] font-bold tracking-tight text-ink">Diarsipkan</h2>
          <p class="mt-0.5 text-[13px] leading-relaxed text-muted">
            Tersembunyi dari pilihan transaksi baru, tetapi riwayat lamanya tetap utuh.
          </p>
        </div>
        <span class="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-ink-soft">
          {{ categories.archived.length }}
        </span>
      </header>

      <ul class="divide-y divide-line border-t border-line">
        <li v-for="category in categories.archived" :key="category.id" class="flex items-center gap-3 px-4 py-3 sm:px-5">
          <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-70"
              :style="{ backgroundColor: `${category.color}1f` }"
              aria-hidden="true"
          >
            <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: category.color }" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-ink-soft">{{ category.name }}</p>
            <p class="mt-0.5 truncate text-xs text-muted">
              {{ category.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran' }} · {{ transactions.countByCategory[category.id] ?? 0 }} transaksi
            </p>
          </div>
          <button
              type="button"
              class="btn btn-secondary h-9 px-3 text-[13px]"
              :disabled="busyId === category.id"
              @click="restoreCategory(category)"
          >
            <ArchiveRestore :size="15" aria-hidden="true" />
            Pulihkan
          </button>
        </li>
      </ul>
    </section>

    <CategoryFormModal v-model:open="formOpen" :category="editingCategory" :initial-type="initialType" />

    <BaseModal
        v-model:open="blockedOpen"
        title="Kategori masih dipakai"
        :description="blockedDescription"
        size="sm"
    >
      <p class="text-sm leading-relaxed text-ink-soft">
        Kategori yang masih direferensikan transaksi tidak bisa dihapus permanen. Arsipkan saja — kategori akan
        hilang dari pilihan transaksi baru, sementara riwayat lama tetap utuh.
      </p>
      <template #footer>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
              type="button"
              class="btn btn-md btn-secondary"
              data-autofocus
              :disabled="archivingBlocked"
              @click="blockedTarget = null"
          >
            Batal
          </button>
          <button
              type="button"
              class="btn btn-md btn-primary"
              :disabled="archivingBlocked || (blockedTarget ? busyId === blockedTarget.id : false)"
              @click="archiveBlocked"
          >
            <Archive :size="15" aria-hidden="true" />
            Arsipkan kategori
          </button>
        </div>
      </template>
    </BaseModal>

    <ConfirmDialog
        v-model:open="deleteOpen"
        :title="deleteTitle"
        :description="deleteDescription"
        confirm-label="Ya, hapus"
        cancel-label="Batal"
        :loading="deleting"
        @confirm="confirmDelete"
    />
  </div>
</template>
