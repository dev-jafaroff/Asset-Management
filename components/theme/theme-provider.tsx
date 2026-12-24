"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import {
  createContext,
  use,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

const ForceLightContext = createContext<Dispatch<
  SetStateAction<boolean>
> | null>(null);

// Light, dark or the system's choice, kept in the browser. next-themes sets
// the "dark" class on <html> before the page paints, so it never flashes.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [forceLight, setForceLight] = useState(false);

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      forcedTheme={forceLight ? "light" : undefined}
    >
      <ForceLightContext value={setForceLight}>{children}</ForceLightContext>
    </NextThemesProvider>
  );
}

// Keeps the page light while it is mounted, whatever the person picked:
// printed pages print their background too, so a dark act would come out
// black. The person's choice comes back once they leave the page.
export function ForceLightTheme() {
  const setForceLight = use(ForceLightContext);

  useEffect(() => {
    if (!setForceLight) return;
    setForceLight(true);
    return () => setForceLight(false);
  }, [setForceLight]);

  return null;
}
