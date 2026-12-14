import { created, handleApi, parseOrThrow, ApiError } from "@/lib/api";
import { registerMember, RegistrationError } from "@/lib/services/authService";
import { registerSchema } from "@/lib/validators";

/**
 * `POST /api/auth/register`
 *
 * Validates the payload against the shared registration schema, creates the
 * member with a bcrypt-hashed password, and returns the safe identity fields
 * the client needs to sign in immediately afterwards.
 *
 * Runs on the Node runtime: bcrypt and Mongoose are not edge-compatible.
 */

export const runtime = "nodejs";

export const POST = handleApi(async (request: Request) => {
  const payload: unknown = await request.json().catch(() => null);
  if (payload === null || typeof payload !== "object") {
    throw new ApiError("BAD_REQUEST", "A JSON body is required");
  }

  const input = parseOrThrow(registerSchema, payload);

  try {
    const user = await registerMember(input);
    return created({
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
    });
  } catch (error) {
    if (error instanceof RegistrationError) {
      throw new ApiError("CONFLICT", error.message, { field: error.field });
    }
    throw error;
  }
});
