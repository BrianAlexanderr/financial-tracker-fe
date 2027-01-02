<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Plus, ReceiptText, Wallet } from 'lucide-vue-next'
import DeltaBadge from '@/components/dashboard/DeltaBadge.vue'
import DailyCashflowChart from '@/components/charts/DailyCashflowChart.vue'
import CategoryDonut from '@/components/charts/CategoryDonut.vue'
import MonthSwitcher from '@/components/ui/MonthSwitcher.vue'
import { useUiStore } from '@/stores/ui'
import { useTransactionsStore } from '@/stores/transactions'
import { useCategoriesStore } from '@/stores/categories'
import type { DonutSlice, TxType } from '@/types'
import {
  addMonths,
  daysInMonth,
  formatDateShort,
  formatPercent,
  formatRupiah,
  formatSignedRupiah,
  monthLabel,
  todayISO,
} from '@/lib/format'
import { percentChange } from '@/lib/summary'
import { OTHER_SLICE_COLOR } from '@/lib/chartTheme'

const ui = useUiStore()
const transactions = useTransactionsStore()
const categories = useCategoriesStore()

const isReady = ref(false)

async function loadDashboardData() {
  try {
    await Promise.allSettled([categories.fetchAll(), transactions.fetchAll()])
  } finally {
    isReady.value = true
  }
}

onMounted(() => {
  void loadDashboardData()
})

const FALLBACK_COLOR = '#8b948f'

const month = computed(() => ui.activeMonth)
const label = computed(() => monthLabel(month.value))
const summary = computed(() => transactions.summaryFor(month.value))
const previous = computed(() => transactions.summaryFor(addMonths(month.value, -1)))
const monthTransactions = computed(() => transactions.transactionsInMonth(month.value))
const isEmpty = computed(() => summary.value.count === 0)

const incomeDelta = computed(() => percentChange(summary.value.income, previous.value.income))
const expenseDelta = computed(() => percentChange(summary.value.expense, previous.value.expense))
const netDelta = computed(() => percentChange(summary.value.net, previous.value.net))

const savingsRate = computed(() =>
  summary.value.income > 0 ? Math.round((summary.value.net / summary.value.income) * 100) : null,
)

const recent = computed(() =>
  monthTransactions.value.slice(0, 5).map((item) => {
    const category = categories.byId[item.categoryId]
    return {
      id: item.id,
      title: item.description || category?.name || 'Tanpa deskripsi',
      categoryName: category?.name ?? 'Kategori dihapus',
      color: category?.color ?? FALLBACK_COLOR,
      date: item.transactionDate,
      signed: item.type === 'INCOME' ? item.amount : -item.amount,
    }
  }),
)

const compositionType = ref<TxType>('EXPENSE')
const breakdown = computed(() => summary.value.breakdown[compositionType.value])
const compositionTotal = computed(() =>
  compositionType.value === 'EXPENSE' ? summary.value.expense : summary.value.income,
)
const breakdownRows = computed(() =>
  breakdown.value.map((row) => {
    const category = categories.byId[row.categoryId]
    return {
      ...row,
      name: category?.name ?? 'Kategori dihapus',
      color: category?.color ?? FALLBACK_COLOR,
      percentText: formatPercent(row.share),
    }
  }),
)
const donutSlices = computed<DonutSlice[]>(() => {
  const rows = breakdownRows.value
  const slices: DonutSlice[] = rows.slice(0, 4).map((row) => ({
    label: row.name,
    value: row.amount,
    color: row.color,
  }))
  const rest = rows.slice(4).reduce((sum, row) => sum + row.amount, 0)
  if (rest > 0) slices.push({ label: 'Lainnya', value: rest, color: OTHER_SLICE_COLOR })
  return slices
})

