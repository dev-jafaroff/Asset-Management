import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { getCurrentUser } from "@/lib/current-user";
import { NavGroup } from "./nav-group";
import {
  isNavGroup,
  navSections,
  type NavItem,
  type NavLabel,
  type NavSection,
} from "./nav-items";
import { NavLink } from "./nav-link";
import { StatusNav } from "./status-nav";

// Turns a menu label key into text in the page's language.
type Translate = (label: NavLabel) => string;

function SidebarItem({ item, t }: { item: NavItem; t: Translate }) {
  const Icon = item.icon;
  const icon = Icon ? <Icon /> : undefined;

  if (isNavGroup(item)) {
    return (
      <NavGroup label={t(item.label)} icon={icon} basePath={item.basePath}>
        {item.items.map((child) => (
          <SidebarItem key={child.href} item={child} t={t} />
        ))}
      </NavGroup>
    );
  }

  return (
    <NavLink
      href={item.href}
      label={t(item.label)}
      icon={icon}
      exact={item.exact}
      rememberState={item.rememberState}
    />
  );
}

function SidebarSection({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      {title && (
        <p className="mb-1 px-2 text-xs font-medium text-muted-foreground">
          {title}
        </p>
      )}
      {children}
    </div>
  );
}

function renderSection(section: NavSection, index: number, t: Translate) {
  return (
    <SidebarSection
      key={section.title ?? index}
      title={section.title && t(section.title)}
    >
      {section.items.map((item) => (
        <SidebarItem
          key={isNavGroup(item) ? item.basePath : item.href}
          item={item}
          t={t}
        />
      ))}
    </SidebarSection>
  );
}

export async function SidebarNav() {
  const t = await getTranslations();
  const openSections = navSections.filter((section) => !section.roles);

  return (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto p-2">
      {openSections.map((section, index) => renderSection(section, index, t))}

      <SidebarSection title={t("Nav.byStatus")}>
        <Suspense fallback={null}>
          <StatusNav />
        </Suspense>
      </SidebarSection>

      {/* Role-restricted sections (Admin) stay at the bottom, below "By status". */}
      <Suspense fallback={null}>
        <RestrictedSections />
      </Suspense>
    </nav>
  );
}

// Shown once the person's role is read; the rest of the menu does not wait.
async function RestrictedSections() {
  const [{ role }, t] = await Promise.all([
    getCurrentUser(),
    getTranslations(),
  ]);
  return navSections
    .filter((section) => section.roles?.includes(role))
    .map((section, index) => renderSection(section, index, t));
}
