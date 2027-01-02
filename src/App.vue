<script setup lang="ts">
import LoadingOverlay from '@/components/ui/LoadingOverlay.vue'
import ToastHost from '@/components/ui/ToastHost.vue'
</script>

<template>
  <router-view />
  <LoadingOverlay />
  <ToastHost />
</template>
