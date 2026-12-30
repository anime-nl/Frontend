<script setup lang="ts">
const route = useRoute()
const {data, error} = await useProduct(() => route.params.id as string)

if (error.value || (!data.value?.product && !data.value?.mature_hidden)) {
  throw createError({
    statusCode: error.value?.statusCode ?? 404,
    statusMessage: error.value?.statusMessage ?? 'Product not found',
    fatal: true
  })
}
</script>

<template>
  <ProductDetails v-if="data?.product" :product="data.product" />
  <ProductMatureQuestion v-else-if="data?.mature_hidden" />
</template>
