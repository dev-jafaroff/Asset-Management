"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  isLocale,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  type Locale,
} from "@/i18n/routing";

// Each language in its own words, so it can be found whatever is shown now.
const languages: Record<Locale, { name: string; flag: ReactNode }> = {
  en: { name: "English", flag: <UnitedKingdomFlag /> },
  az: { name: "Azərbaycanca", flag: <AzerbaijanFlag /> },
  ru: { name: "Русский", flag: <RussiaFlag /> },
};

// Saves the choice and reloads, so every part of the page (and <html lang>)
// comes back in the new language.
function pickLanguage(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
  window.location.reload();
}

// In the header, between the theme menu and the profile.
export function LanguageMenu() {
  const t = useTranslations("Language");
  const locale = useLocale();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" aria-label={t("label")}>
            {languages[locale].flag}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(value) => {
            if (isLocale(value) && value !== locale) pickLanguage(value);
          }}
        >
          {Object.entries(languages).map(([value, { name, flag }]) => (
            <DropdownMenuRadioItem key={value} value={value} lang={value}>
              {flag}
              {name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ─── Flags ───────────────────────────────────────────────────────────────────
// Drawn here: Windows shows flag emoji as two letters.

function Flag({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 60 40"
      aria-hidden
      className="h-3.5! w-5! shrink-0 rounded-xs ring-1 ring-black/10 dark:ring-white/20"
    >
      {children}
    </svg>
  );
}

function UnitedKingdomFlag() {
  return (
    <Flag>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0 60 40M60 0 0 40" stroke="#C8102E" strokeWidth="3" />
      <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="12" />
      <path d="M30 0v40M0 20h60" stroke="#C8102E" strokeWidth="7" />
    </Flag>
  );
}

// The eight-pointed star of the Azerbaijani flag, around (34, 20).
const AZ_STAR = Array.from({ length: 16 }, (_, i) => {
  const radius = i % 2 === 0 ? 4 : 1.9;
  const angle = (i * Math.PI) / 8;
  return `${(34 + radius * Math.cos(angle)).toFixed(2)},${(20 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(" ");

function AzerbaijanFlag() {
  return (
    <Flag>
      <rect width="60" height="40" fill="#00B5E2" />
      <rect y="13.33" width="60" height="13.34" fill="#EF3340" />
      <rect y="26.67" width="60" height="13.33" fill="#509E2F" />
      <circle cx="28" cy="20" r="6" fill="#fff" />
      <circle cx="29.5" cy="20" r="5" fill="#EF3340" />
      <polygon points={AZ_STAR} fill="#fff" />
    </Flag>
  );
}

function RussiaFlag() {
  return (
    <Flag>
      <rect width="60" height="13.33" fill="#fff" />
      <rect y="13.33" width="60" height="13.34" fill="#0039A6" />
      <rect y="26.67" width="60" height="13.33" fill="#D52B1E" />
    </Flag>
  );
}
