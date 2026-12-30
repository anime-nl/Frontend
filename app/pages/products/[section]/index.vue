<script lang="ts" setup>
import {findSectionPage} from '#shared/utils/shopSections'

const section = findSectionPage(useRoute().params.section)

if (!section) throw createError({statusCode: 404, statusMessage: 'Category not found', fatal: true})
</script>

<template>
  <CatalogCategoryPage :section="section" />
</template>
