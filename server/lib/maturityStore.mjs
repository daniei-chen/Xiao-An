import crypto from 'node:crypto';
import { sanitizeErrataPatchList } from '../../packages/core/dist/esm/index.js';

const ERRATA_META_KEY = 'site:errata_patches';
const DIAGNOSTICS_META_KEY = 'site:client_diagnostics';
const DIAGNOSTICS_RING_LIMIT = 100;

function parseJsonMeta(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return fallback;
  }
}

function scrubDiagnosticText(raw, maxLen = 240) {
  return String(raw ?? '')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/=]+/gi, 'Bearer [REDACTED]')
    .replace(/xiaoan_admin_session=[^\s;,'"]+/gi, 'xiaoan_admin_session=[REDACTED]')
    .replace(
      /(["']?(?:token|password|passwd|secret|syncKey|inviteCode)["']?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;'"&}]+)/gi,
      '$1[REDACTED]'
    )
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
    .replace(/\b1[3-9]\d{9}\b/g, '[PHONE]')
    .replace(/\b\d{17}[\dXx]\b/g, '[IDCARD]')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * 为 sqlite / json 双存储引擎提供轻量勘误补丁与脱敏诊断聚合能力（基于既有 meta 键值持久化，零破坏性迁移）。
 */
export function createMaturityStoreMethods(readMeta, writeMeta) {
  function readErrataState() {
    const parsed = parseJsonMeta(readMeta(ERRATA_META_KEY), null);
    const list = sanitizeErrataPatchList(parsed?.patches ?? []);
    const updatedAt = list.reduce(
      (max, item) => Math.max(max, Number(item.updatedAt || 0)),
      Number(parsed?.updatedAt || 0)
    );
    return { updatedAt, patches: list };
  }

  function writeErrataState(patches, updatedAt = Date.now()) {
    const clean = sanitizeErrataPatchList(patches);
    const next = { updatedAt, patches: clean };
    writeMeta(ERRATA_META_KEY, next);
    return next;
  }

  function readDiagnosticsList() {
    const parsed = parseJsonMeta(readMeta(DIAGNOSTICS_META_KEY), []);
    return Array.isArray(parsed) ? parsed.slice(0, DIAGNOSTICS_RING_LIMIT) : [];
  }

  return {
    getErrataPatches() {
      return readErrataState();
    },

    upsertErrataPatch(input, publishedBy = 'admin') {
      const now = Date.now();
      const questionId = String(input?.questionId ?? '').trim().slice(0, 100);
      const correctionNote = String(input?.correctionNote ?? '').trim().slice(0, 600);
      if (!questionId || !correctionNote) {
        return { ok: false, error: 'questionId 与 correctionNote 不能为空' };
      }
      const nextItem = {
        questionId,
        ...(input?.moduleTitle ? { moduleTitle: String(input.moduleTitle).trim().slice(0, 80) } : {}),
        correctionNote,
        ...(input?.updatedExplanation
          ? { updatedExplanation: String(input.updatedExplanation).trim().slice(0, 1200) }
          : {}),
        ...(input?.verifiedSource
          ? { verifiedSource: String(input.verifiedSource).trim().slice(0, 200) }
          : {}),
        updatedAt: now,
        publishedBy: String(publishedBy || 'admin').slice(0, 40),
      };
      const cur = readErrataState();
      const filtered = cur.patches.filter((item) => item.questionId !== questionId);
      const state = writeErrataState([nextItem, ...filtered], now);
      return { ok: true, item: nextItem, state };
    },

    deleteErrataPatch(questionId) {
      const key = String(questionId ?? '').trim();
      const cur = readErrataState();
      const next = cur.patches.filter((item) => item.questionId !== key);
      const removed = next.length < cur.patches.length;
      const state = removed ? writeErrataState(next, Date.now()) : cur;
      return { removed, state };
    },

    appendDiagnostic(input) {
      const now = Date.now();
      const recentRaw = Array.isArray(input?.recentErrors) ? input.recentErrors : [];
      const recentErrors = recentRaw.slice(-5).map((e) => ({
        scope: scrubDiagnosticText(e?.scope || 'global', 48) || 'global',
        message: scrubDiagnosticText(e?.message || 'unknown', 180) || 'unknown',
        at: Number.isFinite(Number(e?.at)) ? Number(e.at) : now,
      }));
      const entry = {
        id: `diag_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        appVersion: scrubDiagnosticText(input?.appVersion || 'unknown', 24) || 'unknown',
        versionCode: Number.isFinite(Number(input?.versionCode)) ? Number(input.versionCode) : null,
        platform: scrubDiagnosticText(input?.platform || 'web', 32) || 'web',
        viewport: scrubDiagnosticText(input?.viewport || 'unknown', 24) || 'unknown',
        scope: scrubDiagnosticText(input?.scope || 'app', 48) || 'app',
        errorMessage: scrubDiagnosticText(input?.errorMessage || 'manual_diagnostic', 240) || 'manual_diagnostic',
        syncStatus: scrubDiagnosticText(input?.syncStatus || 'idle', 24) || 'idle',
        stats: {
          records: Math.max(0, Math.trunc(Number(input?.stats?.records || 0))),
          mistakes: Math.max(0, Math.trunc(Number(input?.stats?.mistakes || 0))),
          cards: Math.max(0, Math.trunc(Number(input?.stats?.cards || 0))),
        },
        recentErrors,
        createdAt: Number.isFinite(Number(input?.createdAt)) ? Number(input.createdAt) : now,
        receivedAt: now,
      };
      const next = [entry, ...readDiagnosticsList()].slice(0, DIAGNOSTICS_RING_LIMIT);
      writeMeta(DIAGNOSTICS_META_KEY, next);
      return entry;
    },

    listDiagnostics(limit = 50) {
      const n = Number.isFinite(Number(limit)) ? Math.min(DIAGNOSTICS_RING_LIMIT, Math.max(1, Math.trunc(Number(limit)))) : 50;
      return readDiagnosticsList().slice(0, n);
    },

    summarizeDiagnostics(now = Date.now()) {
      const entries = readDiagnosticsList();
      const dayCutoff = now - 24 * 3600_000;
      const byVersion = {};
      const byScope = {};
      let last24h = 0;
      for (const item of entries) {
        const ts = Number(item?.receivedAt || item?.createdAt || 0);
        if (ts >= dayCutoff) last24h += 1;
        const ver = String(item?.appVersion || 'unknown');
        byVersion[ver] = (byVersion[ver] || 0) + 1;
        const scope = String(item?.scope || 'app');
        byScope[scope] = (byScope[scope] || 0) + 1;
      }
      return {
        total: entries.length,
        last24h,
        byVersion,
        byScope,
      };
    },
  };
}
