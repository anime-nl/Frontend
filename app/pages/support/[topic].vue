<script lang="ts" setup>
import {findSupportTopic, supportLimits, validateSupportRequest} from '#shared/utils/support'
import type {SupportRequest} from '#shared/utils/support'

const route = useRoute()
const topic = findSupportTopic(route.params.topic)

if (!topic) {
  throw createError({statusCode: 404, statusMessage: 'Support topic not found', fatal: true})
}

const {t, locale} = useI18n()
const topicTitle = computed(() => t(`support.topics.${topic.slug}.title`))
const topicIntro = computed(() => t(`support.topics.${topic.slug}.intro`))
const topicMessagePlaceholder = computed(() => t(`support.topics.${topic.slug}.messagePlaceholder`))
const reasonItems = computed(() =>
  topic.reasons.map((reason) => ({label: t(`support.topics.${topic.slug}.reasons.${reason}`), value: reason}))
)

useSeoMeta({
  title: () => `${topicTitle.value} | Support`,
  description: topicIntro
})

const {supportEmail} = useRuntimeConfig().public

const state = reactive<SupportRequest>({
  topic: topic.slug,
  name: '',
  email: '',
  orderNumber: firstValue(route.query.order),
  reason: topic.reasons[0]!,
  message: '',
  website: ''
})

/**
 * Adapts validateSupportRequest's codes to UForm's expected {name, message} shape.
 * @param input Current form state
 * @returns Translated field errors for UForm to display
 */
function validate(input: SupportRequest) {
  return validateSupportRequest(input).map((error) => ({
    name: error.name,
    message: t(`validation.${error.code}`, error.params ?? {})
  }))
}

const submitting = ref(false)
const sent = ref(false)
const submitError = ref('')

/** Sends the message, and keeps what was typed when that fails. */
async function onSubmit() {
  submitting.value = true
  submitError.value = ''

  try {
    await submitSupportRequest(state, locale.value)
    sent.value = true
  } catch {
    submitError.value = t('support.sendError', {email: supportEmail})
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div>
    <PageBand
      compact
      :title="topicTitle"
      :subtitle="topicIntro"
      :parents="[
        {label: t('nav.home'), to: '/'},
        {label: t('support.breadcrumb'), to: '/support'}
      ]"
      sticker="asuka"
    />

    <div class="mx-auto max-w-200 px-5 py-18">
      <div
        v-if="sent"
        role="status"
        class="flex flex-col items-center gap-3.5 rounded-[36px] bg-cloud px-6 py-9 text-center"
      >
        <img src="/stickers/luffy.webp" alt="" class="h-auto w-50" />
        <h2 class="text-heading">{{ t('support.sent.title') }}</h2>
        <p class="max-w-[28em] text-lg wrap-anywhere">
          {{ t('support.sent.description', {name: state.name, email: state.email}) }}
        </p>
        <UButton to="/support" :label="t('support.backToSupport')" />
      </div>

      <UForm v-else :state="state" :validate="validate" class="flex flex-col gap-5" @submit="onSubmit">
        <UFormField name="reason" :label="t('support.form.reason')">
          <USelect v-model="state.reason" :items="reasonItems" class="w-full" />
        </UFormField>

        <UFormField
          name="orderNumber"
          :label="t('support.form.orderNumber')"
          :hint="topic.orderNumberRequired ? undefined : t('support.form.optional')"
        >
          <UInput v-model="state.orderNumber" :maxlength="supportLimits.orderNumber" class="w-full" />
        </UFormField>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <UFormField name="name" :label="t('support.form.name')">
            <UInput v-model="state.name" autocomplete="name" :maxlength="supportLimits.name" class="w-full" />
          </UFormField>

          <UFormField name="email" :label="t('support.form.email')">
            <UInput
              v-model="state.email"
              type="email"
              autocomplete="email"
              :maxlength="supportLimits.email"
              class="w-full"
            />
          </UFormField>
        </div>

        <UFormField name="message" :label="t('support.form.message')">
          <UTextarea
            v-model="state.message"
            :rows="6"
            :maxlength="supportLimits.message"
            :placeholder="topicMessagePlaceholder"
            class="w-full"
          />
        </UFormField>

        <!-- Honeypot -->
        <div class="hidden" aria-hidden="true">
          <label
            >{{ t('support.form.honeypotLabel') }}
            <input v-model="state.website" type="text" name="website" tabindex="-1" autocomplete="off" />
          </label>
        </div>

        <p v-if="submitError" role="alert" class="font-extrabold text-error">{{ submitError }}</p>

        <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
          <UButton type="submit" :label="t('support.form.send')" :loading="submitting" />
          <NuxtLinkLocale to="/support" class="text-link">{{ t('support.form.cancel') }}</NuxtLinkLocale>
        </div>
      </UForm>
    </div>
  </div>
</template>
