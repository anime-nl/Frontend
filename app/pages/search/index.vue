<script lang="ts" setup>
import type {CatalogSort, Series} from '#shared/utils/catalog'
import {shopSections} from '#shared/utils/shopSections'

const TYPING_PAUSE_MS = 350
/** USelect does not accept an empty value, so "no filter" needs a name of its own. */
const ANY = 'any'

definePageMeta({headerSearch: false})

const {t} = useI18n()
const route = useRoute()
const router = useRouter()
const {shown, matureQuery, show, hide} = useMatureChoice()

useSeoMeta({title: t('search.title'), description: t('search.description')})

const filters = computed(() => queryToFilters(route.query))

/**
 * Applies filters by writing them to the URL, which the list follows.
 * @param changes The filters to change
 */
const applyFilters = (changes: Partial<SearchFilters>) =>
  router.replace({query: filtersToQuery({...filters.value, ...changes})})

const typed = reactive({q: filters.value.q, minPrice: filters.value.minPrice, maxPrice: filters.value.maxPrice})
let typingTimer: ReturnType<typeof setTimeout> | undefined

/** Searches once the visitor stops typing for a moment. */
function onType() {
  clearTimeout(typingTimer)
  typingTimer = setTimeout(applyTyped, TYPING_PAUSE_MS)
}

/** Searches for what was typed right away. */
function applyTyped() {
  clearTimeout(typingTimer)
  applyFilters({q: typed.q.trim(), minPrice: String(typed.minPrice), maxPrice: String(typed.maxPrice)})
}

onBeforeUnmount(() => clearTimeout(typingTimer))

// Follows the back button and links to another search, but leaves the space someone is typing alone
watch(filters, ({q, minPrice, maxPrice}) => {
  if (typed.q.trim() !== q) typed.q = q
  if (String(typed.minPrice) !== minPrice) typed.minPrice = minPrice
  if (String(typed.maxPrice) !== maxPrice) typed.maxPrice = maxPrice
})

const list = useCatalogList('search', () => filtersToCatalogQuery(filters.value))
const [{data: series}] = await Promise.all([
  useFetch<{series: Series[]}>('/api/catalog/series', {key: 'series', query: matureQuery}),
  list.loaded
])

const categoryItems = computed(() => [
  {value: ANY, label: t('search.allCategories')},
  ...shopSections.flatMap(({slug, children}) => [
    {value: slug, label: t(`sections.${slug}.name`)},
    ...children.map(({category}) => ({
      value: category,
      label: `${t(`sections.${slug}.name`)} › ${t(`categories.${category}.name`)}`
    }))
  ])
])

const seriesItems = computed(() => {
  const names = (series.value?.series ?? []).map(({name}) => name).sort((a, b) => a.localeCompare(b))
  // A link from a product can filter on a character or maker, which is not in the list of series
  const other = filters.value.tag && !names.includes(filters.value.tag) ? [filters.value.tag] : []
  return [
    {value: ANY, label: t('search.allSeries')},
    ...[...other, ...names].map((name) => ({value: name, label: name}))
  ]
})

const addedItems = computed(() => [
  {value: ANY, label: t('search.addedAny')},
  ...ADDED_WITHIN_DAYS.map((days) => ({value: days, label: t('search.addedDays', {days})}))
])

/**
 * @param value The chosen option
 * @returns The value to filter on, empty for "no filter"
 */
const chosen = (value: unknown) => (value === ANY ? '' : String(value))

const filtersOpen = ref(false)

/** Removes every filter, also what was typed but not searched for yet. */
function clearFilters() {
  clearTimeout(typingTimer)
  Object.assign(typed, {q: '', minPrice: '', maxPrice: ''})
  router.replace({query: {}})
}
</script>

