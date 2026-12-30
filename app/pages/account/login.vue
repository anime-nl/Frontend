<script setup lang="ts">
import {oauthProviders} from '#shared/utils/auth'

const {t} = useI18n()

const signingIn = ref<string | null>(null)
const error = ref('')
const auth = useAuth()

useSeoMeta({title: t('account.signInTitle'), robots: 'noindex'})

/**
 * Sends the visitor to the sign-in page of a provider.
 * @param providerId The provider to sign in with, e.g. "google"
 */
async function signIn(providerId: string) {
  error.value = ''
  signingIn.value = providerId
  try {
    const location = await auth.signInStart(providerId)
    await navigateTo(location, {external: true})
  } catch (e) {
    console.error('Failed to start sign-in:', e)
    error.value = t('account.signInError')
    signingIn.value = null
  }
}
</script>

<template>
  <div>
    <div class="h-3.5 bg-azure" />
    <div class="px-5 pb-18 pt-[clamp(32px,5vw,64px)]">
      <section
        class="mx-auto flex max-w-260 flex-wrap items-center gap-x-12 gap-y-7 rounded-[44px] bg-mist p-[clamp(24px,5vw,60px)]"
      >
        <div class="flex min-w-[min(100%,260px)] flex-[1_1_340px] flex-col items-start gap-4.5">
          <h1 class="text-[clamp(34px,4.4vw,54px)]">{{ t('account.signInTitle') }}</h1>
          <p class="max-w-[26em] text-[19px]">{{ t('account.signInPrompt') }}</p>
          <p v-if="error" role="alert" class="font-extrabold text-error">{{ error }}</p>
          <UButton
            v-for="provider in oauthProviders"
            :key="provider.id"
            :loading="signingIn === provider.id"
            class="min-h-15 pl-3.5"
            :label="t(`account.oauth.${provider.id}`)"
            @click="signIn(provider.id)"
          >
            <template v-if="signingIn !== provider.id" #leading>
              <img :src="provider.logo" alt="" class="size-8.5" />
            </template>
          </UButton>
          <p class="text-muted">{{ t('account.signInOptional') }}</p>
          <NuxtLinkLocale to="/" class="text-link">{{ t('account.continueAsGuest') }}</NuxtLinkLocale>
        </div>
        <div class="flex min-w-[min(100%,240px)] flex-[1_1_300px] items-end justify-center">
          <img src="/stickers/rin.webp" alt="" class="sticker-shadow w-1/2 max-w-52.5 -rotate-7" />
          <img src="/stickers/len.webp" alt="" class="sticker-shadow -ml-4.5 w-1/2 max-w-52.5 rotate-6" />
        </div>
      </section>
    </div>
  </div>
</template>
