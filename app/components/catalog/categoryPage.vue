<script lang="ts" setup>
import type {CatalogSort} from '#shared/utils/catalog'
import type {ShopCategory, ShopSection} from '#shared/utils/shopSections'

const {section, category = undefined} = defineProps<{
  section: ShopSection
  /** The part of the section to show, or nothing for all of it */
  category?: ShopCategory
}>()

const STICKERS: Record<string, string> = {
  tcg: 'booster-box',
  figures: 'miku',
  plush: 'len',
  keychains: 'miku-keychain',
  misc: 'chopper'
}
const AVAILABILITIES = ['all', 'in_stock', 'preorder'] as const

const {t} = useI18n()
const route = useRoute()
const setQuery = useQueryFilters()

const text = category ? `categories.${category.category}` : `sections.${section.slug}`
const title = computed(() => t(`${text}.name`))

useSeoMeta({
  title: () => title.value.replaceAll('\u00AD', ''),
  description: () => t(`${text}.description`)
})

const availability = computed(
  () => AVAILABILITIES.find((option) => option === firstValue(route.query.availability)) ?? 'all'
)
const sort = computed(() => validSort(route.query.sort))

const list = useCatalogList(`category-${category?.category ?? section.slug}`, () => ({
  category: category?.category ?? section.slug,
  availability: availability.value === 'all' ? undefined : availability.value,
  sort: sort.value || undefined
}))
await list.loaded

const kinds = computed(() => [
  {label: t(`sections.${section.slug}.all`), to: `/products/${section.slug}`, current: !category},
  ...section.children.map((child) => ({
    label: t(`categories.${child.category}.name`),
    to: `/products/${section.slug}/${child.slug}`,
    current: child.category === category?.category
  }))
])

const parents = computed(() => [
  {label: t('nav.home'), to: '/'},
  ...(category ? [{label: t(`sections.${section.slug}.name`), to: `/products/${section.slug}`}] : [])
])
</script>

<template>
  <div>
    <PageBand
      :title="title"
      :subtitle="t(`${text}.description`)"
      :parents="parents"
      :sticker="STICKERS[section.slug]"
    />

    <div class="px-5 py-16">
      <div class="wrap flex flex-col gap-6">
        <nav
          v-if="section.children.length"
          :aria-label="t('catalog.kinds')"
          class="-mx-5 flex gap-2.5 overflow-x-auto px-5 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:p-0"
        >
          <NuxtLinkLocale
            v-for="kind in kinds"
            :key="kind.to"
            :to="kind.to"
            :aria-current="kind.current ? 'page' : undefined"
            class="flex min-h-12 flex-none items-center rounded-full bg-mist px-5 text-[17px] font-extrabold hover:bg-cloud aria-[current=page]:bg-sun max-md:aria-[current=page]:order-first"
          >
            {{ kind.label }}
          </NuxtLinkLocale>
        </nav>

        <CatalogMatureNotice :hidden="list.hiddenMature.value" />

        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5">
          <div role="group" :aria-label="t('catalog.availability.label')" class="flex flex-wrap gap-2">
            <UButton
              v-for="option in AVAILABILITIES"
              :key="option"
              size="md"
              :label="t(`catalog.availability.${option}`)"
              :color="option === availability ? 'primary' : 'neutral'"
              :variant="option === availability ? 'solid' : 'outline'"
              :aria-pressed="option === availability"
              @click="setQuery({availability: option === 'all' ? '' : option})"
            />
          </div>
          <div class="flex items-center gap-2.5 font-extrabold">
            <span aria-hidden="true">{{ t('catalog.sort.label') }}</span>
            <CatalogSortSelect
              class="min-w-54"
              :model-value="sort"
              @update:model-value="(value: CatalogSort | '') => setQuery({sort: value})"
            />
          </div>
        </div>

        <CatalogList :list="list">
          <template #empty>
            <div class="flex flex-col items-center gap-3.5 py-10 text-center text-[19px]">
              <p>{{ t(availability === 'all' ? 'catalog.emptyCategory' : 'catalog.empty') }}</p>
              <UButton
                v-if="availability !== 'all'"
                :label="t('catalog.showAll')"
                @click="setQuery({availability: ''})"
              />
            </div>
          </template>
        </CatalogList>
      </div>
    </div>
  </div>
</template>
