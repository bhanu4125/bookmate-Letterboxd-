import { describe, expect, it, vi } from "vitest";
import {
  createInMemoryNotificationPrefsStore,
  DEFAULT_NOTIFICATION_PREFS,
  getNotificationPreferences,
  shouldEmitNotification,
  updateNotificationPreferences,
} from "@/lib/services/notificationPrefsService";

const mockStore = createInMemoryNotificationPrefsStore();

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: vi.fn(async () => ({ id: "u1", username: "reader1" })),
}));

vi.mock("@/lib/services/notificationPrefsService", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/services/notificationPrefsService")
  >("@/lib/services/notificationPrefsService");
  return {
    ...actual,
    getNotificationPreferences: (userId: string, customStore = mockStore) =>
      actual.getNotificationPreferences(userId, customStore),
    updateNotificationPreferences: (
      userId: string,
      patch: Parameters<typeof actual.updateNotificationPreferences>[1],
      customStore = mockStore
    ) => actual.updateNotificationPreferences(userId, patch, customStore),
  };
});

import { GET, PATCH } from "@/app/api/settings/notifications/route";

describe("Notification preferences", () => {
  it("returns defaults, persists updates, and guards emission", async () => {
    const store = createInMemoryNotificationPrefsStore();
    const initial = await getNotificationPreferences("u1", store);
    expect(initial).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(await shouldEmitNotification("u1", "review-like", store)).toBe(true);

    const updated = await updateNotificationPreferences(
      "u1",
      { reviewLike: false, emailDigest: "daily" },
      store
    );
    expect(updated.reviewLike).toBe(false);
    expect(updated.emailDigest).toBe("daily");

    expect(await shouldEmitNotification("u1", "review-like", store)).toBe(false);
    expect(await shouldEmitNotification("u1", "new-follower", store)).toBe(true);
  });

  it("handles GET and PATCH /api/settings/notifications", async () => {
    const getRes = await GET(new Request("http://localhost/api/settings/notifications"));
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.data.preferences.emailDigest).toBe("weekly");

    const patchRes = await PATCH(
      new Request("http://localhost/api/settings/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clubInvite: false, emailDigest: "off" }),
      })
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.data.preferences.clubInvite).toBe(false);
    expect(patchJson.data.preferences.emailDigest).toBe("off");
  });
});
