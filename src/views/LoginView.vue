<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ChartNoAxesColumnIncreasing,
  Eye,
  EyeOff,
  FileDown,
  LoaderCircle,
  TriangleAlert,
  Zap,
} from 'lucide-vue-next'
import BrandMark from '@/components/BrandMark.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const router = useRouter()

type Mode = 'login' | 'register'

const mode = ref<Mode>('login')
const showPassword = ref(false)
const error = ref('')

const form = reactive({
  name: '',
  email: '',
  password: '',
})

const HIGHLIGHTS = [
  { icon: Zap, text: 'Catat transaksi cepat, cukup satu tangan' },
  { icon: ChartNoAxesColumnIncreasing, text: 'Ringkasan bulanan dan grafik per kategori' },
  { icon: FileDown, text: 'Ekspor laporan CSV sesuai filter aktif' },
]

function setMode(next: Mode) {
  if (mode.value === next) return
  mode.value = next
  error.value = ''
  if (next === 'register') {
    form.name = ''
    form.email = ''
    form.password = ''
  } else {
    fillDemo()
  }
  showPassword.value = false
}

function fillDemo() {
  form.email = ''
  form.password = ''
  error.value = ''
}

function onFormKeydown(event: KeyboardEvent) {
  // Enter saat komposisi IME (mis. papan ketik CJK) dipakai untuk mengonfirmasi teks, bukan mengirim formulir.
  if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) {
    event.preventDefault()
  }
}

async function submit() {
  if (auth.isSubmitting) return
  error.value = ''
  const currentMode = mode.value
  const result =
    currentMode === 'login'
      ? await auth.login(form.email, form.password)
      : await auth.register(form.name, form.email, form.password)

  console.log(result);
  if (!result.ok) {
    error.value = result.message ?? 'Terjadi kesalahan. Coba lagi.'
    return
  }

  ui.notify(
    currentMode === 'login'
      ? { title: `Selamat datang, ${auth.firstName}`, message: 'Ringkasan bulan ini sudah siap dilihat.' }
      : { title: 'Akun berhasil dibuat', message: 'Kategori dasar sudah disiapkan untukmu.' },
  )

  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
  const target = redirect.startsWith('/') && redirect !== '/login' ? redirect : '/'
  await router.replace(target)
}
</script>

<template>
  <div class="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
    <aside class="relative hidden overflow-hidden bg-spruce-deep p-10 text-cream lg:flex lg:flex-col xl:p-14">
      <div
        class="pointer-events-none absolute inset-0 opacity-[0.07]"
        style="background-image: repeating-linear-gradient(to bottom, transparent 0 47px, #f4f1e6 47px 48px)"
        aria-hidden="true"
      />

      <div class="relative flex items-center gap-2.5">
        <BrandMark tone="light" :size="36" />
        <span class="text-xl font-extrabold tracking-tight">Rinci</span>
      </div>

      <div class="relative mt-auto max-w-md">
        <p class="eyebrow text-cream/50">Pencatat keuangan pribadi</p>
        <h1 class="mt-4 text-[2.75rem] leading-[1.08] font-extrabold tracking-tight text-balance">
          Uangmu, jelas rinciannya.
        </h1>
        <p class="mt-4 max-w-sm text-[15px] leading-relaxed text-pretty text-cream/70">
          Catat pemasukan dan pengeluaran dalam hitungan detik, lalu lihat ke mana uangmu pergi setiap bulan.
        </p>

        <ul class="mt-9 flex flex-col gap-4 text-sm text-cream/85">
          <li v-for="item in HIGHLIGHTS" :key="item.text" class="flex items-center gap-3">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream/10 text-cream">
              <component :is="item.icon" :size="17" />
            </span>
            {{ item.text }}
          </li>
        </ul>
      </div>

      <p class="relative mt-10 text-xs leading-relaxed text-cream/40">
        Versi demo front-end · data dummy tersimpan di memori dan direset saat halaman dimuat ulang.
      </p>
    </aside>

    <main class="flex min-h-dvh flex-col px-5 py-6 sm:px-8 lg:px-12">
      <div class="flex items-center gap-2.5 lg:hidden">
        <BrandMark tone="dark" :size="32" />
        <span class="text-lg font-extrabold tracking-tight text-ink">Rinci</span>
      </div>

      <div class="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
        <h2 class="text-2xl font-extrabold tracking-tight text-balance text-ink">
          {{ mode === 'login' ? 'Masuk ke akunmu' : 'Buat akun baru' }}
        </h2>
        <p class="mt-1.5 text-sm leading-relaxed text-muted">
          {{
            mode === 'login'
              ? 'Lanjutkan mencatat — semua datamu ada di sini.'
              : 'Kategori dasar akan otomatis disiapkan untukmu.'
          }}
        </p>

        <div class="mt-7 grid grid-cols-2 gap-1 rounded-xl bg-line/70 p-1" role="tablist" aria-label="Pilih mode akun">
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'login'"
            class="h-9 rounded-lg text-sm font-semibold transition-colors"
            :class="mode === 'login' ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'"
            @click="setMode('login')"
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'register'"
            class="h-9 rounded-lg text-sm font-semibold transition-colors"
            :class="mode === 'register' ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink'"
            @click="setMode('register')"
          >
            Daftar
          </button>
        </div>

        <form class="mt-6 flex flex-col gap-4" novalidate @submit.prevent="submit" @keydown="onFormKeydown">
          <div v-if="mode === 'register'">
            <label for="auth-name" class="label">Nama lengkap</label>
            <input
              id="auth-name"
              v-model="form.name"
              type="text"
              autocomplete="name"
              placeholder="Misal: Raka Pradipta"
              class="input h-11"
              required
            />
          </div>

          <div>
            <label for="auth-email" class="label">Email</label>
            <input
              id="auth-email"
              v-model="form.email"
              type="email"
              autocomplete="email"
              inputmode="email"
              placeholder="nama@email.com"
              class="input h-11"
              required
            />
          </div>

          <div>
            <div class="flex items-center justify-between">
              <label for="auth-password" class="label">Kata sandi</label>
              <span v-if="mode === 'register'" class="mb-1.5 text-xs text-muted">Minimal 8 karakter</span>
            </div>
            <div class="relative">
              <input
                id="auth-password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                placeholder="••••••••"
                class="input h-11 pr-11"
                required
              />
              <button
                type="button"
                class="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper hover:text-ink"
                :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <component :is="showPassword ? EyeOff : Eye" :size="17" />
              </button>
            </div>
          </div>

          <p
            v-if="error"
            role="alert"
            class="flex items-start gap-2 rounded-xl bg-expense-soft px-3.5 py-3 text-sm leading-relaxed text-expense"
          >
            <TriangleAlert :size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
            {{ error }}
          </p>

          <button type="submit" class="btn btn-lg btn-primary mt-1 w-full" :disabled="auth.isSubmitting">
            <LoaderCircle v-if="auth.isSubmitting" :size="18" class="animate-spin" aria-hidden="true" />
            {{
              auth.isSubmitting
                ? 'Memproses…'
                : mode === 'login'
                  ? 'Masuk'
                  : 'Daftar dan mulai'
            }}
          </button>
        </form>
      </div>
    </main>
  </div>
</template>
