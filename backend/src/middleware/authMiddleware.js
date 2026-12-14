import { verifySupabaseToken } from '../utils/verifyToken.js';

/**
 * Express middleware that validates `Authorization: Bearer <token>`
 * and attaches the authenticated profile (with role) to `req.user`.
 */
export async function verifySupabaseJwt(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: 'Missing bearer token' });
    }

    req.user = await verifySupabaseToken(token);
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Unauthorized', error: err.message });
  }
}

/**
 * Express middleware that restricts access to specific user roles.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden: insufficient role permissions' });
    }
    return next();
  };
}
