<script lang="ts" setup>
import type {CatalogListState} from '~/composables/useCatalogList'

defineProps<{list: CatalogListState}>()
const {t} = useI18n()
</script>

<template>
  <div class="flex flex-col gap-6">
    <p role="status" class="text-muted">
      {{ list.failed.value ? '' : t('catalog.count', list.count.value) }}
    </p>

    <div v-if="list.failed.value" role="alert" class="flex flex-col items-center gap-3.5 py-10 text-center text-lg">
      <p>{{ t('catalog.loadError') }}</p>
      <UButton :label="t('catalog.retry')" @click="list.refresh()" />
    </div>

    <slot v-else-if="!list.products.value.length && !list.pending.value" name="empty" />

    <template v-else>
      <div
        class="product-grid transition-opacity"
        :class="{'opacity-50': list.pending.value}"
        :aria-busy="list.pending.value"
      >
        <CatalogCard v-for="product in list.products.value" :key="product.id" :product="product" />
      </div>

      <p v-if="list.loadMoreFailed.value" role="alert" class="text-center text-error">{{ t('catalog.loadError') }}</p>
      <UButton
        v-if="list.hasMore.value"
        color="neutral"
        variant="outline"
        class="mt-3 self-center"
        :label="t('catalog.loadMore')"
        :loading="list.loadingMore.value"
        @click="list.loadMore()"
      />
    </template>
  </div>
</template>
