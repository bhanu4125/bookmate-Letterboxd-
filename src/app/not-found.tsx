import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-16">
      <EmptyState
        eyebrow="404"
        title="Page not found"
        description="That shelf, book, or member profile could not be found on Bookmate."
        actionLabel="Browse catalog"
        actionHref="/books"
      />
    </main>
  );
}
