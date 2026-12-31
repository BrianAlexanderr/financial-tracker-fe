<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ArrowDownLeft, ArrowUpRight, Check, TriangleAlert } from 'lucide-vue-next'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useCategoriesStore } from '@/stores/categories'
import { useTransactionsStore } from '@/stores/transactions'
import { useUiStore } from '@/stores/ui'
import { CATEGORY_COLORS } from '@/lib/seed'
import type { Category, TxType } from '@/types'

const props = defineProps<{
  open: boolean
  category: Category | null
  initialType: TxType
}>()

const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const categories = useCategoriesStore()
const transactions = useTransactionsStore()
const ui = useUiStore()

const TYPE_OPTIONS = [
  { value: 'EXPENSE' as TxType, label: 'Pengeluaran', icon: ArrowUpRight },
  { value: 'INCOME' as TxType, label: 'Pemasukan', icon: ArrowDownLeft },
]
const MAX_NAME = 28

const COLOR_NAMES: Record<string, string> = {
  '#1d7a5b': 'Hijau',
  '#2f6f8f': 'Biru laut',
  '#3b7ea1': 'Biru',
  '#4b9a8b': 'Teal',
  '#7c8b3a': 'Olive',
  '#a6782e': 'Emas',
  '#c07a4a': 'Cokelat muda',
  '#bf5a3f': 'Terakota',
  '#b44d6b': 'Merah muda',
  '#8c6bb1': 'Ungu',
  '#6b7a99': 'Abu kebiruan',
  '#5f7f6f': 'Hijau sage',
}

const form = reactive({
  name: '',
  type: 'EXPENSE' as TxType,
  color: CATEGORY_COLORS[0] as string,
})
const nameError = ref('')
const formError = ref('')

const isEdit = computed(() => props.category !== null)
const title = computed(() => (isEdit.value ? 'Ubah kategori' : 'Tambah kategori'))
const description = computed(() =>
  isEdit.value
    ? 'Perubahan nama dan warna berlaku untuk seluruh riwayat kategori ini.'
    : 'Kategori baru langsung bisa dipakai saat mencatat transaksi.',
)
const usedCount = computed(() => (props.category ? (transactions.countByCategory[props.category.id] ?? 0) : 0))
const typeLocked = computed(() => isEdit.value && usedCount.value > 0)
const previewName = computed(() => form.name.trim() || 'Nama kategori')

function suggestColor(type: TxType): string {
  const used = new Set(categories.items.filter((category) => category.type === type).map((category) => category.color))
  return CATEGORY_COLORS.find((color) => !used.has(color)) ?? CATEGORY_COLORS[0]
}

function hydrate() {
  nameError.value = ''
  formError.value = ''
  if (props.category) {
    form.name = props.category.name
    form.type = props.category.type
    form.color = props.category.color
    return
  }
  form.name = ''
  form.type = props.initialType
  form.color = suggestColor(props.initialType)
}

watch(
  () => props.open,
  (open) => {
    if (open) hydrate()
  },
)

function setType(type: TxType) {
  if (typeLocked.value || form.type === type) return
  form.type = type
  form.color = suggestColor(type)
  formError.value = ''
}

async function submit() {
  nameError.value = ''
  formError.value = ''

  const name = form.name.trim()
  if (name.length < 2) {
    nameError.value = 'Nama kategori minimal 2 karakter.'
    return
  }
  if (name.length > MAX_NAME) {
    nameError.value = `Nama kategori maksimal ${MAX_NAME} karakter.`
    return
  }

  const draft = { name, type: form.type, color: form.color }
  const result = props.category ? await categories.update(props.category.id, draft) : await categories.create(draft)

  if (!result.ok) {
    if (result.code === 'VALIDATION' && result.message.toLowerCase().includes('nama kategori')) {
      nameError.value = result.message
    } else {
      formError.value = result.message
    }
    return
  }

  ui.notify(
    props.category
      ? { title: 'Kategori diperbarui', message: `${name} · ${form.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran'}` }
      : { title: 'Kategori ditambahkan', message: `${name} siap dipakai saat mencatat transaksi.` },
  )
  emit('update:open', false)
}
</script>

<template>
  <BaseModal :open="open" :title="title" :description="description" @update:open="emit('update:open', $event)">
    <form id="category-form" class="flex flex-col gap-5" novalidate @submit.prevent="submit">
      <div>
        <div class="grid grid-cols-2 gap-2" role="group" aria-label="Tipe kategori">
          <button
            v-for="option in TYPE_OPTIONS"
            :key="option.value"
            type="button"
            :aria-pressed="form.type === option.value"
            :disabled="typeLocked && form.type !== option.value"
            class="flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            :class="
              form.type === option.value
                ? option.value === 'INCOME'
                  ? 'border-income bg-income-soft text-income'
                  : 'border-expense bg-expense-soft text-expense'
                : 'border-line bg-surface text-ink-soft hover:border-line-strong'
            "
            @click="setType(option.value)"
          >
            <component :is="option.icon" :size="16" :stroke-width="2.2" aria-hidden="true" />
            {{ option.label }}
          </button>
        </div>
        <p v-if="typeLocked" class="mt-2 text-xs leading-relaxed text-muted">
          Tipe tidak bisa diubah karena kategori ini sudah dipakai {{ usedCount }} transaksi.
        </p>
      </div>

      <div>
        <div class="flex items-center justify-between">
          <label for="category-name" class="label">Nama kategori</label>
          <span class="mb-1.5 text-xs text-muted">{{ form.name.length }}/{{ MAX_NAME }}</span>
        </div>
        <input
          id="category-name"
          v-model="form.name"
          data-autofocus
          type="text"
          :maxlength="MAX_NAME"
          autocomplete="off"
          placeholder="Misal: Donasi atau Langganan"
          class="input h-11"
          :aria-invalid="nameError ? 'true' : undefined"
          :aria-describedby="nameError ? 'category-name-error' : undefined"
          @input="nameError = ''"
        />
        <p v-if="nameError" id="category-name-error" class="field-error">{{ nameError }}</p>
      </div>

      <div>
        <span id="category-color-label" class="label">Warna penanda</span>
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="category-color-label">
          <button
            v-for="color in CATEGORY_COLORS"
            :key="color"
            type="button"
            role="radio"
            :aria-checked="form.color === color"
            :aria-label="`Warna ${COLOR_NAMES[color] ?? 'penanda'}`"
            class="flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-105"
            :class="form.color === color ? 'ring-2 ring-spruce ring-offset-2 ring-offset-surface' : ''"
            :style="{ backgroundColor: color }"
            @click="form.color = color"
          >
            <Check v-if="form.color === color" :size="15" :stroke-width="3" class="text-white" aria-hidden="true" />
          </button>
        </div>
        <div class="mt-3.5 flex items-center gap-2 text-[13px]">
          <span class="text-muted">Pratinjau:</span>
          <span class="inline-flex items-center gap-2 rounded-full border border-spruce bg-spruce-tint px-3 py-1.5 font-medium text-spruce">
            <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: form.color }" aria-hidden="true" />
            {{ previewName }}
          </span>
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
        <button type="button" class="btn btn-md btn-secondary" @click="emit('update:open', false)">Batal</button>
        <button type="submit" form="category-form" class="btn btn-md btn-primary px-5">
          {{ isEdit ? 'Simpan perubahan' : 'Simpan kategori' }}
        </button>
      </div>
    </template>
  </BaseModal>
</template>
