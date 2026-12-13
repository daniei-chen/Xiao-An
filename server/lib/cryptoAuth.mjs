import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { DEFAULT_PROFILE } from '../../packages/core/dist/esm/index.js';

const scryptAsync = promisify(crypto.scrypt);

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(String(password), String(salt), 64);
    const expected = Buffer.from(String(expectedHash), 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function hashPasswordAsync(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = await scryptAsync(String(password), salt, 64);
  return { salt, hash: Buffer.from(derived).toString('hex') };
}

export async function verifyPasswordAsync(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  try {
    const derived = Buffer.from(await scryptAsync(String(password), String(salt), 64));
    const expected = Buffer.from(String(expectedHash), 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// ===== 内测邀请码：8 位，去掉易混字符 0/O/1/I/L，展示与存储格式为 XXXX-XXXX =====
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function normalizeInviteCode(raw) {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (cleaned.length !== 8) return null;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
}

export function generateInviteCode() {
  let out = '';
  while (out.length < 8) {
    const byte = crypto.randomInt(0, 256);
    if (byte >= 248) continue;
    out += INVITE_ALPHABET[byte % INVITE_ALPHABET.length];
  }
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}

export function sanitizeUsername(raw) {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(cleaned)) return null;
  return cleaned;
}

export function sanitizeNickname(raw, fallback = DEFAULT_PROFILE.nickname) {
  const cleaned = String(raw ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 24);
  return cleaned || fallback;
}

export function sanitizeAvatarUrl(raw) {
  if (raw == null || raw === '') return undefined;
  const str = String(raw).trim();
  if (!str) return undefined;
  if (str.length > 360 * 1024) return null;
  if (/^https?:\/\/[^\s]{4,1024}$/i.test(str)) return str;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(str)) return str;
  return null;
}

export function sanitizeAvatarPreset(raw) {
  const allowed = ['bear-default', 'bear-scholar', 'bear-calm', 'bear-spark', 'bear-night', 'bear-lotus'];
  const s = String(raw || '').trim();
  return allowed.includes(s) ? s : 'bear-default';
}

export function publicUserView(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username || undefined,
    nickname: row.nickname || DEFAULT_PROFILE.nickname,
    avatarUrl: row.avatar_url || undefined,
    avatarPreset: row.avatar_preset || 'bear-default',
    authProvider: row.auth_provider || 'account',
    wechatBound: Boolean(row.wechat_openid),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function safeTokenEquals(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
