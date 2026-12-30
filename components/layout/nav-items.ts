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
import type { AssetType } from "@/lib/generated/prisma/enums";
import type messages from "@/messages/en.json";
import { SCAN_PATH } from "@/lib/labels/scan";
import type { RememberedList } from "./use-remembered-list-urls";

// A label is a message key, translated where the menu is drawn.
export type NavLabel =
  `Nav.${keyof (typeof messages)["Nav"]}` | `AssetTypes.${AssetType}`;

export type NavLinkItem = {
  label: NavLabel;
  href: string;
  icon?: LucideIcon;
  exact?: boolean;
  // List pages reopen with their last search, status tab and filters.
  rememberState?: boolean;
  // Params left out of the remembered state.
  forgetParams?: readonly string[];
};

export type NavGroupItem = {
  label: NavLabel;
  icon: LucideIcon;
  basePath: string;
  items: NavLinkItem[];
};

export type NavItem = NavLinkItem | NavGroupItem;

export type NavSection = {
  title?: NavLabel;
  roles?: Role[];
  items: NavItem[];
};

export function isNavGroup(item: NavItem): item is NavGroupItem {
  return "items" in item;
}

export const navSections: NavSection[] = [
  {
    items: [
      { label: "Nav.home", href: "/", icon: House },
      { label: "Nav.users", href: "/users", icon: Users },
      {
        label: "Nav.assets",
        icon: Package,
        basePath: ASSETS_PATH,
        items: [
          {
            label: "Nav.allAssets",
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
            label: `AssetTypes.${config.type}` as const,
            href: getAssetTypePath(config.slug),
            icon: assetTypeIcons[config.type],
            rememberState: true,
          })),
          {
            label: "Nav.accessories",
            href: `${ASSETS_PATH}/accessories`,
            icon: Keyboard,
            rememberState: true,
          },
        ],
      },
      { label: "Nav.licenses", href: "/licenses", icon: KeyRound },
      { label: "Nav.scan", href: SCAN_PATH, icon: ScanLine },
    ],
  },
  {
    title: "Nav.procurement",
    roles: ["ADMIN", "PROCUREMENT"],
    items: [
      {
        label: "Nav.items",
        href: "/procurement",
        icon: Armchair,
        exact: true,
        rememberState: true,
      },
      {
        label: "Nav.suppliers",
        href: "/procurement/suppliers",
        icon: Truck,
        rememberState: true,
      },
      {
        label: "Nav.categories",
        href: "/procurement/categories",
        icon: Shapes,
        rememberState: true,
      },
    ],
  },
  {
    title: "Nav.admin",
    roles: ["ADMIN"],
    items: [
      {
        label: "Nav.lookupTables",
        href: "/admin/lookups",
        icon: Tags,
        rememberState: true,
      },
      { label: "Nav.azureSync", href: "/admin/sync", icon: RefreshCw },
    ],
  },
];

// Pages whose list state is remembered (see use-remembered-list-urls.ts).
export const rememberedLists: readonly RememberedList[] = navSections
  .flatMap((section) => section.items)
  .flatMap((item) => (isNavGroup(item) ? item.items : [item]))
  .filter((item) => item.rememberState)
  .map((item) => ({ path: item.href, forget: item.forgetParams ?? [] }));
