import { verifySupabaseToken } from '../utils/verifyToken.js';

/**
 * Socket.io middleware that verifies the Supabase JWT sent during handshake.
 */
export async function verifySocketJwt(socket, next) {
  try {
    const authToken = socket.handshake.auth?.token;
    const headerToken = socket.handshake.headers?.authorization?.startsWith('Bearer ')
      ? socket.handshake.headers.authorization.slice(7).trim()
      : null;

    const token = authToken || headerToken;
    if (!token) {
      return next(new Error('Unauthorized: missing token'));
    }

    socket.user = await verifySupabaseToken(token);
    return next();
  } catch (err) {
    return next(new Error(`Unauthorized: ${err.message}`));
  }
}
