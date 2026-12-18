import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: {
    id: "64b7f0d2c2a4a1b8c3d4e5f6",
    username: "bhanu4125",
    name: "Bhanu",
    email: "bhanu@example.com",
    image: null,
  },
  signedIn: true,
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: async () => {
    if (!mocks.signedIn) {
      const { ApiError } = await import("@/lib/api");
      throw new ApiError("UNAUTHORIZED", "Sign in to continue");
    }
    return mocks.user;
  },
}));

vi.mock("@/lib/services/settingsService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/settingsService")
  >();
  const store = actual.createInMemorySettingsStore([
    {
      id: "64b7f0d2c2a4a1b8c3d4e5f6",
      username: "bhanu4125",
      name: "Bhanu",
      bio: "",
      image: null,
      favoriteGenres: [],
      favoriteBooks: [],
      privacy: {
        isPrivate: false,
        showDiary: true,
        showStats: true,
        showReviews: true,
        showNetwork: true,
      },
    },
  ]);
  return {
    ...actual,
    updateAvatarUrl: (userId: string, imageUrl: string | null) =>
      actual.updateAvatarUrl(userId, imageUrl, store),
  };
});

import { DELETE, POST } from "@/app/api/settings/avatar/route";
import {
  MAX_AVATAR_BYTES,
  detectImageMime,
  validateAvatarBytes,
} from "@/lib/services/mediaUpload";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

describe("avatar media validation & upload API", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("detects PNG and JPEG magic bytes and rejects spoofed payloads", () => {
    expect(detectImageMime(PNG_BYTES)).toBe("image/png");
    expect(detectImageMime(JPEG_BYTES)).toBe("image/jpeg");

    const svgSpoof = new TextEncoder().encode("<svg onload=alert(1)>");
    expect(() => validateAvatarBytes(svgSpoof, "image/png")).toThrow(
      /valid JPEG, PNG, or WebP/,
    );
    expect(() => validateAvatarBytes(new Uint8Array(0), "image/png")).toThrow(
      /cannot be empty/,
    );
    expect(() =>
      validateAvatarBytes(new Uint8Array(MAX_AVATAR_BYTES + 1), "image/png"),
    ).toThrow(/2 MB or smaller/);
  });

  it("uploads and deletes an avatar via /api/settings/avatar", async () => {
    const form = new FormData();
    form.append("file", new Blob([PNG_BYTES], { type: "image/png" }), "me.png");

    const postRes = await POST(
      new Request("https://bookmate.example/api/settings/avatar", {
        method: "POST",
        body: form,
      }),
    );
    expect(postRes.status).toBe(200);
    const postBody = (await postRes.json()) as {
      data: { image: string; mime: string };
    };
    expect(postBody.data.mime).toBe("image/png");
    expect(postBody.data.image).toMatch(/^data:image\/png;base64,/);

    const delRes = await DELETE();
    expect(delRes.status).toBe(200);
    const delBody = (await delRes.json()) as { data: { image: null } };
    expect(delBody.data.image).toBeNull();
  });
});
