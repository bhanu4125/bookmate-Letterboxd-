"use client";

export type FeedFilterType = "all" | "logs" | "reviews" | "lists";

const FILTER_TABS: { value: FeedFilterType; label: string }[] = [
  { value: "all", label: "All activity" },
  { value: "logs", label: "Reading logs" },
  { value: "reviews", label: "Reviews" },
  { value: "lists", label: "Lists" },
];

export interface FeedFilterTabsProps {
  activeFilter: FeedFilterType;
  onChange?: (filter: FeedFilterType) => void;
  counts?: Partial<Record<FeedFilterType, number>>;
}

export function FeedFilterTabs({
  activeFilter,
  onChange,
  counts,
}: FeedFilterTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Filter activity feed"
      className="flex flex-wrap gap-2"
    >
      {FILTER_TABS.map((tab) => {
        const isActive = tab.value === activeFilter;
        const count = counts?.[tab.value];
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(tab.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              isActive
                ? "bg-amber-400 text-zinc-950"
                : "border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
            }`}
          >
            {tab.label}
            {typeof count === "number" ? (
              <span className="ml-1.5 opacity-75">({count})</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
