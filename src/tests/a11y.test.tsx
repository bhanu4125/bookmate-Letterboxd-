import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SkipLink } from "@/components/layout/SkipLink";

describe("accessibility foundations", () => {
  it("renders SkipLink targeting #main-content", () => {
    const html = renderToStaticMarkup(<SkipLink />);
    expect(html).toContain('href="#main-content"');
    expect(html).toContain("Skip to main content");
  });

  it("includes focus-visible outline rules in globals.css and SkipLink in layout.tsx", () => {
    const css = readFileSync(
      path.join(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    expect(css).toContain(":focus-visible");

    const layout = readFileSync(
      path.join(process.cwd(), "src/app/layout.tsx"),
      "utf8",
    );
    expect(layout).toContain("<SkipLink />");
    expect(layout).toContain('id="main-content"');
  });
});
