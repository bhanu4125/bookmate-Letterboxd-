import { ApiError, handleApi, ok } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  encodeAvatarDataUrl,
  validateAvatarBytes,
} from "@/lib/services/mediaUpload";
import { updateAvatarUrl } from "@/lib/services/settingsService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("settings:avatar", user.id),
  );

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request must be multipart form data");
  }

  const file = formData.get("file");
  if (!(file instanceof Blob)) {
    throw new ApiError("BAD_REQUEST", "Missing avatar file field");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validated = validateAvatarBytes(bytes, file.type);
  const imageUrl = encodeAvatarDataUrl(bytes, validated.mime);
  const updated = await updateAvatarUrl(user.id, imageUrl);

  return ok(
    { image: updated.image, size: validated.size, mime: validated.mime },
    { headers: rateLimitHeaders(decision) },
  );
});

export const DELETE = handleApi(async () => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("settings:avatar", user.id),
  );
  const updated = await updateAvatarUrl(user.id, null);
  return ok({ image: updated.image }, { headers: rateLimitHeaders(decision) });
});
