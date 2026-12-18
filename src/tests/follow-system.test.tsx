import { renderToStaticMarkup } from "react-dom/server";
import { Types } from "mongoose";
import { describe, expect, it, vi } from "vitest";

import { FollowButton } from "@/components/social/FollowButton";
import { Follow, toPublicFollow } from "@/lib/db/models/follow";
import { createInMemoryActivityStore } from "@/lib/services/activityService";
import {
  createInMemoryFollowStore,
  followingIds,
  isFollowing,
  listFollowers,
  listFollowing,
  toggleFollow,
} from "@/lib/services/followService";

const ME = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const YOU = { id: new Types.ObjectId().toString(), username: "reader2" };
const THEM = { id: new Types.ObjectId().toString(), username: "thirdreader" };

describe("follow schema", () => {
  it("validates, normalises usernames, and refuses self-follow", async () => {
    const edge = new Follow({
      followerId: ME.id,
      followerUsername: "Bhanu4125",
      followingId: YOU.id,
      followingUsername: "Reader2",
    }) as InstanceType<typeof Follow> & { validate(): Promise<void> };
    await edge.validate();
    expect(edge.followerUsername).toBe("bhanu4125");
    const pub = toPublicFollow(edge);
    expect(pub.followingUsername).toBe("reader2");
    expect(pub).not.toHaveProperty("_id");

    const self = new Follow({
      followerId: ME.id,
      followerUsername: "bhanu4125",
      followingId: ME.id,
      followingUsername: "bhanu4125",
    });
    await expect(self.validate()).rejects.toThrow(/themselves/i);
  });

  it("registers the unique pair index and both listing indexes", () => {
    const indexes = Follow.schema.indexes();
    const unique = indexes.find(([, opts]) => opts.unique === true);
    expect(Object.keys(unique?.[0] ?? {})).toEqual(["followerId", "followingId"]);
    const keys = indexes.map(([f]) => Object.keys(f));
    expect(keys).toEqual(
      expect.arrayContaining([
        ["followingId", "createdAt"],
        ["followerId", "createdAt"],
      ]),
    );
  });
});

describe("follow service", () => {
  it("toggles follow/unfollow with live counts", async () => {
    const store = createInMemoryFollowStore();
    const activity = createInMemoryActivityStore();

    const on = await toggleFollow(ME, YOU, store, activity);
    expect(on).toEqual({ following: true, followersCount: 1, followingCount: 1 });
    expect(await isFollowing(ME.id, YOU.id, store)).toBe(true);

    const off = await toggleFollow(ME, YOU, store, activity);
    expect(off).toEqual({ following: false, followersCount: 0, followingCount: 0 });
    expect(await isFollowing(ME.id, YOU.id, store)).toBe(false);
  });

  it("rejects self-follow with BAD_REQUEST", async () => {
    const store = createInMemoryFollowStore();
    const activity = createInMemoryActivityStore();
    await expect(toggleFollow(ME, ME, store, activity)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("records a user-followed activity event only on follow", async () => {
    const store = createInMemoryFollowStore();
    const activity = createInMemoryActivityStore();
    await toggleFollow(ME, YOU, store, activity);
    await toggleFollow(ME, YOU, store, activity);
    const events = await activity.listByRecipient(YOU.id, 10);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "user-followed", actorUsername: "bhanu4125" });
  });

  it("lists followers/following newest-first with denormalised names", async () => {
    const store = createInMemoryFollowStore();
    const activity = createInMemoryActivityStore();
    await toggleFollow(ME, YOU, store, activity);
    await toggleFollow(THEM, YOU, store, activity);
    await toggleFollow(ME, THEM, store, activity);

    const followers = await listFollowers(YOU.id, 10, store);
    expect(followers.map((f) => f.followerUsername)).toEqual(["thirdreader", "bhanu4125"]);

    const following = await listFollowing(ME.id, 10, store);
    expect(following.map((f) => f.followingUsername)).toEqual(["thirdreader", "reader2"]);

    expect(await followingIds(ME.id, store)).toEqual(
      expect.arrayContaining([YOU.id, THEM.id]),
    );
    expect(await store.countFollowers(YOU.id)).toBe(2);
    expect(await store.countFollowing(ME.id)).toBe(2);
  });
});

describe("FollowButton", () => {
  it("renders follow state for a signed-in viewer", () => {
    const html = renderToStaticMarkup(
      <FollowButton username="reader2" userId={YOU.id} currentUserId={ME.id} />,
    );
    expect(html).toContain("Follow reader2");
    expect(html).toContain('aria-pressed="false"');
  });

  it("renders following state", () => {
    const html = renderToStaticMarkup(
      <FollowButton username="reader2" userId={YOU.id} currentUserId={ME.id} initialFollowing />,
    );
    expect(html).toContain("Following");
    expect(html).toContain('aria-pressed="true"');
  });

  it("disables for self-follow and anonymous viewers", () => {
    const self = renderToStaticMarkup(
      <FollowButton username="bhanu4125" userId={ME.id} currentUserId={ME.id} />,
    );
    expect(self).toContain("disabled");
    const anon = renderToStaticMarkup(
      <FollowButton username="reader2" userId={YOU.id} currentUserId={null} />,
    );
    expect(anon).toContain("disabled");
    expect(vi).toBeDefined();
  });
});
