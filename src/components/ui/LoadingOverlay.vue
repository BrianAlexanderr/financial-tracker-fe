<script setup lang="ts">
import { LoaderCircle } from 'lucide-vue-next'
import { useLoadingStore } from '@/stores/loading'

const loading = useLoadingStore()
</script>

<template>
  <Teleport to="body">
    <Transition name="loading">
      <div
        v-if="loading.isLoading"
        class="fixed inset-0 z-[80] flex items-center justify-center p-4"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div class="absolute inset-0 bg-ink/35 backdrop-blur-[2px]" aria-hidden="true" />
        <div
          class="relative flex items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-4 shadow-[0_18px_40px_-16px_rgba(23,33,29,0.35)]"
        >
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-spruce-tint text-spruce">
            <LoaderCircle :size="21" class="animate-spin" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-ink">{{ loading.message }}</p>
            <p class="mt-0.5 text-xs text-muted">Sebentar, data sedang disiapkan.</p>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.loading-enter-active,
.loading-leave-active {
  transition: opacity 0.2s ease;
}
.loading-enter-active > :last-child,
.loading-leave-active > :last-child {
  transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.loading-enter-from,
.loading-leave-to {
  opacity: 0;
}
.loading-enter-from > :last-child,
.loading-leave-to > :last-child {
  transform: translateY(8px) scale(0.97);
}
</style>
