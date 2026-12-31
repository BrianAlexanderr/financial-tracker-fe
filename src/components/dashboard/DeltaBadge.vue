<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-vue-next'
import { formatPercent } from '@/lib/format'

const props = withDefaults(
  defineProps<{
    value: number | null
    higherIsBetter?: boolean
    onDark?: boolean
    suffix?: string
  }>(),
  { higherIsBetter: true, onDark: false, suffix: 'dari bulan lalu' },
)

const direction = computed<'up' | 'down' | 'flat'>(() => {
  if (props.value === null || Math.abs(props.value) < 0.05) return 'flat'
  return props.value > 0 ? 'up' : 'down'
})

const tone = computed<'good' | 'bad' | 'neutral'>(() => {
  if (direction.value === 'flat') return 'neutral'
  const isGood = props.higherIsBetter ? direction.value === 'up' : direction.value === 'down'
  return isGood ? 'good' : 'bad'
})

const icon = computed(() => (direction.value === 'up' ? ArrowUpRight : direction.value === 'down' ? ArrowDownRight : Minus))

const text = computed(() => {
  if (props.value === null) return 'Belum ada pembanding'
  if (direction.value === 'flat') return 'Sama dengan bulan lalu'
  const digits = Math.abs(props.value) < 10 ? 1 : 0
  return `${formatPercent(Math.abs(props.value), { digits })} ${props.suffix}`
})

const classes = computed(() => {
  if (props.onDark) {
    if (tone.value === 'good') return 'text-[#a7dcc8]'
    if (tone.value === 'bad') return 'text-[#f3b6a1]'
    return 'text-cream/55'
  }
  if (tone.value === 'good') return 'text-income'
  if (tone.value === 'bad') return 'text-expense'
  return 'text-muted'
})
</script>

<template>
  <span class="inline-flex items-center gap-0.5 text-xs font-semibold whitespace-nowrap" :class="classes">
    <component :is="icon" :size="14" :stroke-width="2.2" aria-hidden="true" />
    {{ text }}
  </span>
</template>
