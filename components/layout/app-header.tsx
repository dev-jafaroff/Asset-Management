import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SearchForm } from "@/components/shared/search-form";
import { ASSETS_PATH } from "@/lib/assets/asset-types";
import { getCurrentUser } from "@/lib/current-user";
import { LanguageMenu } from "./language-menu";
import { MobileNav } from "./mobile-nav";
import { SidebarNav } from "./sidebar-nav";
import { ThemeMenu } from "./theme-menu";
import { UserMenu, UserMenuFallback } from "./user-menu";

export async function AppHeader() {
  const t = await getTranslations("Header");

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4 md:gap-4">
      <MobileNav>
        <SidebarNav />
      </MobileNav>

      <SearchForm
        action={ASSETS_PATH}
        label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        className="max-w-sm"
      />

      <div className="ml-auto flex items-center gap-1">
        <ThemeMenu />
        <LanguageMenu />
        <Suspense fallback={<UserMenuFallback />}>
          <SignedInUserMenu />
        </Suspense>
      </div>
    </header>
  );
}

// The person is read per request, so the rest of the header does not wait.
async function SignedInUserMenu() {
  return <UserMenu user={await getCurrentUser()} />;
}
