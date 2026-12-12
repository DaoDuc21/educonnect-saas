import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Hashes a plaintext password using scrypt with a 16-byte random salt.
 * Output format: `scrypt$<saltHex>$<hashHex>`
 */
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifies a plaintext password against a stored `scrypt$<salt>$<hash>` string
 * using constant-time comparison to prevent timing attacks.
 */
export function verifyPassword(plain: string, storedHash: string): boolean {
  if (!plain || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  try {
    const derivedBuf = scryptSync(plain, salt, 64);
    const originalBuf = Buffer.from(originalHex, 'hex');
    if (derivedBuf.length !== originalBuf.length) {
      return false;
    }
    return timingSafeEqual(derivedBuf, originalBuf);
  } catch {
    return false;
  }
}
