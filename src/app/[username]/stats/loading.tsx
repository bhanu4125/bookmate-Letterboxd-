import { Skeleton } from "@/components/ui/Skeleton";

export default function StatsLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading reading analytics"
      className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6"
    >
      <div className="space-y-2 border-b border-hairline pb-4">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-72" />
      </div>
      <Skeleton className="h-44 w-full" />
      <Skeleton className="h-36 w-full" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    </main>
  );
}
