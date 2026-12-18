import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  SocialProof,
  TasteMatchBadge,
  mutualFollowers,
  socialProofLine,
  tasteBadgeDetail,
  tasteBadgeLabel,
  tierClasses,
} from "@/components/social/TasteMatchBadge";
import type { TasteMatchResult } from "@/lib/services/tasteMatchService";

function match(partial: Partial<TasteMatchResult> = {}): TasteMatchResult {
  return {
    score: 92,
    tier: "Kindred spirits",
    commonBooks: 12,
    meanDifference: 0.4,
    correlation: 0.9,
    sharedLikes: 3,
    commonWorkIds: [],
    ...partial,
  };
}

describe("taste badge helpers", () => {
  it("labels scores and thin-overlap states honestly", () => {
    expect(tasteBadgeLabel(match())).toBe("92% · Kindred spirits");
    expect(tasteBadgeLabel(match({ score: null, tier: "Not enough overlap" }))).toBe(
      "Not enough overlap yet",
    );
    expect(tasteBadgeDetail(match())).toBe("12 books in common · 3 shared likes");
    expect(
      tasteBadgeDetail(match({ commonBooks: 1, sharedLikes: 1 })),
    ).toBe("1 book in common · 1 shared like");
  });

  it("colors tiers with Letterboxd accents", () => {
    expect(tierClasses("Kindred spirits")).toContain("text-accent-green");
    expect(tierClasses("Compatible")).toContain("text-accent-blue");
    expect(tierClasses("Different shelves")).toContain("text-ink-muted");
    expect(tierClasses("Not enough overlap")).toContain("border-dashed");
  });
});

describe("TasteMatchBadge", () => {
  it("renders score, tier and detail at md size", () => {
    const html = renderToStaticMarkup(<TasteMatchBadge match={match()} />);
    expect(html).toContain("92%");
    expect(html).toContain("Kindred spirits");
    expect(html).toContain("12 books in common");
    expect(html).toContain("Taste match:");
  });

  it("renders a compact under-threshold state without a fake score", () => {
    const html = renderToStaticMarkup(
      <TasteMatchBadge match={match({ score: null, tier: "Not enough overlap", commonBooks: 1 })} size="sm" />,
    );
    expect(html).toContain("Not enough overlap yet");
    expect(html).not.toContain("%");
  });

  it("can hide the detail line", () => {
    const html = renderToStaticMarkup(<TasteMatchBadge match={match()} showDetail={false} />);
    expect(html).not.toContain("books in common");
    expect(html).toContain("92%");
  });
});

describe("social proof", () => {
  it("finds mutual follows case-insensitively, deduped in order", () => {
    expect(
      mutualFollowers(["Amy", "cleo", "dan"], ["cleo", "erin", "AMY", "cleo"]),
    ).toEqual(["cleo", "AMY"]);
    expect(mutualFollowers([], ["amy"])).toEqual([]);
  });

  it("writes prose for 0/1/2/many names", () => {
    expect(socialProofLine([])).toBe("");
    expect(socialProofLine(["amy"])).toBe("Followed by amy");
    expect(socialProofLine(["amy", "cleo"])).toBe("Followed by amy and cleo");
    expect(socialProofLine(["amy", "cleo", "dan"])).toBe("Followed by amy, cleo +1 other");
    expect(socialProofLine(["amy", "cleo", "dan", "erin"])).toBe(
      "Followed by amy, cleo +2 others",
    );
  });

  it("renders nothing when empty and the line otherwise", () => {
    expect(renderToStaticMarkup(<SocialProof usernames={[]} />)).toBe("");
    const html = renderToStaticMarkup(<SocialProof usernames={["amy", "cleo"]} />);
    expect(html).toContain("Followed by amy and cleo");
  });
});
