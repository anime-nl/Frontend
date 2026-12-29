<script lang="ts" setup>
import type {ProductSafety} from '#shared/utils/productSafety'

const {safety} = defineProps<{safety: ProductSafety}>()
const {t} = useI18n()

const warnings = computed(() =>
  safety.warnings.map(({key, params, text}) => (key ? t(`product.safety.${key}`, params) : text)).join(' ')
)
</script>

<template>
  <section class="flex flex-col gap-3">
    <h2 class="text-heading">{{ t('product.safety.heading') }}</h2>
    <p v-if="warnings" class="max-w-[36em] text-[17px]">{{ warnings }}</p>
    <ul class="text-muted wrap-anywhere">
      <li v-for="company in safety.manufacturers" :key="company">{{ t('product.safety.manufacturer', {company}) }}</li>
      <li v-for="company in safety.distributors" :key="company">{{ t('product.safety.distributor', {company}) }}</li>
    </ul>
  </section>
</template>
