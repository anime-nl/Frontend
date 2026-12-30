<script lang="ts" setup>
import {shopSections} from '#shared/utils/shopSections'

defineProps<{
  /** Whether to show the search field; the search page has its own */
  search: boolean
}>()

const {t} = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const cart = useCart()
const {customer} = useCustomer()

const links = computed(() =>
  [
    ...shopSections
      .filter(({inMenu}) => inMenu)
      .map(({slug}) => ({label: t(`sections.${slug}.name`), path: `/products/${slug}`})),
    {label: t('nav.preorders'), path: '/preorders'},
    {label: t('nav.support'), path: '/support'}
  ].map((link) => ({...link, current: `${route.path}/`.startsWith(`${localePath(link.path)}/`)}))
)

const account = computed(() =>
  customer.value
    ? {label: customer.value.first_name || t('nav.account'), path: '/account'}
    : {label: t('nav.logIn'), path: '/account/login'}
)

const q = ref('')

function onSearch() {
  navigateTo(localePath({path: '/search', query: q.value.trim() ? {q: q.value.trim()} : {}}))
  q.value = ''
}
</script>

<template>
  <header class="-mb-px bg-azure pb-px">
    <a
      href="#content"
      class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-5 focus:py-3"
      >{{ t('common.skipToContent') }}</a
    >
    <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-x-1.5 gap-y-3 px-5 pt-4.5 md:gap-x-5">
      <NuxtLinkLocale
        to="/"
        :aria-label="t('common.homeAriaLabel')"
        class="flex items-center gap-2 md:gap-2.5"
        :class="{'mr-auto': !search}"
      >
        <img src="/logo.webp" alt="" width="420" height="354" class="h-auto w-12.5 md:w-21" />
        <span class="font-display text-[19px] font-normal md:text-[28px]">AnimeNL</span>
      </NuxtLinkLocale>

      <form
        v-if="search"
        role="search"
        :action="localePath('/search')"
        class="order-4 flex min-w-0 flex-[1_1_280px] rounded-full border-3 border-ink bg-white p-1 has-[input:focus-visible]:outline-4 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-sun md:order-none"
        @submit.prevent="onSearch"
      >
        <input
          v-model="q"
          type="search"
          name="q"
          :aria-label="t('search.title')"
          :placeholder="t('search.placeholder')"
          class="min-h-11 min-w-0 flex-1 bg-transparent px-4 outline-none placeholder:text-dimmed"
        />
        <button
          type="submit"
          class="min-h-11 cursor-pointer rounded-full bg-ink px-5 font-extrabold text-white hover:text-sun"
        >
          {{ t('search.button') }}
        </button>
      </form>

      <div class="ml-auto flex items-center gap-2 md:ml-0">
        <NuxtLinkLocale
          :to="account.path"
          class="hidden min-h-11 items-center px-2.5 font-extrabold hover:text-white md:flex"
        >
          {{ account.label }}
        </NuxtLinkLocale>
        <NuxtLinkLocale
          to="/cart"
          class="flex min-h-12.5 items-center gap-2 rounded-full bg-ink px-4.5 font-extrabold text-white hover:text-sun"
        >
          {{ t('nav.cart') }}
          <span class="min-w-6 rounded-full bg-sun px-1 py-px text-center text-ink">
            <span aria-hidden="true">{{ cart.count.value }}</span>
            <span class="sr-only">{{ t('nav.cartCount', cart.count.value) }}</span>
          </span>
        </NuxtLinkLocale>
      </div>

      <nav
        :aria-label="t('nav.label')"
        class="order-5 -mx-5 flex min-w-0 flex-[1_1_100%] gap-1.5 overflow-x-auto px-5 text-[17px] font-extrabold [scrollbar-width:none]"
      >
        <NuxtLinkLocale
          v-for="link in links"
          :key="link.path"
          :to="link.path"
          :aria-current="link.current ? 'page' : undefined"
          class="flex-none px-3.5 py-2.5 decoration-3 underline-offset-6 first:pl-0 hover:text-white aria-[current=page]:underline"
        >
          {{ link.label }}
        </NuxtLinkLocale>
        <NuxtLinkLocale :to="account.path" class="flex-none px-3.5 py-2.5 md:hidden">
          {{ account.label }}
        </NuxtLinkLocale>
      </nav>
    </div>
  </header>
</template>
