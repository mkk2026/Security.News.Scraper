import { timingSafeEqual, createHash } from 'crypto';

/**
 * Validates the API request using a Bearer token.
 * Compares the token against the API_SECRET_TOKEN environment variable
 * using a timing-safe comparison.
 */
export function validateApiRequest(req: Request): boolean {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }

  const token = authHeader.split(' ')[1];
  const secret = process.env.API_SECRET_TOKEN;

  if (!secret) {
    console.error('Security Warning: API_SECRET_TOKEN is not set in environment variables');
    return false;
  }

  try {
    // Hash both tokens to prevent timing attacks related to length checking.
    // crypto.timingSafeEqual requires buffers of the same length, but doing an early return
    // on length mismatch leaks the expected token's length. Hashing standardizes the length.
    const expectedHash = createHash('sha256').update(secret).digest();
    const providedHash = createHash('sha256').update(token).digest();

    return timingSafeEqual(providedHash, expectedHash);
  } catch (error) {
    console.error('Error validating API token:', error);
    return false;
  }
}
