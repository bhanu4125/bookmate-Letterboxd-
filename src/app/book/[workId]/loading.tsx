import { BookDetailSkeleton } from "@/components/book/BookSkeletons";

/** Book detail placeholder while the merged record loads. */
export default function BookLoading() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <BookDetailSkeleton />
    </main>
  );
}
