<script lang="ts" setup>
import type {CatalogProduct} from '#shared/utils/catalog'

defineProps<{product: CatalogProduct}>()
</script>

<template>
  <img
    v-if="product.thumbnail"
    :src="product.thumbnail"
    alt=""
    loading="lazy"
    class="aspect-square bg-white"
    :class="photoFit(product.type)"
  />
  <span v-else class="grid aspect-square place-items-center bg-white text-muted">
    <UIcon name="i-lucide-image-off" class="size-2/5" />
  </span>
</template>
