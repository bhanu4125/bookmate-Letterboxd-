import { PosterGridSkeleton } from "@/components/book/BookSkeletons";
import { Skeleton } from "@/components/ui/Skeleton";

/** Browse page placeholder while the catalog loads. */
export default function BrowseLoading() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10" aria-busy="true">
      <div className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton width="w-56" height="h-9" />
        <Skeleton width="w-28" height="h-3" />
      </div>
      <div
        className="mt-6 rounded-md border border-hairline bg-surface p-4"
        aria-hidden="true"
      >
        <Skeleton height="h-10" />
      </div>
      <PosterGridSkeleton className="mt-8" />
    </main>
  );
}
