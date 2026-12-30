import type { ReactNode } from "react";
import { ForceLightTheme } from "@/components/theme/theme-provider";

// Acts and labels are printed, so they stay light in dark mode too.
export default function PrintLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ForceLightTheme />
      {children}
    </>
  );
}
