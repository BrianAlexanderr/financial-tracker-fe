<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js'
import type { DailyPoint } from '@/types'
import { formatCompactRupiah, formatRupiah } from '@/lib/format'
import { getChartColors } from '@/lib/chartTheme'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

const props = defineProps<{
  daily: DailyPoint[]
  /** Label bulan untuk tooltip, mis. "Desember 2026" */
  monthLabel: string
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
let chart: Chart | null = null

function render() {
  if (!canvas.value) return
  chart?.destroy()
  const colors = getChartColors()

  const config: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: {
      labels: props.daily.map((point) => String(point.day)),
      datasets: [
        {
          label: 'Pemasukan',
          data: props.daily.map((point) => point.income),
          backgroundColor: colors.income,
          borderRadius: 3,
          maxBarThickness: 12,
          categoryPercentage: 0.74,
          barPercentage: 0.86,
        },
        {
          label: 'Pengeluaran',
          data: props.daily.map((point) => (point.expense ? -point.expense : 0)),
          backgroundColor: colors.expense,
          borderRadius: 3,
          maxBarThickness: 12,
          categoryPercentage: 0.74,
          barPercentage: 0.86,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 550 },
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: colors.muted,
            font: { size: 11, family: colors.fontFamily },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 8,
          },
        },
        y: {
          grid: {
            color: (context) => (context.tick?.value === 0 ? colors.lineStrong : colors.line),
          },
          border: { display: false },
          ticks: {
            color: colors.muted,
            font: { size: 11, family: colors.fontFamily },
            maxTicksLimit: 5,
            padding: 6,
            callback: (value) => formatCompactRupiah(Number(value)),
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.ink,
          titleFont: { size: 12, weight: 600, family: colors.fontFamily },
          bodyFont: { size: 12, family: colors.fontFamily },
          padding: 10,
          cornerRadius: 8,
          boxPadding: 4,
          filter: (item) => Math.abs(Number(item.raw)) > 0,
          callbacks: {
            title: (items) => `${items[0]?.label ?? ''} ${props.monthLabel}`,
            label: (context) => ` ${context.dataset.label}: ${formatRupiah(Math.abs(Number(context.raw)))}`,
          },
        },
      },
    },
  }

  chart = new Chart(canvas.value, config)
}

onMounted(render)
watch(() => [props.daily, props.monthLabel], render, { deep: true })
onBeforeUnmount(() => chart?.destroy())
</script>

<template>
  <div class="relative h-full w-full">
    <canvas ref="canvas" role="img" :aria-label="`Grafik arus kas harian ${monthLabel}. Batang hijau ke atas adalah pemasukan, batang oranye ke bawah adalah pengeluaran.`" />
  </div>
</template>
