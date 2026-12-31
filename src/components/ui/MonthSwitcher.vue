<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CalendarDays, Check, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
import { addMonths, monthKeyOf, monthLabel } from '@/lib/format'

const ui = useUiStore()

const menuOpen = ref(false)
const root = ref<HTMLElement | null>(null)

const options = computed(() => {
  const current = monthKeyOf()
  const list: string[] = []
  for (let i = 0; i < 12; i += 1) list.push(addMonths(current, -i))
  if (!list.includes(ui.activeMonth)) list.push(ui.activeMonth)
  return list.sort((a, b) => b.localeCompare(a))
})

function selectMonth(month: string) {
  ui.setActiveMonth(month)
  menuOpen.value = false
}

function onDocumentClick(event: MouseEvent) {
  if (menuOpen.value && root.value && !root.value.contains(event.target as Node)) menuOpen.value = false
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') menuOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <div ref="root" class="flex items-center gap-1.5">
    <button
      type="button"
      class="icon-btn border border-line bg-surface hover:border-line-strong"
      aria-label="Bulan sebelumnya"
      @click="ui.shiftActiveMonth(-1)"
    >
      <ChevronLeft :size="17" />
    </button>

    <div class="relative">
      <button
        type="button"
        class="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong sm:px-3"
        :aria-expanded="menuOpen"
        aria-haspopup="listbox"
        :aria-label="`Bulan aktif: ${monthLabel(ui.activeMonth)}. Pilih bulan`"
        @click="menuOpen = !menuOpen"
      >
        <CalendarDays :size="15" class="text-muted" />
        <span class="hidden min-w-[7.25rem] sm:inline">{{ monthLabel(ui.activeMonth) }}</span>
        <span class="min-w-[4.25rem] sm:hidden">{{ monthLabel(ui.activeMonth, { short: true }) }}</span>
      </button>

      <Transition name="pop">
        <div
          v-if="menuOpen"
          role="listbox"
          aria-label="Pilih bulan"
          class="absolute right-0 z-30 mt-2 max-h-72 w-52 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-16px_rgba(23,33,29,0.35)]"
        >
          <button
            v-for="month in options"
            :key="month"
            type="button"
            role="option"
            :aria-selected="month === ui.activeMonth"
            class="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors"
            :class="
              month === ui.activeMonth
                ? 'bg-spruce-tint font-semibold text-spruce'
                : 'text-ink-soft hover:bg-paper hover:text-ink'
            "
            @click="selectMonth(month)"
          >
            {{ monthLabel(month) }}
            <Check v-if="month === ui.activeMonth" :size="14" />
          </button>
        </div>
      </Transition>
    </div>

    <button
      type="button"
      class="icon-btn border border-line bg-surface hover:border-line-strong"
      aria-label="Bulan berikutnya"
      @click="ui.shiftActiveMonth(1)"
    >
      <ChevronRight :size="17" />
    </button>
  </div>
</template>

<style scoped>
.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
