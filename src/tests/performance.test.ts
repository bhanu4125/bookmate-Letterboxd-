import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  CACHE_CONTROL_PRESETS,
  cacheControlHeaders,
} from "@/lib/cache/httpCache";

describe("performance caching & image optimization", () => {
  it("builds standard Cache-Control presets", () => {
    expect(cacheControlHeaders("catalog")).toEqual({
      "Cache-Control": CACHE_CONTROL_PRESETS.catalog,
    });
    expect(cacheControlHeaders("privateNoStore")["Cache-Control"]).toContain(
      "no-store",
    );
  });

  it("enables AVIF/WebP formats and disables X-Powered-By in next.config.mjs", () => {
    const cfg = readFileSync(
      path.join(process.cwd(), "next.config.mjs"),
      "utf8",
    );
    expect(cfg).toContain("image/avif");
    expect(cfg).toContain("image/webp");
    expect(cfg).toContain("poweredByHeader: false");
  });
});
