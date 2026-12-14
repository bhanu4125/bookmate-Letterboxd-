import bcrypt from "bcryptjs";

/**
 * Password hashing utilities backed by bcrypt.
 *
 * Cost factor 12 ≈ 250ms per hash on modern hardware — high enough to make
 * offline cracking expensive without hurting login latency.
 */
export const BCRYPT_ROUNDS = 12;

/**
 * Pre-computed hash of a throwaway string, used to burn an equivalent amount
 * of CPU when an account is not found so response timing does not reveal
 * whether an email is registered.
 */
const TIMING_EQUALIZER_HASH =
  "$2b$12$qRioJ4N.gSIq6SBrVvPMNOUhECt4X.xqCW04HiZWulVJS61lbWhOm";

/** Hashes a plaintext password with a fresh salt. */
export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, BCRYPT_ROUNDS);
}

/**
 * Constant-time-ish verification of a plaintext password against a stored
 * hash. Returns `false` for malformed hashes instead of throwing.
 */
export async function verifyPassword(
  plaintext: string,
  storedHash: string,
): Promise<boolean> {
  try {
    return await bcrypt.compare(plaintext, storedHash);
  } catch {
    return false;
  }
}

/** Burns the same CPU as a real verification when no account matched. */
export async function equalizeTiming(plaintext: string): Promise<false> {
  await verifyPassword(plaintext, TIMING_EQUALIZER_HASH);
  return false;
}

/** True when the stored hash was produced with a weaker cost factor. */
export function needsRehash(storedHash: string): boolean {
  const match = /^\$2[aby]\$(\d{2})\$/.exec(storedHash);
  if (match === null) {
    return true;
  }
  const rounds = Number.parseInt(match[1] ?? "", 10);
  return Number.isNaN(rounds) || rounds < BCRYPT_ROUNDS;
}
