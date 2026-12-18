import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  REVIEW_MAX_LENGTH,
  ReviewEditor,
  reviewDraftStats,
  validateReviewDraft,
} from "@/components/log/ReviewEditor";
import { charProgress, truncateAtWord } from "@/lib/utils/text";

describe("review draft validation", () => {
  it("requires non-empty text within the limit", () => {
    expect(validateReviewDraft({ body: "  ", containsSpoiler: false })).toMatch(/required/i);
    expect(validateReviewDraft({ body: "", containsSpoiler: false })).toMatch(/required/i);
    expect(
      validateReviewDraft({ body: "x".repeat(REVIEW_MAX_LENGTH + 1), containsSpoiler: false }),
    ).toMatch(/too long/i);
    expect(validateReviewDraft({ body: "A fine book.", containsSpoiler: true })).toBeNull();
  });

  it("computes word, reading-time and character stats", () => {
    const stats = reviewDraftStats("one two three four five");
    expect(stats.words).toBe(5);
    expect(stats.minutes).toBe(1);
    expect(stats.progress.count).toBe(23);
    expect(stats.progress.over).toBe(false);
    expect(reviewDraftStats("").minutes).toBe(0);
    expect(charProgress("abcd", 3).over).toBe(true);
    expect(charProgress("abcd", 3).remaining).toBe(-1);
  });

  it("truncates at word boundaries", () => {
    expect(truncateAtWord("short text", 20)).toBe("short text");
    expect(truncateAtWord("one two three four five", 12)).toBe("one two…");
  });
});

describe("ReviewEditor", () => {
  it("renders the textarea, spoiler toggle and live counters", () => {
    const html = renderToStaticMarkup(
      <ReviewEditor initialValue="There and back again." />,
    );
    expect(html).toContain('id="review-editor-body"');
    expect(html).toContain("There and back again.");
    expect(html).toContain("Contains spoilers");
    expect(html).toContain("4 words");
    expect(html).toContain("1 min read");
  });

  it("shows the spoiler-shield notice when flagged", () => {
    const html = renderToStaticMarkup(
      <ReviewEditor initialValue="The dragon dies." initialSpoiler />,
    );
    expect(html).toContain("spoiler shield");
  });

  it("renders a submit button only in uncontrolled (onSubmit) mode", () => {
    const withSubmit = renderToStaticMarkup(
      <ReviewEditor initialValue="Text." onSubmit={() => undefined} />,
    );
    expect(withSubmit).toContain("Save review");
    const controlled = renderToStaticMarkup(
      <ReviewEditor value="Text." onChange={() => undefined} />,
    );
    expect(controlled).not.toContain("Save review");
  });

  it("disables the spoiler toggle for an empty review", () => {
    const html = renderToStaticMarkup(<ReviewEditor initialValue="" />);
    expect(html).toContain("disabled");
  });
});
