"use client";

import type { RowSelectionState } from "@tanstack/react-table";
import {
  createContext,
  use,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  ExportButton,
  ExportSelectedButton,
} from "@/components/shared/export-button";
import {
  ASSET_EXPORT_ID_FIELD,
  ASSET_EXPORT_PATH,
} from "@/lib/assets/asset-types";
import type { AssetListItem } from "@/lib/assets/queries";

type AssetSelection = {
  assets: AssetListItem[];
  // Selected rows by asset id, as TanStack Table keeps them.
  rowSelection: RowSelectionState;
  setRowSelection: Dispatch<SetStateAction<RowSelectionState>>;
};

const AssetSelectionContext = createContext<AssetSelection | null>(null);

// The rows of an asset list and which of them are selected, shared by the
// table and the Export button above it. A selection belongs to the rows on
// screen: another tab or filter, or a reload after an action, starts empty.
export function AssetSelectionProvider({
  assets,
  children,
}: {
  assets: AssetListItem[];
  children: ReactNode;
}) {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [selectedFrom, setSelectedFrom] = useState(assets);
  if (selectedFrom !== assets) {
    setSelectedFrom(assets);
    setRowSelection({});
  }

  return (
    <AssetSelectionContext value={{ assets, rowSelection, setRowSelection }}>
      {children}
    </AssetSelectionContext>
  );
}

export function useAssetSelection(): AssetSelection {
  const selection = use(AssetSelectionContext);
  if (!selection) {
    throw new Error("useAssetSelection needs an AssetSelectionProvider.");
  }
  return selection;
}

// One Export for the list: the selected rows when some are selected,
// otherwise the whole list as it is shown (`href` carries its params).
export function AssetExportButton({
  href,
  disabled,
}: {
  href: string;
  disabled: boolean;
}) {
  const { rowSelection } = useAssetSelection();
  const ids = Object.keys(rowSelection)
    .filter((id) => rowSelection[id])
    .map(Number);

  if (ids.length === 0) return <ExportButton href={href} disabled={disabled} />;
  return (
    <ExportSelectedButton
      action={ASSET_EXPORT_PATH}
      field={ASSET_EXPORT_ID_FIELD}
      ids={ids}
    />
  );
}
