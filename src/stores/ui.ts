import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import { addMonths, monthKeyOf } from '@/lib/format'

export type ToastTone = 'success' | 'danger' | 'info'

export interface Toast {
  id: number
  title: string
  message?: string
  tone: ToastTone
}

export const useUiStore = defineStore('ui', () => {
  const activeMonth = ref(monthKeyOf())
  const toasts = ref<Toast[]>([])
  const transactionForm = reactive<{ open: boolean; transactionId: string | null }>({
    open: false,
    transactionId: null,
  })

  let toastSequence = 0
  const toastTimers = new Map<number, ReturnType<typeof setTimeout>>()

  function dismissToast(id: number) {
    const timer = toastTimers.get(id)
    if (timer) clearTimeout(timer)
    toastTimers.delete(id)
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function notify(payload: { title: string; message?: string; tone?: ToastTone }) {
    const id = ++toastSequence
    toasts.value.push({ id, title: payload.title, message: payload.message, tone: payload.tone ?? 'success' })
    if (toasts.value.length > 3) dismissToast(toasts.value[0]!.id)
    toastTimers.set(
      id,
      setTimeout(() => dismissToast(id), 4200),
    )
  }

  function setActiveMonth(month: string) {
    activeMonth.value = month
  }

  function shiftActiveMonth(delta: number) {
    activeMonth.value = addMonths(activeMonth.value, delta)
  }

  function openTransactionForm(transactionId: string | null = null) {
    transactionForm.transactionId = transactionId
    transactionForm.open = true
  }

  function closeTransactionForm() {
    transactionForm.open = false
  }

  return {
    activeMonth,
    toasts,
    transactionForm,
    notify,
    dismissToast,
    setActiveMonth,
    shiftActiveMonth,
    openTransactionForm,
    closeTransactionForm,
  }
})
