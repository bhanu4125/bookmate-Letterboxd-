export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <p className="micro-label">Letterboxd for books</p>
      <h1 className="display text-5xl font-semibold">Bookmate</h1>
      <p className="prose-body max-w-md">
        Catalog what you read, keep a reading diary, write reviews, and
        discover your next favorite book.
      </p>
      <div className="flex items-center gap-3 font-sans text-sm">
        <span className="tabular font-semibold text-accent-green">4.3 ★</span>
        <span className="tabular text-ink-muted">12,480 members</span>
      </div>
    </main>
  );
}
