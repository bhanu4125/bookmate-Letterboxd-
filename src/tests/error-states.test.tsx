import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import AppError from "@/app/error";
import NotFound from "@/app/not-found";
import { EmptyState } from "@/components/ui/EmptyState";

describe("EmptyState, 404, and Error boundaries", () => {
  it("renders EmptyState with CTA link", () => {
    const html = renderToStaticMarkup(
      <EmptyState
        eyebrow="Empty"
        title="Nothing here yet"
        description="Log a book to get started."
        actionLabel="Browse books"
        actionHref="/books"
      />,
    );
    expect(html).toContain("Nothing here yet");
    expect(html).toContain('href="/books"');
  });

  it("renders NotFound and AppError without leaking internal error details", () => {
    const notFoundHtml = renderToStaticMarkup(<NotFound />);
    expect(notFoundHtml).toContain("404");
    expect(notFoundHtml).toContain("Page not found");

    const secretErr = new Error("MONGODB_URI=mongodb://secret-password");
    const errHtml = renderToStaticMarkup(
      <AppError error={secretErr} reset={() => undefined} />,
    );
    expect(errHtml).toContain("Something went wrong");
    expect(errHtml).not.toContain("secret-password");
  });
});
