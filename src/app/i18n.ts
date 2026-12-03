import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import es from './locales/es.json'

const languageKey = 'framestudio.language'
export type Language = 'en' | 'es'

function readLanguage(): Language {
  try {
    return localStorage.getItem(languageKey) === 'es' ? 'es' : 'en'
  } catch {
    return 'en'
  }
}

const language = readLanguage()
document.documentElement.lang = language

i18n.on('languageChanged', (next) => {
  document.documentElement.lang = next
  document.querySelector('meta[name="description"]')?.setAttribute('content', i18n.t('brand.description', { lng: next }))
  try {
    localStorage.setItem(languageKey, next)
  } catch {
    // Language switching still works if storage is unavailable.
  }
})

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, es: { translation: es } },
  lng: language,
  fallbackLng: 'en',
  supportedLngs: ['en', 'es'],
  initAsync: false,
  interpolation: { escapeValue: false },
})

export default i18n
