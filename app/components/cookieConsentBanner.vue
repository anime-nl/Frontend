<script lang="ts" setup>
import {getCookieConsent, isDoNotTrackEnabled, setCookieConsent} from '#shared/utils/cookieConsent'

const props = defineProps<{
  /** Whether this build has Google Analytics configured; the banner never shows otherwise */
  gaEnabled: boolean
}>()
const {t} = useI18n()
const {gtag, initialize} = useGtag()

const showBanner = ref(false)

onMounted(() => {
  if (!props.gaEnabled) return

  if (isDoNotTrackEnabled(navigator.doNotTrack)) {
    setCookieConsent('denied')
    return
  }

  const consent = getCookieConsent()
  if (consent === 'granted') {
    initialize()
  } else if (consent === null) {
    showBanner.value = true
  }
})

/** Starts Google Analytics and remembers the choice. */
function accept() {
  setCookieConsent('granted')
  initialize()
  gtag('consent', 'update', {
    analytics_storage: 'granted',
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted'
  })
  showBanner.value = false
}

/** Remembers that the visitor does not want to be tracked. */
function decline() {
  setCookieConsent('denied')
  showBanner.value = false
}
</script>

<template>
  <section
    v-if="showBanner"
    :aria-label="t('cookieConsent.label')"
    class="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-215 flex-wrap items-center gap-x-6 gap-y-3.5 rounded-[32px] border-4 border-ink bg-white px-5.5 py-4.5"
  >
    <p class="flex-[1_1_300px] text-[17px] font-extrabold">{{ t('cookieConsent.title') }}</p>
    <div class="flex flex-wrap gap-2.5">
      <UButton color="neutral" variant="outline" :label="t('cookieConsent.decline')" @click="decline" />
      <UButton color="neutral" variant="outline" :label="t('cookieConsent.accept')" @click="accept" />
    </div>
  </section>
</template>
