import { create } from 'zustand'
import en, { type TranslationKeys } from './en'
import pt from './pt'

export type Locale = 'en' | 'pt'

const locales: Record<Locale, TranslationKeys> = { en, pt }

const localeLabels: Record<Locale, string> = {
  en: 'English',
  pt: 'Portugu\u00eas',
}

const localeFlags: Record<Locale, string> = {
  en: '\ud83c\uddec\ud83c\udde7',
  pt: '\ud83c\uddf5\ud83c\uddf9',
}

export { localeLabels, localeFlags }

// Simple template interpolation: {{key}} → value
function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    String(params[key] ?? `{{${key}}}`)
  )
}

// Resolve a dotted key like "dashboard.title" from the translation object
function resolve(obj: Record<string, unknown>, path: string): string {
  const keys = path.split('.')
  let current: unknown = obj
  for (const k of keys) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return path // fallback: return the key itself
    }
    current = (current as Record<string, unknown>)[k]
  }
  return typeof current === 'string' ? current : path
}

interface I18nState {
  locale: Locale
  setLocale: (locale: Locale) => void
}

export const useI18nStore = create<I18nState>((set) => ({
  locale:
    (typeof window !== 'undefined'
      ? (localStorage.getItem('annotube_locale') as Locale)
      : null) ?? 'en',
  setLocale: (locale: Locale) => {
    localStorage.setItem('annotube_locale', locale)
    set({ locale })
  },
}))

// Main hook: returns the t() function for the current locale
export function useT() {
  const locale = useI18nStore((s) => s.locale)
  const translations = locales[locale] ?? locales.en

  const t = (key: string, params?: Record<string, string | number>): string => {
    const raw = resolve(translations as unknown as Record<string, unknown>, key)
    return interpolate(raw, params)
  }

  return { t, locale }
}

// Convenience: get locale without reactivity (for non-component contexts)
export function getLocale(): Locale {
  if (typeof window === 'undefined') return 'en'
  return (localStorage.getItem('annotube_locale') as Locale) ?? 'en'
}