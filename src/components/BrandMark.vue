<script setup lang="ts">
withDefaults(
  defineProps<{
    tone?: 'dark' | 'light'
    size?: number
  }>(),
  { tone: 'dark', size: 36 },
)
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 32 32"
    aria-hidden="true"
    class="shrink-0"
  >
    <rect width="32" height="32" rx="9" :fill="tone === 'dark' ? '#164a3f' : '#f4f1e6'" />
    <rect x="8" y="9" width="16" height="3.2" rx="1.6" :fill="tone === 'dark' ? '#f4f1e6' : '#164a3f'" />
    <rect
      x="8"
      y="14.4"
      width="10"
      height="3.2"
      rx="1.6"
      :fill="tone === 'dark' ? '#f4f1e6' : '#164a3f'"
      :opacity="tone === 'dark' ? 0.68 : 0.6"
    />
    <rect x="8" y="19.8" width="13" height="3.2" rx="1.6" fill="#e0876c" />
  </svg>
</template>
