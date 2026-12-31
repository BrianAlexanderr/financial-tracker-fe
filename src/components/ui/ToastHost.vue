<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, X } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()

const toneIcon = { success: CircleCheck, danger: CircleAlert, info: Info } as const
const toneColor = { success: 'text-income', danger: 'text-expense', info: 'text-spruce' } as const
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6"
    aria-live="polite"
  >
    <TransitionGroup name="toast">
      <div
        v-for="toast in ui.toasts"
        :key="toast.id"
        role="status"
        class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-[0_12px_32px_-12px_rgba(23,33,29,0.35)]"
      >
        <component :is="toneIcon[toast.tone]" :size="19" class="mt-0.5 shrink-0" :class="toneColor[toast.tone]" />
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-ink">{{ toast.title }}</p>
          <p v-if="toast.message" class="mt-0.5 text-[13px] leading-relaxed text-muted">{{ toast.message }}</p>
        </div>
        <button
          type="button"
          class="icon-btn -mr-1.5 -mt-1 h-8 w-8"
          aria-label="Tutup notifikasi"
          @click="ui.dismissToast(toast.id)"
        >
          <X :size="15" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.97);
}
</style>
