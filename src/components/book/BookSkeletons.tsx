import { Skeleton, SkeletonPoster } from "@/components/ui/Skeleton";

/**
 * Shimmer skeletons for book surfaces, matching the real layouts'
 * dimensions so late content doesn't shift the page: poster grids,
 * the detail hero, the rating histogram, and friends' ratings.
 */

function PosterCardSkeleton() {
  return (
    <div className="flex flex-col gap-1.5" aria-hidden="true">
      <SkeletonPoster />
      <Skeleton width="w-3/4" height="h-3" />
      <Skeleton width="w-1/2" height="h-2" />
    </div>
  );
}

/** Poster grid matching the browse page columns. */
export function PosterGridSkeleton({
  count = 10,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  const total = Math.max(1, Math.trunc(count));
  return (
    <div
      role="status"
      aria-label="Loading books"
      className={`grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${className}`}
    >
      {Array.from({ length: total }, (_, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <PosterCardSkeleton key={index} />
      ))}
    </div>
  );
}

/** Full book-detail placeholder: hero row + about/ratings columns. */
export function BookDetailSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading book"
      className={`flex flex-col gap-10 ${className}`}
      aria-busy="true"
    >
      <div className="flex flex-col gap-6 rounded-md bg-surface p-5 sm:flex-row sm:p-8" aria-hidden="true">
        <div className="w-40 shrink-0 sm:w-52">
          <SkeletonPoster />
        </div>
        <div className="flex flex-1 flex-col justify-end gap-3">
          <Skeleton width="w-16" height="h-3" />
          <Skeleton width="w-2/3" height="h-10" />
          <Skeleton width="w-1/3" height="h-4" />
          <Skeleton width="w-1/2" height="h-3" />
          <Skeleton width="w-1/4" height="h-3" />
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]" aria-hidden="true">
        <div className="flex flex-col gap-3">
          <Skeleton width="w-16" height="h-3" />
          <Skeleton height="h-4" />
          <Skeleton height="h-4" />
          <Skeleton width="w-5/6" height="h-4" />
          <Skeleton width="w-2/3" height="h-4" />
        </div>
        <div className="rounded-md border border-hairline bg-surface p-4">
          <HistogramSkeleton bare />
        </div>
      </div>
    </div>
  );
}

const BAR_HEIGHTS = [35, 55, 40, 70, 90, 100, 65, 45, 30, 20];

/** Ten-bar histogram placeholder. `bare` skips the status wrapper. */
export function HistogramSkeleton({
  className = "",
  bare = false,
}: {
  className?: string;
  bare?: boolean;
}) {
  const bars = (
    <div className={`flex h-28 items-end gap-1 ${className}`} aria-hidden="true">
      {BAR_HEIGHTS.map((height, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={index} className="flex h-full flex-1 items-end">
          <div
            className="w-full animate-pulse rounded-t-sm bg-surface-raised"
            style={{ height: `${height}%` }}
          />
        </div>
      ))}
    </div>
  );

  if (bare) {
    return bars;
  }
  return (
    <div role="status" aria-label="Loading ratings" aria-busy="true">
      {bars}
    </div>
  );
}

/** Friends' ratings rows placeholder. */
export function FriendsRatingsSkeleton({
  rows = 3,
  className = "",
}: {
  rows?: number;
  className?: string;
}) {
  const total = Math.max(1, Math.trunc(rows));
  return (
    <div
      role="status"
      aria-label="Loading friends ratings"
      aria-busy="true"
      className={`flex flex-col gap-4 ${className}`}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <div key={index} className="flex items-center gap-3">
          <Skeleton width="w-8" height="h-8" rounded="full" className="shrink-0" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton width="w-1/3" height="h-3" />
            <Skeleton width="w-2/3" height="h-3" />
          </div>
        </div>
      ))}
    </div>
  );
}
