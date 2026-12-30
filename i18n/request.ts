import { cookies } from "next/headers";
import { locale as getRootLocale } from "next/root-params";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale, LOCALE_COOKIE } from "./routing";

// Pages read the language from the [locale] segment, which keeps them
// prerendered. Server Actions have no segment, so they read the cookie.
async function readLocale(): Promise<string | undefined> {
  try {
    return await getRootLocale();
  } catch {
    return (await cookies()).get(LOCALE_COOKIE)?.value;
  }
}

export default getRequestConfig(async () => {
  const requested = await readLocale();
  const locale = isLocale(requested) ? requested : defaultLocale;
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
