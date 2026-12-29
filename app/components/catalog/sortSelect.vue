<script lang="ts" setup>
import {CATALOG_SORTS, type CatalogSort} from '#shared/utils/catalog'

const sort = defineModel<CatalogSort | ''>({required: true})
const {t} = useI18n()

/** USelect does not accept an empty value, so the default order needs a name of its own. */
const RECOMMENDED = 'recommended'
const items = computed(() =>
  [RECOMMENDED, ...CATALOG_SORTS].map((value) => ({value, label: t(`catalog.sort.${value}`)}))
)
</script>

<template>
  <USelect
    :model-value="sort || RECOMMENDED"
    :items="items"
    :aria-label="t('catalog.sort.label')"
    @update:model-value="(value) => (sort = value === RECOMMENDED ? '' : (value as CatalogSort))"
  />
</template>
