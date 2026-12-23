import {
  Armchair,
  House,
  Keyboard,
  KeyRound,
  LayoutGrid,
  Package,
  RefreshCw,
  ScanLine,
  Shapes,
  Tags,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { assetTypeIcons } from "@/components/assets/asset-icons";
import {
  ASSETS_PATH,
  assetTypeConfigs,
  getAssetTypePath,
} from "@/lib/assets/asset-types";
import { STATUS_PARAM } from "@/lib/assets/status-filters";
import type { Role } from "@/lib/current-user";
import { SCAN_PATH } from "@/lib/labels/scan";
import type { RememberedList } from "./use-remembered-list-urls";

export type NavLinkItem = {
  label: string;
  href: string;
  icon?: LucideIcon;
  exact?: boolean;
  // List pages reopen with their last search, status tab and filters.
  rememberState?: boolean;
  // Params left out of the remembered state.
  forgetParams?: readonly string[];
};

export type NavGroupItem = {
  label: string;
  icon: LucideIcon;
  basePath: string;
  items: NavLinkItem[];
};

export type NavItem = NavLinkItem | NavGroupItem;

export type NavSection = {
  title?: string;
  roles?: Role[];
  items: NavItem[];
};

export function isNavGroup(item: NavItem): item is NavGroupItem {
  return "items" in item;
}

export const navSections: NavSection[] = [
  {
    items: [
      { label: "Home", href: "/", icon: House },
      { label: "Users", href: "/users", icon: Users },
      {
        label: "Assets",
        icon: Package,
        basePath: ASSETS_PATH,
        items: [
          {
            label: "All assets",
            href: ASSETS_PATH,
            icon: LayoutGrid,
            exact: true,
            rememberState: true,
            // The sidebar "By status" links also open this page; going back to
            // "All assets" should show every asset, not the last status.
            forgetParams: [STATUS_PARAM],
          },
          // One link per asset type, so a new type shows up here by itself.
          ...assetTypeConfigs.map((config) => ({
            label: config.label,
            href: getAssetTypePath(config.slug),
            icon: assetTypeIcons[config.type],
            rememberState: true,
          })),
          {
            label: "Accessories",
            href: `${ASSETS_PATH}/accessories`,
            icon: Keyboard,
            rememberState: true,
          },
        ],
      },
      { label: "Licenses", href: "/licenses", icon: KeyRound },
      { label: "Scan", href: SCAN_PATH, icon: ScanLine },
    ],
  },
  {
    title: "Procurement",
    roles: ["ADMIN", "PROCUREMENT"],
    items: [
      {
        label: "Items",
        href: "/procurement",
        icon: Armchair,
        exact: true,
        rememberState: true,
      },
      {
        label: "Suppliers",
        href: "/procurement/suppliers",
        icon: Truck,
        rememberState: true,
      },
      {
        label: "Categories",
        href: "/procurement/categories",
        icon: Shapes,
        rememberState: true,
      },
    ],
  },
  {
    title: "Admin",
    roles: ["ADMIN"],
    items: [
      {
        label: "Lookup tables",
        href: "/admin/lookups",
        icon: Tags,
        rememberState: true,
      },
      { label: "Azure sync", href: "/admin/sync", icon: RefreshCw },
    ],
  },
];

// Pages whose list state is remembered (see use-remembered-list-urls.ts).
export const rememberedLists: readonly RememberedList[] = navSections
  .flatMap((section) => section.items)
  .flatMap((item) => (isNavGroup(item) ? item.items : [item]))
  .filter((item) => item.rememberState)
  .map((item) => ({ path: item.href, forget: item.forgetParams ?? [] }));
