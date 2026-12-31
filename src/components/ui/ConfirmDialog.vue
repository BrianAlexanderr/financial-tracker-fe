<script setup lang="ts">
import BaseModal from '@/components/ui/BaseModal.vue'

withDefaults(
  defineProps<{
    open: boolean
    title: string
    description: string
    confirmLabel?: string
    cancelLabel?: string
    tone?: 'danger' | 'primary'
  }>(),
  { confirmLabel: 'Hapus', cancelLabel: 'Batal', tone: 'danger' },
)

const emit = defineEmits<{ 'update:open': [value: boolean]; confirm: [] }>()
</script>

<template>
  <BaseModal :open="open" :title="title" :description="description" size="sm" @update:open="emit('update:open', $event)">
    <template #footer>
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" class="btn btn-md btn-secondary" data-autofocus @click="emit('update:open', false)">
          {{ cancelLabel }}
        </button>
        <button
          type="button"
          class="btn btn-md"
          :class="tone === 'danger' ? 'btn-danger' : 'btn-primary'"
          @click="emit('confirm')"
        >
          {{ confirmLabel }}
        </button>
      </div>
    </template>
  </BaseModal>
</template>
