<script lang="ts" setup>
const {
  min = 1,
  max = Infinity,
  disabled = false
} = defineProps<{
  min?: number
  max?: number
  disabled?: boolean
}>()
const quantity = defineModel<number>({required: true})
const {t} = useI18n()
</script>

<template>
  <div role="group" :aria-label="t('quantity.label')" class="flex w-fit items-center rounded-full">
    <button
      type="button"
      :aria-label="t('quantity.decrease')"
      :disabled="disabled || quantity <= min"
      class="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
      @click="quantity--"
    >
      <UIcon name="i-lucide-minus" class="size-5 [&_*]:stroke-[3.5]" />
    </button>
    <output class="min-w-8 text-center text-[19px] font-black">{{ quantity }}</output>
    <button
      type="button"
      :aria-label="t('quantity.increase')"
      :disabled="disabled || quantity >= max"
      class="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
      @click="quantity++"
    >
      <UIcon name="i-lucide-plus" class="size-5 [&_*]:stroke-[3.5]" />
    </button>
  </div>
</template>
