import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  BM_DURATION_S,
  BM_EASE,
  bmFadeSlideVariants,
  bmPopVariants,
  bmTransition,
} from "@/lib/ui/motion";

describe("motion polish presets", () => {
  it("defines 150ms Bookmate easing and variants", () => {
    expect(BM_DURATION_S).toBe(0.15);
    expect(BM_EASE).toHaveLength(4);
    expect(bmTransition).toMatchObject({ duration: 0.15 });
    expect(bmFadeSlideVariants.visible).toBeDefined();
    expect(bmPopVariants.enter).toBeDefined();
  });

  it("mounts MotionConfig reducedMotion='user' in AppProviders", () => {
    const src = readFileSync(
      path.join(process.cwd(), "src/components/layout/AppProviders.tsx"),
      "utf8",
    );
    expect(src).toContain('reducedMotion="user"');
    expect(src).toContain("bmTransition");
  });
});
