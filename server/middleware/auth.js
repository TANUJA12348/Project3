import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-only-saferoute-change-in-production';
}

export function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.saferoute_token) {
    return req.cookies.saferoute_token;
  }
  return null;
}

export async function requireAdmin(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.sub) {
      return res.status(401).json({ error: 'Invalid authentication session.' });
    }

    const user = await User.findById(decoded.sub).select('name email role verifiedAt');
    if (!user) {
      return res.status(401).json({ error: 'Authentication session is no longer valid.' });
    }

    if (!['admin', 'moderator'].includes(user.role)) {
      return res.status(403).json({ error: 'Administrator privileges are required.' });
    }

    req.adminUser = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
}

export async function attachOptionalAdmin(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded && decoded.sub) {
      const user = await User.findById(decoded.sub).select('name email role verifiedAt');
      if (user && ['admin', 'moderator'].includes(user.role)) {
        req.adminUser = user;
      }
    }
  } catch {
    // Ignore invalid optional tokens on public endpoints
  }
  return next();
}
