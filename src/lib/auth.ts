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
    // Hash both the token and the secret to ensure they have the same length
    // before comparing them with timingSafeEqual. This prevents timing attacks
    // that could leak the length of the secret.
    const tokenBuffer = createHash('sha256').update(token).digest();
    const secretBuffer = createHash('sha256').update(secret).digest();

    return timingSafeEqual(tokenBuffer, secretBuffer);
  } catch (error) {
    console.error('Error validating API token:', error);
    return false;
  }
}
