<script setup lang="ts">
const cart = useCart()
const {t} = useI18n()
</script>

<template>
  <p v-if="cart.paysPreorderShipping.value" class="text-muted">{{ t('cart.preorderShipping') }}</p>
</template>
