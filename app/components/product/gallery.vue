<script lang="ts" setup>
const {images} = defineProps<{images: string[]; title: string}>()
const {t} = useI18n()
const current = ref(0)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-3.5">
    <div class="overflow-hidden rounded-[40px] border-8 border-white bg-white shadow-[0_6px_0_rgb(18_35_61/0.18)]">
      <img
        v-if="images.length"
        :src="images[current]"
        :alt="title"
        fetchpriority="high"
        class="aspect-[1/0.92] w-full rounded-[32px] object-contain"
      />
      <div v-else class="grid aspect-[1/0.92] w-full place-items-center text-muted">
        <span class="flex flex-col items-center gap-2">
          <UIcon name="i-lucide-image-off" class="size-14" />
          {{ t('product.noPhoto') }}
        </span>
      </div>
    </div>

    <div
      v-if="images.length > 1"
      role="group"
      :aria-label="t('product.photos')"
      class="flex gap-2.5 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 md:flex-wrap md:gap-3"
    >
      <button
        v-for="(image, index) in images"
        :key="image"
        type="button"
        :aria-label="t('product.showPhoto', {number: index + 1})"
        :aria-pressed="index === current"
        class="size-18 flex-none cursor-pointer overflow-hidden rounded-[22px] border-4 border-mist bg-white aria-pressed:border-ink md:size-24"
        @click="current = index"
      >
        <img :src="image" alt="" loading="lazy" class="size-full object-contain" />
      </button>
    </div>
  </div>
</template>
