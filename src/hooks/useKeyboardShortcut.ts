"use client";

import { useEffect, useState } from "react";

/**
 * Tracks whether a keyboard shortcut chord is currently held.
 * Defaults to Cmd on macOS and Ctrl elsewhere.
 */
export function useModifierKey(): boolean {
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "Meta" || event.key === "Control") {
        setPressed(true);
      }
    };
    const up = (event: KeyboardEvent) => {
      if (event.key === "Meta" || event.key === "Control") {
        setPressed(false);
      }
    };
    const blur = () => setPressed(false);

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  return pressed;
}

/**
 * Invokes `handler` when the chord (default Cmd/Ctrl+K) is pressed,
 * ignoring keystrokes typed into editable fields.
 */
export function useKeyboardShortcut(
  chord: { metaKey?: boolean; ctrlKey?: boolean; key: string },
  handler: (event: KeyboardEvent) => void,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target !== null &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      const metaMatch = chord.metaKey !== false && event.metaKey;
      const ctrlMatch = chord.ctrlKey !== false && event.ctrlKey;
      const chordPressed =
        chord.metaKey === false
          ? ctrlMatch
          : chord.ctrlKey === false
            ? metaMatch
            : metaMatch || ctrlMatch;

      if (chordPressed && event.key.toLowerCase() === chord.key.toLowerCase()) {
        if (!isEditable) {
          event.preventDefault();
        }
        handler(event);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chord.metaKey, chord.ctrlKey, chord.key, handler, enabled]);
}
