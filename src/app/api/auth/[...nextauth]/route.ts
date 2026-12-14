import { handlers } from "@/lib/auth";

/**
 * NextAuth v5 route handler.
 * Handles /api/auth/* (signin, signout, session, callback, csrf).
 */
export const { GET, POST } = handlers;
