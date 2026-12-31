<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { LogOut } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

function onDocumentClick(event: MouseEvent) {
  if (open.value && root.value && !root.value.contains(event.target as Node)) open.value = false
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

async function logout() {
  open.value = false
  await auth.logout()
  ui.notify({ title: 'Kamu sudah keluar', tone: 'info' })
  await router.replace({name: 'login'})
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
  <div ref="root" class="relative lg:hidden">
    <button
      type="button"
      class="flex h-9 w-9 items-center justify-center rounded-full bg-spruce text-[13px] font-bold text-cream transition-colors hover:bg-spruce-deep"
      :aria-expanded="open"
      aria-haspopup="menu"
      aria-label="Menu akun"
      @click="open = !open"
    >
      {{ auth.initials }}
    </button>

    <Transition name="pop">
      <div
        v-if="open"
        role="menu"
        aria-label="Menu akun"
        class="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-16px_rgba(23,33,29,0.35)]"
      >
        <div class="border-b border-line px-2.5 pt-1.5 pb-3">
          <p class="truncate text-sm font-semibold text-ink">{{ auth.user?.name }}</p>
          <p class="truncate text-xs text-muted">{{ auth.user?.email }}</p>
        </div>
        <button
          type="button"
          role="menuitem"
          class="mt-1.5 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
          @click="logout"
        >
          <LogOut :size="16" />
          Keluar
        </button>
      </div>
    </Transition>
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
