<script lang="ts" setup>
import type {CatalogProduct} from '#shared/utils/catalog'

const {product} = defineProps<{product: CatalogProduct}>()

/** Figures come as portrait photos that can fill the frame; boxes, plushies and keychains would lose their edges. */
const fillsFrame = computed(() => product.type === 'Figures')
</script>

<template>
  <img
    v-if="product.thumbnail"
    :src="product.thumbnail"
    alt=""
    loading="lazy"
    class="aspect-square bg-white"
    :class="fillsFrame ? 'object-cover object-[50%_12%]' : 'object-contain'"
  />
  <span v-else class="grid aspect-square place-items-center bg-white text-muted">
    <UIcon name="i-lucide-image-off" class="size-2/5" />
  </span>
</template>
