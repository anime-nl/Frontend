<script lang="ts" setup>
const {text = '', tone = 'mist'} = defineProps<{
  title: string
  text?: string
  /** Name of a file in public/stickers, without extension */
  sticker: string
  tone?: 'mist' | 'cloud' | 'butter'
}>()

const backgrounds = {mist: 'bg-mist', cloud: 'bg-cloud', butter: 'bg-butter'}
</script>

<template>
  <div>
    <div class="h-3.5 bg-azure" />
    <div class="px-5 pb-18 pt-[clamp(32px,5vw,64px)]">
      <section
        class="mx-auto flex max-w-225 flex-col items-center gap-4.5 rounded-[44px] px-[clamp(20px,5vw,60px)] py-[clamp(26px,5vw,60px)] text-center"
        :class="backgrounds[tone]"
      >
        <img
          :src="`/stickers/${sticker}.webp`"
          alt=""
          class="sticker-shadow h-[clamp(200px,26vw,300px)] w-auto max-w-full -rotate-3 object-contain"
        />
        <h1 class="max-w-full text-[clamp(29px,4.2vw,50px)] wrap-break-word">{{ title }}</h1>
        <p v-if="text" class="max-w-[30em] text-xl">{{ text }}</p>
        <div class="flex flex-wrap justify-center gap-3 pt-2">
          <slot />
        </div>
      </section>
    </div>
  </div>
</template>
