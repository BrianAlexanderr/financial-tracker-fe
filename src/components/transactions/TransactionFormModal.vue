<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowDownLeft, ArrowUpRight, TriangleAlert } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useUiStore } from '@/stores/ui'
import { useTransactionsStore } from '@/stores/transactions'
import { useCategoriesStore } from '@/stores/categories'
import type { Category, TxType } from '@/types'
import { formatRupiah, isValidISODate, monthLabel, parseMonthKey, toISODate, todayISO } from '@/lib/format'

const ui = useUiStore()
const categories = useCategoriesStore()
const transactions = useTransactionsStore()
const router = useRouter()

const TYPE_OPTIONS = [
  { value: 'EXPENSE' as TxType, label: 'Pengeluaran', icon: ArrowUpRight },
  { value: 'INCOME' as TxType, label: 'Pemasukan', icon: ArrowDownLeft },
]

const groupFormat = new Intl.NumberFormat('id-ID')
const MAX_AMOUNT_DIGITS = 12
const MAX_DESCRIPTION = 80

const form = reactive({
  type: 'EXPENSE' as TxType,
  amountDigits: '',
  categoryId: '',
  transactionDate: todayISO(),
  description: '',
})
const errors = reactive({ amount: '', categoryId: '', transactionDate: '', description: '' })
const formError = ref('')

const editing = computed(
  () => transactions.sorted.find((tx) => tx.id === ui.transactionForm.transactionId) ?? null,
)
const isEdit = computed(() => editing.value !== null)
const title = computed(() => (isEdit.value ? 'Ubah transaksi' : 'Catat transaksi'))
const description = computed(() =>
  isEdit.value
    ? 'Perubahan langsung memperbarui ringkasan bulanan.'
    : 'Catat dalam beberapa detik. Tanggal sudah terisi otomatis.',
)

const formattedAmount = computed(() =>
  form.amountDigits ? groupFormat.format(Number(form.amountDigits)) : '',
)

const availableCategories = computed<Category[]>(() => {
  const list = categories.activeByType(form.type)
  const current = editing.value
  if (!current || current.type !== form.type) return list
  const currentCategory = categories.byId[current.categoryId]
  if (currentCategory?.archivedAt && !list.some((category) => category.id === currentCategory.id)) {
    return [currentCategory, ...list]
  }
  return list
})

function defaultDate(): string {
  const today = todayISO()
  const active = ui.activeMonth
  if (active === today.slice(0, 7)) return today
  const { year, monthIndex } = parseMonthKey(active)
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  return toISODate(new Date(year, monthIndex, lastDay))
}

function clearErrors() {
  errors.amount = ''
  errors.categoryId = ''
  errors.transactionDate = ''
  errors.description = ''
  formError.value = ''
}

function hydrate() {
  clearErrors()
  const existing = editing.value
  if (existing) {
    form.type = existing.type
    form.amountDigits = String(existing.amount)
    form.categoryId = existing.categoryId
    form.transactionDate = existing.transactionDate
    form.description = existing.description
    return
  }
  form.type = 'EXPENSE'
  form.amountDigits = ''
  form.categoryId = ''
  form.description = ''
  form.transactionDate = defaultDate()
}

watch(
  () => ui.transactionForm.open,
  (open) => {
    if (open) hydrate()
  },
)

function setType(next: TxType) {
  if (form.type === next) return
  form.type = next
  const selected = categories.byId[form.categoryId]
  if (selected && selected.type !== next) form.categoryId = ''
  if (errors.categoryId) errors.categoryId = ''
}

function onAmountInput(event: Event) {
  const input = event.target as HTMLInputElement
  const digits = input.value
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, MAX_AMOUNT_DIGITS)
  form.amountDigits = digits
  input.value = digits ? groupFormat.format(Number(digits)) : ''
  if (errors.amount) errors.amount = ''
}

function selectCategory(id: string) {
  form.categoryId = id
  if (errors.categoryId) errors.categoryId = ''
}

function goToCategories() {
  ui.closeTransactionForm()
  router.push({ name: 'categories' })
}

function onFormKeydown(event: KeyboardEvent) {
  // Enter saat komposisi IME (mis. papan ketik CJK) dipakai untuk mengonfirmasi teks, bukan mengirim formulir.
  if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) {
    event.preventDefault()
  }
}

async function submit() {
  clearErrors()
  const amount = Number(form.amountDigits || '0')

  if (!form.amountDigits || amount <= 0) errors.amount = 'Masukkan nominal lebih besar dari Rp 0.'
  if (!form.categoryId) errors.categoryId = 'Pilih salah satu kategori.'
  if (!isValidISODate(form.transactionDate)) errors.transactionDate = 'Tanggal transaksi tidak valid.'
  if (form.description.trim().length > MAX_DESCRIPTION) {
    errors.description = `Deskripsi maksimal ${MAX_DESCRIPTION} karakter.`
  }

  if (errors.amount || errors.categoryId || errors.transactionDate || errors.description) {
    formError.value = 'Periksa kembali isian yang ditandai.'
    return
  }

  const draft = {
    type: form.type,
    amount,
    categoryId: form.categoryId,
    transactionDate: form.transactionDate,
    description: form.description.trim(),
  }

  const existing = editing.value
  const result = existing ? await transactions.update(existing.id, draft) : await transactions.create(draft)
  if (!result.ok) {
    formError.value = result.message
    return
  }

  const saved = result.data
  const savedMonth = saved.transactionDate.slice(0, 7)
  ui.setActiveMonth(savedMonth)
  ui.notify(
    existing
      ? { title: 'Transaksi diperbarui', message: `${formatRupiah(saved.amount)} · ${monthLabel(savedMonth)}` }
      : { title: 'Transaksi tercatat', message: `${formatRupiah(saved.amount)} · ${monthLabel(savedMonth)}` },
  )
  ui.closeTransactionForm()
}
</script>

