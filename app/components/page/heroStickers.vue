<script lang="ts" setup>
const {t} = useI18n()

/** Each sticker leads to a search instead of a product, because products come and go. */
const stickers = [
  {name: 'fern', q: 'Fern', place: 'left-[34%] top-[-3%] w-[35%] rotate-4'},
  {name: 'rin', q: 'Rin Kagamine', place: 'left-[3%] top-[4%] w-[27%] -rotate-9'},
  {name: 'asuka', q: 'Asuka', place: 'right-0 top-[12%] w-[27%] rotate-8'},
  {name: 'luffy', q: 'Luffy', place: 'left-0 bottom-0 w-[34%] -rotate-5'},
  {name: 'maomao', q: 'Maomao', place: 'right-[6%] bottom-[-3%] w-[23%] rotate-5'},
  {name: 'tanjiro', file: 'tanjiro-cat', q: 'Tanjiro', place: 'left-[29%] bottom-[-3%] w-[40%] -rotate-2'}
]
</script>

<template>
  <div class="relative aspect-[1.22/1]">
    <NuxtLinkLocale
      v-for="sticker in stickers"
      :key="sticker.name"
      :to="{path: '/search', query: {q: sticker.q}}"
      class="absolute"
      :class="sticker.place"
    >
      <img
        :src="`/stickers/${sticker.file ?? sticker.name}.webp`"
        :alt="t(`home.stickers.${sticker.name}`)"
        class="peel sticker-shadow w-full"
      />
    </NuxtLinkLocale>
  </div>
</template>
