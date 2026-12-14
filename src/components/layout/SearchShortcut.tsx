"use client";

import { useCallback, useEffect, useState } from "react";

import { SearchCommandPalette } from "./SearchCommandPalette";
import { useKeyboardShortcut } from "@/hooks/useKeyboardShortcut";

/** Event name dispatched by the navbar search button. */
export const OPEN_SEARCH_EVENT = "bookmate:open-search";

/**
 * Mounts the global command palette and wires it to Cmd/Ctrl+K
 * plus the navbar search trigger event.
 */
export function SearchShortcut() {
  const [open, setOpen] = useState(false);

  const openPalette = useCallback(() => setOpen(true), []);
  const closePalette = useCallback(() => setOpen(false), []);

  useKeyboardShortcut({ key: "k" }, openPalette);

  useEffect(() => {
    window.addEventListener(OPEN_SEARCH_EVENT, openPalette);
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, openPalette);
  }, [openPalette]);

  return <SearchCommandPalette open={open} onClose={closePalette} />;
}
