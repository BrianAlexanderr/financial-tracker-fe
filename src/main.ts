import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { onForbidden } from '@/lib/api'
import { useUiStore } from '@/stores/ui'
import './style.css'
import {useAuthStore} from "@/stores/auth.ts";

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

const auth = useAuthStore()
const ui = useUiStore()

let lastCheck = 0
const MIN_CHECK_GAP_MS = 5_000

onForbidden((error) => {
    ui.notify({
        title: 'Akses ditolak',
        message: error.message || 'Anda tidak memiliki izin untuk tindakan ini.',
        tone: 'danger',
    })

    if (router.currentRoute.value.path !== '/') {
        void router.replace('/')
    }
})

function checkSessionOnReturn() {
    if (document.visibilityState !== 'visible') return

    const current = router.currentRoute.value
    if (current.name === 'login' || current.meta.public || !auth.isAuthenticated) {
        return
    }

    const now = Date.now()
    if (now - lastCheck < MIN_CHECK_GAP_MS) return
    lastCheck = now

    void auth.verifySession()
}

document.addEventListener('visibilitychange', checkSessionOnReturn)
window.addEventListener('focus', checkSessionOnReturn)

app.mount('#app')