const elapsedDays = computed(() => {
  const currentMonth = todayISO().slice(0, 7)
  if (month.value === currentMonth) return Number(todayISO().slice(8, 10))
  if (month.value > currentMonth) return 0
  return daysInMonth(month.value)
})
const averageDailyExpense = computed(() =>
  elapsedDays.value > 0 ? Math.round(summary.value.expense / elapsedDays.value) : null,
)
const priciestDay = computed(() => {
  const days = summary.value.daily.filter((point) => point.expense > 0)
  if (days.length === 0) return null
  const top = days.reduce((max, point) => (point.expense > max.expense ? point : max), days[0]!)
  return {
    label: `${top.day} ${monthLabel(month.value, { short: true, withYear: false })}`,
    amount: top.expense,
  }
})
const topExpenseCategory = computed(() => {
  const row = summary.value.breakdown.EXPENSE[0]
  if (!row) return null
  const category = categories.byId[row.categoryId]
  return { name: category?.name ?? 'Kategori dihapus', amount: row.amount }
})
</script>

<template>
  <div v-if="isReady">
    <div class="mb-4 flex items-center justify-between gap-3 lg:hidden">
      <p class="eyebrow text-muted">Periode</p>
      <MonthSwitcher />
    </div>

    <div v-if="isEmpty" class="card animate-rise flex flex-col items-center px-6 py-14 text-center sm:py-20">
      <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-spruce-tint text-spruce">
        <ReceiptText :size="22" aria-hidden="true" />
      </span>
      <h2 class="mt-4 text-lg font-bold tracking-tight text-balance text-ink">
        Belum ada transaksi di {{ label }}
      </h2>
      <p class="mt-1.5 max-w-sm text-sm leading-relaxed text-pretty text-muted">
        Mulai dari pengeluaran kecil hari ini — kopi, transportasi, atau belanja bulanan. Ringkasan dan grafik
        akan muncul otomatis di sini.
      </p>
      <button type="button" class="btn btn-md btn-primary mt-5" @click="ui.openTransactionForm()">
        <Plus :size="16" :stroke-width="2.4" />
        Catat transaksi pertama
      </button>
      <p class="mt-3 text-xs text-muted">Atau pindah ke bulan lain lewat pemilih bulan.</p>
    </div>

    <template v-else>
      <section class="animate-rise grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Ringkasan bulanan">
        <article class="card p-5">
          <div class="flex items-center justify-between gap-3">
            <h2 class="flex items-center gap-2 text-[13px] font-semibold text-ink-soft">
              <span class="h-2 w-2 rounded-full bg-income" aria-hidden="true" />
              Pemasukan
            </h2>
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-income-soft text-income" aria-hidden="true">
              <ArrowDownLeft :size="17" :stroke-width="2.2" />
            </span>
          </div>
          <p class="tabular mt-3 text-[27px] leading-none font-bold tracking-tight text-ink">
            {{ formatRupiah(summary.income) }}
          </p>
          <div class="mt-2.5">
            <DeltaBadge :value="incomeDelta" :higher-is-better="true" />
          </div>
        </article>

        <article class="card p-5">
          <div class="flex items-center justify-between gap-3">
            <h2 class="flex items-center gap-2 text-[13px] font-semibold text-ink-soft">
              <span class="h-2 w-2 rounded-full bg-expense" aria-hidden="true" />
              Pengeluaran
            </h2>
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-expense-soft text-expense" aria-hidden="true">
              <ArrowUpRight :size="17" :stroke-width="2.2" />
            </span>
          </div>
          <p class="tabular mt-3 text-[27px] leading-none font-bold tracking-tight text-ink">
            {{ formatRupiah(summary.expense) }}
          </p>
          <div class="mt-2.5">
            <DeltaBadge :value="expenseDelta" :higher-is-better="false" />
          </div>
        </article>

        <article class="relative overflow-hidden rounded-2xl bg-spruce p-5 text-cream sm:col-span-2 xl:col-span-1">
          <div
            class="pointer-events-none absolute inset-0 opacity-[0.08]"
            style="background-image: repeating-linear-gradient(to bottom, transparent 0 39px, #f4f1e6 39px 40px)"
            aria-hidden="true"
          />
          <div class="relative flex items-center justify-between gap-3">
            <h2 class="text-[13px] font-semibold text-cream/75">Selisih bersih</h2>
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-cream/10 text-cream/80" aria-hidden="true">
              <Wallet :size="17" />
            </span>
          </div>
          <p class="tabular relative mt-3 text-[27px] leading-none font-bold tracking-tight">
            {{ formatSignedRupiah(summary.net) }}
          </p>
          <div class="relative mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <DeltaBadge :value="netDelta" :higher-is-better="true" on-dark />
            <span class="text-xs text-cream/50">
              {{
                savingsRate !== null
                  ? `· Rasio tabungan ${formatPercent(savingsRate)}`
                  : '· Belum ada pemasukan'
              }}
            </span>
          </div>
        </article>
      </section>

      <section class="mt-3 grid gap-3 lg:grid-cols-12" aria-label="Grafik bulanan">
        <article class="card animate-rise flex flex-col p-5 [animation-delay:60ms] lg:col-span-8">
          <header class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div>
              <h2 class="text-[15px] font-bold tracking-tight text-ink">Arus kas harian</h2>
              <p class="mt-0.5 text-[13px] text-muted">Pemasukan ke atas, pengeluaran ke bawah · {{ label }}</p>
            </div>
            <div class="flex items-center gap-4 text-xs font-medium text-ink-soft">
              <span class="flex items-center gap-1.5">
                <span class="h-2 w-2 rounded-full bg-income" aria-hidden="true" />
                Pemasukan
              </span>
              <span class="flex items-center gap-1.5">
                <span class="h-2 w-2 rounded-full bg-expense" aria-hidden="true" />
                Pengeluaran
              </span>
            </div>
          </header>
          <div class="relative mt-4 min-h-56 flex-1 sm:min-h-64">
            <DailyCashflowChart :daily="summary.daily" :month-label="label" />
          </div>
        </article>

        <article class="card animate-rise p-5 [animation-delay:120ms] lg:col-span-4">
          <header class="flex items-center justify-between gap-2">
            <h2 class="text-[15px] font-bold tracking-tight text-ink">Komposisi</h2>
            <div class="inline-flex rounded-lg bg-paper p-0.5 text-xs font-semibold" role="tablist" aria-label="Jenis komposisi">
              <button
                type="button"
                role="tab"
                :aria-selected="compositionType === 'EXPENSE'"
                class="h-7 rounded-md px-2.5 transition-colors"
                :class="compositionType === 'EXPENSE' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'"
                @click="compositionType = 'EXPENSE'"
              >
                Pengeluaran
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="compositionType === 'INCOME'"
                class="h-7 rounded-md px-2.5 transition-colors"
                :class="compositionType === 'INCOME' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'"
                @click="compositionType = 'INCOME'"
              >
                Pemasukan
              </button>
            </div>
          </header>

          <template v-if="breakdownRows.length > 0">
            <div class="mt-4">
              <CategoryDonut
                :slices="donutSlices"
                :total="compositionTotal"
                :center-label="compositionType === 'EXPENSE' ? 'Total pengeluaran' : 'Total pemasukan'"
                :chart-label="`Komposisi ${compositionType === 'EXPENSE' ? 'pengeluaran' : 'pemasukan'} per kategori bulan ${label}`"
              />
            </div>

            <ul class="mt-5 flex flex-col gap-3.5">
              <li v-for="row in breakdownRows.slice(0, 5)" :key="row.categoryId">
                <div class="flex items-baseline justify-between gap-3">
                  <p class="flex min-w-0 items-center gap-2 text-[13px] font-medium text-ink">
                    <span class="h-2.5 w-2.5 shrink-0 rounded-full" :style="{ backgroundColor: row.color }" aria-hidden="true" />
                    <span class="truncate">{{ row.name }}</span>
                  </p>
                  <p class="tabular shrink-0 text-[13px] font-semibold text-ink">{{ formatRupiah(row.amount) }}</p>
                </div>
                <div class="mt-1.5 flex items-center gap-2">
                  <div class="h-1 flex-1 overflow-hidden rounded-full bg-line">
                    <div class="h-full rounded-full" :style="{ width: `${row.share}%`, backgroundColor: row.color }" />
                  </div>
                  <span class="tabular w-9 shrink-0 text-right text-[11px] text-muted">{{ row.percentText }}</span>
                </div>
              </li>
            </ul>
          </template>

          <div v-else class="mt-4 flex flex-col items-center rounded-xl border border-dashed border-line px-4 py-10 text-center">
            <p class="text-sm font-medium text-ink-soft">
              Belum ada {{ compositionType === 'EXPENSE' ? 'pengeluaran' : 'pemasukan' }} di {{ label }}
            </p>
            <p class="mt-1 text-xs text-muted">Komposisi kategori muncul setelah ada transaksi.</p>
          </div>
        </article>
      </section>

      <section class="mt-3 grid gap-3 lg:grid-cols-12" aria-label="Transaksi dan rincian">
        <article class="card animate-rise overflow-hidden [animation-delay:180ms] lg:col-span-7">
          <header class="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
            <div>
              <h2 class="text-[15px] font-bold tracking-tight text-ink">Transaksi terbaru</h2>
              <p class="mt-0.5 text-[13px] text-muted">5 catatan terakhir di {{ label }}</p>
            </div>
            <RouterLink
              :to="{ name: 'transactions' }"
              class="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold whitespace-nowrap text-spruce underline-offset-2 hover:underline"
            >
              Lihat semua
              <ArrowRight :size="14" aria-hidden="true" />
            </RouterLink>
          </header>

          <ul class="divide-y divide-line border-t border-line">
            <li v-for="item in recent" :key="item.id">
              <button
                type="button"
                class="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-paper/70"
                :aria-label="`Ubah transaksi ${item.title}`"
                @click="ui.openTransactionForm(item.id)"
              >
                <span
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  :style="{ backgroundColor: `${item.color}1f` }"
                  aria-hidden="true"
                >
                  <span class="h-2.5 w-2.5 rounded-full" :style="{ backgroundColor: item.color }" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold text-ink">{{ item.title }}</span>
                  <span class="mt-0.5 block truncate text-xs text-muted">
                    {{ item.categoryName }} · {{ formatDateShort(item.date) }}
                  </span>
                </span>
                <span
                  class="tabular shrink-0 text-sm font-bold"
                  :class="item.signed > 0 ? 'text-income' : 'text-ink'"
                >
                  {{ formatSignedRupiah(item.signed) }}
                </span>
              </button>
            </li>
          </ul>
        </article>

        <article class="card animate-rise p-5 [animation-delay:240ms] lg:col-span-5">
          <h2 class="text-[15px] font-bold tracking-tight text-ink">Rincian singkat</h2>
          <p class="mt-0.5 text-[13px] text-muted">Angka kunci dari catatan {{ label }}.</p>

          <dl class="mt-3 divide-y divide-line text-sm">
            <div class="flex items-center justify-between gap-4 py-3.5">
              <dt class="text-ink-soft">Rata-rata pengeluaran / hari</dt>
              <dd class="tabular font-semibold text-ink">
                {{ averageDailyExpense !== null ? formatRupiah(averageDailyExpense) : '—' }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-4 py-3.5">
              <dt class="text-ink-soft">Transaksi tercatat</dt>
              <dd class="tabular font-semibold text-ink">{{ summary.count }} transaksi</dd>
            </div>
            <div class="flex items-center justify-between gap-4 py-3.5">
              <dt class="text-ink-soft">Hari paling boros</dt>
              <dd class="text-right font-semibold text-ink">
                <span v-if="priciestDay">
                  {{ priciestDay.label }}
                  <span class="tabular block text-xs font-medium text-muted">{{ formatRupiah(priciestDay.amount) }}</span>
                </span>
                <span v-else class="text-muted">—</span>
              </dd>
            </div>
            <div class="flex items-center justify-between gap-4 py-3.5">
              <dt class="text-ink-soft">Kategori terbesar</dt>
              <dd class="text-right font-semibold text-ink">
                <span v-if="topExpenseCategory">
                  {{ topExpenseCategory.name }}
                  <span class="tabular block text-xs font-medium text-muted">{{ formatRupiah(topExpenseCategory.amount) }}</span>
                </span>
                <span v-else class="text-muted">—</span>
              </dd>
            </div>
          </dl>
        </article>
      </section>
    </template>
  </div>
</template>