<template>
  <BaseModal
    :open="ui.transactionForm.open"
    :title="title"
    :description="description"
    @update:open="(value) => !value && ui.closeTransactionForm()"
  >
    <form id="transaction-form" class="flex flex-col gap-5" novalidate @submit.prevent="submit" @keydown="onFormKeydown">
      <div>
        <div class="grid grid-cols-2 gap-2" role="group" aria-label="Tipe transaksi">
          <button
            v-for="option in TYPE_OPTIONS"
            :key="option.value"
            type="button"
            :aria-pressed="form.type === option.value"
            class="flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors"
            :class="
              form.type === option.value
                ? option.value === 'INCOME'
                  ? 'border-income bg-income-soft text-income'
                  : 'border-expense bg-expense-soft text-expense'
                : 'border-line bg-surface text-ink-soft hover:border-line-strong'
            "
            @click="setType(option.value)"
          >
            <component :is="option.icon" :size="16" :stroke-width="2.2" />
            {{ option.label }}
          </button>
        </div>
      </div>

      <div>
        <label for="tx-amount" class="label">Nominal</label>
        <div class="relative">
          <span class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-base font-semibold text-muted" aria-hidden="true">
            Rp
          </span>
          <input
            id="tx-amount"
            data-autofocus
            inputmode="numeric"
            autocomplete="off"
            placeholder="0"
            :value="formattedAmount"
            class="input tabular h-12 py-3 pl-11 text-xl font-bold"
            :aria-invalid="errors.amount ? 'true' : undefined"
            :aria-describedby="errors.amount ? 'tx-amount-error' : undefined"
            @input="onAmountInput"
          />
        </div>
        <p v-if="errors.amount" id="tx-amount-error" class="field-error">{{ errors.amount }}</p>
      </div>

      <div>
        <span id="tx-category-label" class="label">Kategori</span>
        <div
          v-if="availableCategories.length > 0"
          role="radiogroup"
          aria-labelledby="tx-category-label"
          class="flex flex-wrap gap-2"
          :aria-describedby="errors.categoryId ? 'tx-category-error' : undefined"
        >
          <button
            v-for="category in availableCategories"
            :key="category.id"
            type="button"
            role="radio"
            :aria-checked="form.categoryId === category.id"
            class="inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[13px] font-medium transition-colors"
            :class="
              form.categoryId === category.id
                ? 'border-spruce bg-spruce-tint text-spruce'
                : 'border-line bg-surface text-ink-soft hover:border-line-strong'
            "
            @click="selectCategory(category.id)"
          >
            <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: category.color }" aria-hidden="true" />
            {{ category.name }}
            <span v-if="category.archivedAt" class="text-[10px] text-muted">(arsip)</span>
          </button>
        </div>

        <div v-else class="rounded-xl border border-dashed border-line-strong bg-paper/60 px-4 py-3 text-sm text-muted">
          Belum ada kategori {{ form.type === 'INCOME' ? 'pemasukan' : 'pengeluaran' }} yang aktif.
          <button type="button" class="font-semibold text-spruce underline underline-offset-2" @click="goToCategories">
            Tambah kategori dulu
          </button>
        </div>
        <p v-if="errors.categoryId" id="tx-category-error" class="field-error">{{ errors.categoryId }}</p>
      </div>

      <div class="grid gap-4 sm:grid-cols-[10.5rem_minmax(0,1fr)]">
        <div>
          <label for="tx-date" class="label">Tanggal</label>
          <input
            id="tx-date"
            v-model="form.transactionDate"
            type="date"
            class="input"
            :aria-invalid="errors.transactionDate ? 'true' : undefined"
            :aria-describedby="errors.transactionDate ? 'tx-date-error' : undefined"
          />
          <p v-if="errors.transactionDate" id="tx-date-error" class="field-error">{{ errors.transactionDate }}</p>
        </div>

        <div>
          <label for="tx-description" class="label">
            Deskripsi <span class="font-normal text-muted">(opsional)</span>
          </label>
          <input
            id="tx-description"
            v-model="form.description"
            type="text"
            maxlength="80"
            autocomplete="off"
            placeholder="Misal: Makan siang di warteg"
            class="input"
            :aria-invalid="errors.description ? 'true' : undefined"
            :aria-describedby="errors.description ? 'tx-description-error' : undefined"
          />
          <p v-if="errors.description" id="tx-description-error" class="field-error">{{ errors.description }}</p>
        </div>
      </div>

      <p
        v-if="formError"
        role="alert"
        class="flex items-start gap-2 rounded-xl bg-expense-soft px-3.5 py-3 text-sm leading-relaxed text-expense"
      >
        <TriangleAlert :size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
        {{ formError }}
      </p>
    </form>

    <template #footer>
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" class="btn btn-md btn-secondary" @click="ui.closeTransactionForm()">Batal</button>
        <button type="submit" form="transaction-form" class="btn btn-md btn-primary px-5">
          {{ isEdit ? 'Simpan perubahan' : 'Simpan transaksi' }}
        </button>
      </div>
    </template>
  </BaseModal>
</template>
