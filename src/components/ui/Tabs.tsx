"use client";

import { useId, useRef, useState } from "react";

export interface TabItem {
  id: string;
  label: string;
  panel?: React.ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  /** Controlled active tab id. */
  value?: string;
  /** Uncontrolled default active tab id. */
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Accessible name for the tablist. */
  label: string;
}

/**
 * Letterboxd-style underline tabs with roving tabindex and
 * arrow-key navigation (WAI-ARIA tabs pattern).
 */
export function Tabs({
  items,
  value,
  defaultValue,
  onChange,
  label,
}: TabsProps) {
  const baseId = useId();
  const [internal, setInternal] = useState<string>(
    defaultValue ?? items[0]?.id ?? "",
  );
  const activeId = value ?? internal;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (id: string) => {
    if (value === undefined) {
      setInternal(id);
    }
    onChange?.(id);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const index = items.findIndex((item) => item.id === activeId);
    if (index < 0) {
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const next = items[nextIndex];
      if (next) {
        select(next.id);
        tabRefs.current[next.id]?.focus();
      }
    }
  };

  const active = items.find((item) => item.id === activeId);

  return (
    <div>
      <div
        role="tablist"
        aria-label={label}
        className="flex gap-4 border-b border-hairline"
      >
        {items.map((item) => {
          const selected = item.id === activeId;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabRefs.current[item.id] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(item.id)}
              onKeyDown={onKeyDown}
              className={`micro-label -mb-px border-b-2 px-1 pb-3 pt-2 transition-colors duration-fast ease-bm focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent-blue ${
                selected
                  ? "border-accent-blue text-ink"
                  : "border-transparent text-ink-muted hover:text-ink-body"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {active ? (
        <div
          role="tabpanel"
          id={`${baseId}-panel-${active.id}`}
          aria-labelledby={`${baseId}-tab-${active.id}`}
          tabIndex={0}
          className="pt-4"
        >
          {active.panel}
        </div>
      ) : null}
    </div>
  );
}
