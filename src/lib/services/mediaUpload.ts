import { ApiError } from "@/lib/api";

/**
 * Avatar media validation & encoding helpers.
 *
 * Inspects actual magic bytes rather than trusting browser MIME headers,
 * blocking SVG/HTML/script uploads and enforcing a strict 2 MB ceiling.
 */

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export type AllowedAvatarMime = "image/jpeg" | "image/png" | "image/webp";

export const ALLOWED_AVATAR_MIMES: readonly AllowedAvatarMime[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export interface ValidatedAvatar {
  mime: AllowedAvatarMime;
  extension: "jpg" | "png" | "webp";
  size: number;
}

/** Detects image format from magic bytes, returning null if unrecognized. */
export function detectImageMime(bytes: Uint8Array): AllowedAvatarMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

const EXT_BY_MIME: Record<AllowedAvatarMime, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Validates avatar byte payload against size and magic-byte constraints. */
export function validateAvatarBytes(
  bytes: Uint8Array,
  claimedMime?: string,
): ValidatedAvatar {
  if (bytes.byteLength === 0) {
    throw new ApiError("BAD_REQUEST", "Avatar image cannot be empty");
  }
  if (bytes.byteLength > MAX_AVATAR_BYTES) {
    throw new ApiError("BAD_REQUEST", "Avatar image must be 2 MB or smaller");
  }
  if (
    claimedMime &&
    claimedMime !== "" &&
    !ALLOWED_AVATAR_MIMES.includes(claimedMime as AllowedAvatarMime)
  ) {
    throw new ApiError(
      "BAD_REQUEST",
      "Only JPEG, PNG, and WebP images are supported",
    );
  }
  const detected = detectImageMime(bytes);
  if (!detected) {
    throw new ApiError(
      "BAD_REQUEST",
      "File content does not match a valid JPEG, PNG, or WebP image",
    );
  }
  return {
    mime: detected,
    extension: EXT_BY_MIME[detected],
    size: bytes.byteLength,
  };
}

/** Encodes validated image bytes into a portable data URL. */
export function encodeAvatarDataUrl(
  bytes: Uint8Array,
  mime: AllowedAvatarMime,
): string {
  const base64 = Buffer.from(bytes).toString("base64");
  return `data:${mime};base64,${base64}`;
}
