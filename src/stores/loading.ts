import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const useLoadingStore = defineStore('loading', () => {
  const pending = ref(0)
  const message = ref('Memuat data…')

  const isLoading = computed(() => pending.value > 0)

  function start(label?: string) {
    pending.value += 1
    if (label) message.value = label
  }

  function stop() {
    pending.value = Math.max(0, pending.value - 1)
  }

  async function track<T>(task: Promise<T> | (() => Promise<T>), label?: string): Promise<T> {
    start(label)
    try {
      return await (typeof task === 'function' ? task() : task)
    } finally {
      stop()
    }
  }

  function reset() {
    pending.value = 0
  }

  return {
    pending,
    message,
    isLoading,
    start,
    stop,
    track,
    reset,
  }
})
