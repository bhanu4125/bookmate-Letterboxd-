import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import {
  createInMemoryMemberStore,
  featuredReviewers,
  getFeaturedReviewers,
  getRankedMembers,
  memberMetricLinks,
  parseMemberMetric,
  rankMembers,
  type MemberSummary,
} from "@/lib/services/membersService";

function member(partial: Partial<MemberSummary> & { username: string }): MemberSummary {
  return {
    id: new Types.ObjectId().toString(),
    name: "",
    image: null,
    favoriteGenres: [],
    reviewsWritten: 0,
    likesReceived: 0,
    followers: 0,
    following: 0,
    booksRead: 0,
    ...partial,
  };
}

const MEMBERS: MemberSummary[] = [
  member({ username: "zara", reviewsWritten: 12, likesReceived: 300, followers: 40, booksRead: 90 }),
  member({ username: "amy", reviewsWritten: 30, likesReceived: 120, followers: 500, booksRead: 200 }),
  member({ username: "bob", reviewsWritten: 0, likesReceived: 0, followers: 5, booksRead: 400 }),
  member({ username: "cleo", reviewsWritten: 8, likesReceived: 300, followers: 9, booksRead: 10 }),
];

describe("member ranking", () => {
  it("ranks by each metric with username tie-break", () => {
    expect(rankMembers(MEMBERS, "likesReceived").map((m) => m.username)).toEqual([
      "cleo",
      "zara",
      "amy",
      "bob",
    ]);
    expect(rankMembers(MEMBERS, "followers")[0]?.username).toBe("amy");
    expect(rankMembers(MEMBERS, "booksRead")[0]?.username).toBe("bob");
    expect(rankMembers(MEMBERS, "reviewsWritten")[0]?.username).toBe("amy");
    expect(rankMembers(MEMBERS, "likesReceived", 2)).toHaveLength(2);
  });

  it("features only members with reviews, most-liked first", () => {
    expect(featuredReviewers(MEMBERS).map((m) => m.username)).toEqual(["cleo", "zara", "amy"]);
    expect(featuredReviewers(MEMBERS, 2)).toHaveLength(2);
  });

  it("parses metric params and builds tabs", () => {
    expect(parseMemberMetric(undefined)).toBe("likesReceived");
    expect(parseMemberMetric("followers")).toBe("followers");
    expect(parseMemberMetric(["booksRead"])).toBe("booksRead");
    expect(parseMemberMetric("bogus")).toBe("likesReceived");

    const links = memberMetricLinks("followers");
    expect(links.find((l) => l.metric === "likesReceived")?.href).toBe("/members");
    expect(links.find((l) => l.metric === "followers")).toMatchObject({
      active: true,
      label: "Most followers",
    });
    expect(links).toHaveLength(4);
  });
});

describe("member loaders over the in-memory store", () => {
  it("returns ranked and featured slices", async () => {
    const store = createInMemoryMemberStore(MEMBERS);
    const ranked = await getRankedMembers("booksRead", 25, store);
    expect(ranked[0]?.username).toBe("bob");
    const featured = await getFeaturedReviewers(6, store);
    expect(featured.map((m) => m.username)).toEqual(["cleo", "zara", "amy"]);
  });

  it("returns empty for an empty store", async () => {
    const store = createInMemoryMemberStore([]);
    expect(await getRankedMembers("likesReceived", 25, store)).toEqual([]);
    expect(await getFeaturedReviewers(6, store)).toEqual([]);
  });
});
