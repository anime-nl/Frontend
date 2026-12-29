<script lang="ts" setup>
import {findSectionPage} from '#shared/utils/shopSections'

const {params} = useRoute()
const section = findSectionPage(params.section)
const category = section?.children.find(({slug}) => slug === params.category)

if (!section || !category) throw createError({statusCode: 404, statusMessage: 'Category not found', fatal: true})
</script>

<template>
  <CatalogCategoryPage :section="section" :category="category" />
</template>
