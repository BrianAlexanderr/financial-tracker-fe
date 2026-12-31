<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArcElement, Chart, DoughnutController, Tooltip, type ChartConfiguration } from 'chart.js'
import { formatPercent, formatRupiah } from '@/lib/format'
import { getChartColors } from '@/lib/chartTheme'
import type { DonutSlice } from '@/types'

Chart.register(DoughnutController, ArcElement, Tooltip)

const props = defineProps<{
  slices: DonutSlice[]
  total: number
  centerLabel: string
  chartLabel: string
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
let chart: Chart | null = null

function render() {
  if (!canvas.value) return
  chart?.destroy()
  const colors = getChartColors()

  const config: ChartConfiguration<'doughnut'> = {
    type: 'doughnut',
    data: {
      labels: props.slices.map((slice) => slice.label),
      datasets: [
        {
          data: props.slices.map((slice) => slice.value),
          backgroundColor: props.slices.map((slice) => slice.color),
          borderColor: colors.surface,
          borderWidth: 2,
          hoverOffset: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '74%',
      animation: { duration: 550 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.ink,
          titleFont: { size: 12, weight: 600, family: colors.fontFamily },
          bodyFont: { size: 12, family: colors.fontFamily },
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (context) => {
              const value = Number(context.raw)
              const share = props.total > 0 ? (value / props.total) * 100 : 0
              return ` ${formatRupiah(value)} · ${formatPercent(share, { digits: 1 })}`
            },
          },
        },
      },
    },
  }

  chart = new Chart(canvas.value, config)
}

onMounted(render)
watch(() => [props.slices, props.total], render, { deep: true })
onBeforeUnmount(() => chart?.destroy())
</script>

<template>
  <div class="relative mx-auto h-44 w-44">
    <canvas ref="canvas" role="img" :aria-label="chartLabel" />
    <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
      <span class="text-[11px] font-medium text-muted">{{ centerLabel }}</span>
      <span class="tabular mt-0.5 text-[15px] font-bold tracking-tight text-ink">{{ formatRupiah(total) }}</span>
    </div>
  </div>
</template>
