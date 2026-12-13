import crypto from 'node:crypto';
import { hashToken } from './cryptoAuth.mjs';

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.apk': 'application/vnd.android.package-archive',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'text/xml; charset=utf-8',
};

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DEFAULT_RATE_LIMITS = {
  loginPerIp: { max: 20, windowMs: 10 * 60_000 },
  loginPerAccount: { max: 8, windowMs: 15 * 60_000 },
  registerPerIp: { max: 10, windowMs: 60 * 60_000 },
  feedbackPerIp: { max: 30, windowMs: 60 * 60_000 },
  diagnosticsPerIp: { max: 30, windowMs: 60 * 60_000 },
  syncPerIp: { max: 120, windowMs: 60_000 },
  syncPerUser: { max: 60, windowMs: 60_000 },
  authSensitivePerUser: { max: 10, windowMs: 15 * 60_000 },
};

export const ADMIN_SESSION_TTL_MS = 8 * 3600_000;
export const ADMIN_SESSION_COOKIE = 'xiaoan_admin_session';

export function createAdminSessionStore(backingStore = null) {
  const sessions = new Map();
  const prune = (now) => {
    for (const [k, s] of sessions) {
      if (s.expiresAt <= now) sessions.delete(k);
    }
  };
  return {
    create(username) {
      const now = Date.now();
      const token = crypto.randomBytes(32).toString('base64url');
      const tokenHash = hashToken(token);
      const expiresAt = now + ADMIN_SESSION_TTL_MS;
      if (backingStore?.createAdminSession) {
        backingStore.createAdminSession(tokenHash, username, now, expiresAt);
      } else {
        prune(now);
        sessions.set(tokenHash, { username, createdAt: now, expiresAt });
      }
      return { token, expiresAt };
    },
    resolve(token) {
      if (!token) return null;
      const key = hashToken(token);
      if (backingStore?.resolveAdminSession) {
        return backingStore.resolveAdminSession(key, Date.now());
      }
      const s = sessions.get(key);
      if (!s) return null;
      if (s.expiresAt <= Date.now()) {
        sessions.delete(key);
        return null;
      }
      return s;
    },
    revoke(token) {
      if (!token) return;
      const key = hashToken(token);
      if (backingStore?.revokeAdminSession) {
        backingStore.revokeAdminSession(key);
      } else {
        sessions.delete(key);
      }
    },
    size() {
      const now = Date.now();
      if (backingStore?.countAdminSessions) {
        return backingStore.countAdminSessions(now);
      }
      prune(now);
      return sessions.size;
    },
  };
}

export function readCookie(req, name) {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

export function isHttpsRequest(req) {
  return (
    String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' ||
    Boolean(req.socket && req.socket.encrypted)
  );
}

export function createRateLimiter() {
  const buckets = new Map();
  function prune(now) {
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  }
  return {
    check(key, maxHits, windowMs) {
      const now = Date.now();
      if (buckets.size > 4096) prune(now);
      const entry = buckets.get(key);
      if (!entry || entry.resetAt <= now) {
        buckets.set(key, { hits: 1, resetAt: now + windowMs });
        return { allowed: true, remaining: maxHits - 1, retryAfterSec: 0 };
      }
      entry.hits += 1;
      if (entry.hits > maxHits) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        };
      }
      return { allowed: true, remaining: maxHits - entry.hits, retryAfterSec: 0 };
    },
    peek(key, maxHits) {
      const now = Date.now();
      const entry = buckets.get(key);
      if (!entry || entry.resetAt <= now) return { locked: false, retryAfterSec: 0 };
      if (entry.hits >= maxHits) {
        return { locked: true, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
      }
      return { locked: false, retryAfterSec: 0 };
    },
    reset(key) {
      buckets.delete(key);
    },
    size() {
      return buckets.size;
    },
  };
}

const TRUSTED_PROXY_ADDRS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export function getClientIp(req) {
  const remoteAddr = req.socket?.remoteAddress || 'unknown';
  if (TRUSTED_PROXY_ADDRS.has(remoteAddr)) {
    const realIp = String(req.headers['x-real-ip'] || '').trim();
    if (realIp) return realIp;
    const forwarded = String(req.headers['x-forwarded-for'] || '')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (forwarded.length > 0) return forwarded[forwarded.length - 1];
  }
  return remoteAddr;
}

export function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding, X-Sync-Key, X-Admin-Token, Authorization, X-App-Version, X-App-Version-Code',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}