<template>
  <div>
    <PageBand :title="t('search.title')">
      <form role="search" class="mt-1.5 max-w-190" @submit.prevent="applyTyped">
        <label
          class="flex items-center rounded-full border-3 border-ink bg-white py-1 pl-5 pr-2 has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-sun"
        >
          <UIcon name="i-lucide-search" class="size-6 flex-none" />
          <input
            v-model="typed.q"
            type="search"
            name="q"
            :aria-label="t('search.title')"
            :placeholder="t('search.placeholder')"
            class="min-h-12.5 min-w-0 flex-1 bg-transparent px-3 text-[19px] outline-none placeholder:text-dimmed"
            @input="onType"
          />
        </label>
      </form>
    </PageBand>

    <div class="px-5 pb-18 pt-10">
      <div class="wrap flex flex-col items-stretch gap-x-8 gap-y-6 md:flex-row md:items-start">
        <UButton
          class="md:hidden"
          color="neutral"
          variant="outline"
          :label="t(filtersOpen ? 'search.closeFilters' : 'search.openFilters')"
          :aria-expanded="filtersOpen"
          aria-controls="filters"
          @click="filtersOpen = !filtersOpen"
        />

        <aside
          id="filters"
          :aria-label="t('search.filters')"
          class="panel flex-col gap-4.5 md:flex md:w-73 md:flex-none"
          :class="filtersOpen ? 'flex' : 'hidden'"
        >
          <UFormField :label="t('catalog.sort.label')">
            <CatalogSortSelect
              class="w-full"
              :model-value="filters.sort"
              @update:model-value="(sort: CatalogSort | '') => applyFilters({sort})"
            />
          </UFormField>
          <UFormField :label="t('search.categoryLabel')">
            <USelect
              class="w-full"
              :items="categoryItems"
              :model-value="filters.category || ANY"
              @update:model-value="(value) => applyFilters({category: chosen(value)})"
            />
          </UFormField>
          <UFormField :label="t('search.seriesLabel')">
            <USelectMenu
              class="w-full"
              value-key="value"
              :items="seriesItems"
              :model-value="filters.tag || ANY"
              :search-input="{placeholder: t('search.seriesPlaceholder')}"
              @update:model-value="(value) => applyFilters({tag: chosen(value)})"
            >
              <template #empty>{{ t('search.noSeries') }}</template>
            </USelectMenu>
          </UFormField>
          <fieldset class="min-w-0">
            <legend class="pb-1.5 font-extrabold">{{ t('search.priceLabel') }}</legend>
            <div class="grid grid-cols-2 gap-2.5">
              <UInput
                v-model="typed.minPrice"
                type="number"
                min="0"
                step="any"
                inputmode="decimal"
                :aria-label="t('search.minPriceLabel')"
                :placeholder="t('search.minPrice')"
                @input="onType"
              />
              <UInput
                v-model="typed.maxPrice"
                type="number"
                min="0"
                step="any"
                inputmode="decimal"
                :aria-label="t('search.maxPriceLabel')"
                :placeholder="t('search.maxPrice')"
                @input="onType"
              />
            </div>
          </fieldset>
          <UFormField :label="t('search.addedLabel')">
            <USelect
              class="w-full"
              :items="addedItems"
              :model-value="filters.addedWithinDays || ANY"
              @update:model-value="(value) => applyFilters({addedWithinDays: chosen(value)})"
            />
          </UFormField>
          <fieldset>
            <legend class="font-extrabold">{{ t('search.availabilityLabel') }}</legend>
            <UCheckbox
              :label="t('search.inStock')"
              :model-value="filters.inStock"
              @update:model-value="(value) => applyFilters({inStock: value === true})"
            />
            <UCheckbox
              :label="t('search.onSale')"
              :model-value="filters.onSale"
              @update:model-value="(value) => applyFilters({onSale: value === true})"
            />
          </fieldset>
          <UCheckbox
            :label="t('mature.switchLabel')"
            :model-value="shown"
            @update:model-value="(value) => (value === true ? show() : hide())"
          />
          <UButton variant="link" class="self-start" :label="t('search.clearFilters')" @click="clearFilters" />
        </aside>

        <CatalogList :list="list" class="min-w-0 flex-1 [--card-width:17vw]">
          <template #empty>
            <div class="flex flex-col items-center gap-4 pb-10 pt-6 text-center">
              <img src="/stickers/chopper.webp" alt="" class="h-auto w-47.5" />
              <h2 class="text-heading">{{ t('search.noResultsTitle') }}</h2>
              <p class="max-w-[26em] text-lg">{{ t('search.noResults') }}</p>
              <UButton :label="t('search.clearFilters')" @click="clearFilters" />
            </div>
          </template>
        </CatalogList>
      </div>
    </div>
  </div>
</template>
