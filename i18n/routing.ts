import type messages from "@/messages/en.json";

// UI languages. English is the default and the language of code, comments,
// docs and the Excel exports; admin data (statuses, categories, companies)
// is shown as it was entered.
export const locales = ["en", "az", "ru"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

// The picked language, kept in the browser for a year. The URL stays the
// same in every language: proxy.ts reads this cookie and serves the page
// from app/[locale]/ inside, so each language keeps a prerendered shell.
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return locales.some((locale) => locale === value);
}

// Message keys and the locale are checked by TypeScript, with English as
// the reference: a key missing there does not compile.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
