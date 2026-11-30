import crypto from 'node:crypto';
import { db } from './db.js';

export const ROLE_PERMISSIONS = {
  owner: ['read', 'annotate', 'reply', 'react', 'ingest', 'resolve', 'manage_library', 'host_circle'],
  reader: ['read', 'annotate', 'reply', 'react', 'ingest', 'host_circle'],
  reviewer: ['read', 'annotate', 'reply', 'react', 'resolve'],
  guest: ['read']
};

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    email: user.email,
    role: user.role,
    avatar_color: user.avatar_color,
    permissions: ROLE_PERMISSIONS[user.role] || ['read'],
    created_at: user.created_at
  };
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  return token;
}

export function authenticateRequest(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (token) {
    const row = db
      .prepare(
        `SELECT u.* FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token);

    if (row) {
      req.user = sanitizeUser(row);
      req.token = token;
      return next();
    }
  }

  // Fallback to default owner for zero-config initial load if no token is sent yet,
  // or require explicit auth on protected routes if desired. Here we attach null if no valid token,
  // and let endpoints or demo-switch issue tokens cleanly.
  req.user = null;
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: requires role ${allowedRoles.join(' or ')}. Active role is '${req.user.role}'.`
      });
    }
    next();
  };
}
