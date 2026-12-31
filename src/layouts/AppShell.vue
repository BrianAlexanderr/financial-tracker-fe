<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftRight, LayoutDashboard, LogOut, Plus, Tags } from 'lucide-vue-next'
import BrandMark from '@/components/BrandMark.vue'
import MonthSwitcher from '@/components/ui/MonthSwitcher.vue'
import UserMenu from '@/components/layout/UserMenu.vue'
import TransactionFormModal from '@/components/transactions/TransactionFormModal.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const ui = useUiStore()

const showRecordButton = computed(() => route.name !== 'categories')

const NAV = [
  { name: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { name: 'transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { name: 'categories', label: 'Kategori', icon: Tags },
] as const

const SUBTITLES: Record<string, string> = {
  dashboard: 'Pantau arus kas dan kebiasaan belanjamu.',
  transactions: 'Cari, filter, dan ekspor riwayat transaksi.',
  categories: 'Kelola kategori pemasukan dan pengeluaran.',
}

const title = computed(() => (typeof route.meta.title === 'string' ? route.meta.title : 'Rinci'))
const subtitle = computed(() => SUBTITLES[String(route.name)] ?? '')
const showMonth = computed(() => route.meta.showMonth === true)

async function logout() {
  await auth.logout()
  ui.notify({ title: 'Kamu sudah keluar', tone: 'info' })
  await router.push({ name: 'login' })
}
</script>

<template>
  <div class="min-h-dvh bg-paper">
    <aside
      class="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col overflow-hidden bg-spruce-deep text-cream lg:flex"
      aria-label="Bilah samping"
    >
      <div
        class="pointer-events-none absolute inset-0 opacity-[0.07]"
        style="background-image: repeating-linear-gradient(to bottom, transparent 0 47px, #f4f1e6 47px 48px)"
        aria-hidden="true"
      />

      <div class="relative flex h-16 items-center gap-2.5 px-6">
        <BrandMark tone="light" :size="34" />
        <span class="text-[19px] font-extrabold tracking-tight">Rinci</span>
        <span class="eyebrow ml-auto rounded-full border border-cream/20 px-2 py-0.5 text-[10px] text-cream/70">Demo</span>
      </div>

      <nav class="relative flex-1 px-3.5 pt-6" aria-label="Navigasi utama">
        <p class="eyebrow px-3 text-cream/45">Menu</p>
        <ul class="mt-2.5 flex flex-col gap-1">
          <li v-for="item in NAV" :key="item.name">
            <RouterLink :to="{ name: item.name }" custom v-slot="{ href, navigate, isExactActive }">
              <a
                :href="href"
                :aria-current="isExactActive ? 'page' : undefined"
                class="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
                :class="
                  isExactActive
                    ? 'bg-cream/10 text-cream'
                    : 'text-cream/60 hover:bg-cream/[0.06] hover:text-cream'
                "
                @click="navigate"
              >
                <component :is="item.icon" :size="18" :stroke-width="isExactActive ? 2.2 : 1.9" />
                {{ item.label }}
                <span v-if="isExactActive" class="ml-auto h-1.5 w-1.5 rounded-full bg-[#e0876c]" aria-hidden="true" />
              </a>
            </RouterLink>
          </li>
        </ul>
      </nav>

      <div class="relative mt-auto border-t border-cream/10 p-4">
        <div class="flex items-center gap-3 px-1 py-1">
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream/10 text-[13px] font-bold text-cream"
            aria-hidden="true"
          >
            {{ auth.initials }}
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-cream">{{ auth.user?.name }}</p>
            <p class="truncate text-xs text-cream/55">{{ auth.user?.email }}</p>
          </div>
          <button
            type="button"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-cream/60 transition-colors hover:bg-cream/10 hover:text-cream"
            aria-label="Keluar dari akun"
            title="Keluar"
            @click="logout"
          >
            <LogOut :size="17" />
          </button>
        </div>
        <p class="mt-2 px-1 text-[11px] leading-relaxed text-cream/40">
          Mode demo · data dummy tersimpan di memori.
        </p>
      </div>
    </aside>

    <div class="lg:pl-[252px]">
      <header class="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur-md">
        <div class="mx-auto flex h-16 max-w-[1200px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <BrandMark class="lg:hidden" tone="dark" :size="30" />
          <div class="min-w-0 flex-1">
            <h1 class="truncate text-[17px] font-bold tracking-tight text-ink lg:text-xl">{{ title }}</h1>
            <p class="hidden truncate text-[13px] text-muted lg:block">{{ subtitle }}</p>
          </div>

          <div class="hidden items-center gap-2.5 lg:flex">
            <MonthSwitcher v-if="showMonth" />
            <button v-if="showRecordButton" type="button" class="btn btn-md btn-primary" @click="ui.openTransactionForm()">
              <Plus :size="17" :stroke-width="2.4" />
              Catat transaksi
            </button>
          </div>

          <UserMenu />
        </div>
      </header>

      <main class="mx-auto w-full max-w-[1200px] px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-7 lg:pb-12">
        <router-view v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="route.name" />
          </Transition>
        </router-view>
      </main>
    </div>

    <button
        v-if="showRecordButton"
      type="button"
      class="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-spruce text-cream shadow-[0_14px_30px_-10px_rgba(14,51,43,0.7)] transition-transform active:scale-95 lg:hidden"
      aria-label="Catat transaksi baru"
      @click="ui.openTransactionForm()"
    >
      <Plus :size="24" :stroke-width="2.4" />
    </button>

    <nav
      class="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      aria-label="Navigasi utama"
    >
      <ul class="mx-auto grid h-16 max-w-lg grid-cols-3">
        <li v-for="item in NAV" :key="item.name">
          <RouterLink :to="{ name: item.name }" custom v-slot="{ href, navigate, isExactActive }">
            <a
              :href="href"
              :aria-current="isExactActive ? 'page' : undefined"
              class="flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors"
              :class="isExactActive ? 'text-spruce' : 'text-muted hover:text-ink'"
              @click="navigate"
            >
              <span
                class="flex h-7 w-12 items-center justify-center rounded-full transition-colors"
                :class="isExactActive ? 'bg-spruce-tint' : ''"
              >
                <component :is="item.icon" :size="19" :stroke-width="isExactActive ? 2.2 : 1.9" />
              </span>
              {{ item.label }}
            </a>
          </RouterLink>
        </li>
      </ul>
    </nav>

    <TransactionFormModal />
  </div>
</template>

<style scoped>
.page-enter-active,
.page-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.page-leave-to {
  opacity: 0;
}
</style>
