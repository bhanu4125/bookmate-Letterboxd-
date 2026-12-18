import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import { createInMemoryActivityStore } from "@/lib/services/activityService";
import {
  createInMemoryFollowStore,
  toggleFollow,
} from "@/lib/services/followService";
import {
  createNetworkLookup,
  getNetworkPageData,
  parseNetworkTab,
} from "@/lib/services/networkService";
import {
  createInMemoryReadingLogStore,
  createReadingLog,
} from "@/lib/services/readingLogService";
import { createLogSchema } from "@/lib/validators/logs";

const ME = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const YOU = { id: new Types.ObjectId().toString(), username: "reader2" };
const FAN = { id: new Types.ObjectId().toString(), username: "fanreader" };

function logInput(workId: string, rating: number, readDate: string) {
  return createLogSchema.parse({
    book: { workId, title: workId, authors: [], coverId: null, coverImageUrl: null, firstPublishYear: null },
    readDate,
    rating,
    liked: false,
    tags: [],
    review: "",
    containsSpoiler: false,
    isRewatch: false,
  });
}

async function setup() {
  const followStore = createInMemoryFollowStore();
  const activity = createInMemoryActivityStore();
  await toggleFollow(FAN, YOU, followStore, activity);
  await toggleFollow(ME, YOU, followStore, activity);
  await toggleFollow(YOU, FAN, followStore, activity);

  const logStore = createInMemoryReadingLogStore();
  const books: [string, number][] = [["OL1W", 5], ["OL2W", 4], ["OL3W", 3]];
  for (const [workId, rating] of books) {
    await createReadingLog(ME, logInput(workId, rating, `2026-01-0${workId[2]}`), logStore);
    await createReadingLog(YOU, logInput(workId, rating, `2026-02-0${workId[2]}`), logStore);
  }

  const lookup = createNetworkLookup({
    bhanu4125: ME.id,
    reader2: YOU.id,
    fanreader: FAN.id,
  });
  return { followStore, logStore, lookup };
}

describe("parseNetworkTab", () => {
  it("defaults to followers", () => {
    expect(parseNetworkTab(undefined)).toBe("followers");
    expect(parseNetworkTab("following")).toBe("following");
    expect(parseNetworkTab(["following"])).toBe("following");
    expect(parseNetworkTab("bogus")).toBe("followers");
  });
});

describe("getNetworkPageData", () => {
  it("returns both lists with counts for a known member", async () => {
    const { followStore, logStore, lookup } = await setup();
    const data = await getNetworkPageData("reader2", null, { followStore, logStore, userLookup: lookup });
    expect(data.userFound).toBe(true);
    expect(data.followersCount).toBe(2);
    expect(data.followingCount).toBe(1);
    expect(data.followers.map((f) => f.followerUsername)).toEqual(
      expect.arrayContaining(["fanreader", "bhanu4125"]),
    );
    expect(data.following[0]?.followingUsername).toBe("fanreader");
    // Anonymous viewers get no taste match.
    expect(data.tasteMatch).toBeNull();
  });

  it("computes the viewer's taste match to the profile owner", async () => {
    const { followStore, logStore, lookup } = await setup();
    const data = await getNetworkPageData("reader2", ME, { followStore, logStore, userLookup: lookup });
    expect(data.tasteMatch?.score).toBe(100);
    expect(data.tasteMatch?.tier).toBe("Kindred spirits");
    expect(data.tasteMatch?.commonBooks).toBe(3);
  });

  it("skips taste match on your own network page", async () => {
    const { followStore, logStore, lookup } = await setup();
    const data = await getNetworkPageData("bhanu4125", ME, { followStore, logStore, userLookup: lookup });
    expect(data.tasteMatch).toBeNull();
    expect(data.userFound).toBe(true);
  });

  it("returns userFound=false for unknown handles", async () => {
    const { followStore, logStore, lookup } = await setup();
    const data = await getNetworkPageData("ghostuser", ME, { followStore, logStore, userLookup: lookup });
    expect(data.userFound).toBe(false);
    expect(data.followers).toEqual([]);
    expect(data.userId).toBeNull();
  });
});
