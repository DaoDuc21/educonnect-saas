/**
 * EduConnect SaaS - Google Apps Script Drive Bridge Client (0-dependency, --jitless safe)
 * Location: src/lib/db/gdriveBridge.ts
 * Uses node:http / node:https instead of global fetch (undici) because iOS --jitless disables WebAssembly.
 */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';

export type BridgeAction =
  | 'ping'
  | 'read'
  | 'write'
  | 'list_backups'
  | 'create_backup'
  | 'restore_backup';

export interface BridgeConfig {
  url: string;
  secret: string;
}

export interface BridgeBackupItem {
  id: string;
  name: string;
  sizeBytes: number;
  updatedAt: string;
  createdAt?: string;
}

export interface BridgeResponseBase {
  ok: boolean;
  action?: BridgeAction;
  errorCode?: string;
  message?: string;
  serverRevision?: number;
}

export interface SignedBridgeEnvelope {
  action: BridgeAction;
  ts: number;
  nonce: string;
  payloadText: string;
  backupFileId?: string;
  force?: boolean;
  sig: string;
}

const MAX_CLOCK_SKEW_SEC = 300;
const MAX_REDIRECTS = 5;

export function getGDriveBridgeConfig(override?: Partial<BridgeConfig>): BridgeConfig | null {
  const url = (override?.url ?? process.env.GDRIVE_APPS_SCRIPT_URL ?? '').trim();
  const secret = (override?.secret ?? process.env.GDRIVE_SYNC_SECRET ?? '').trim();
  if (!url || !secret) {
    return null;
  }
  return { url, secret };
}

export function isGDriveConfigured(override?: Partial<BridgeConfig>): boolean {
  return getGDriveBridgeConfig(override) !== null;
}

export function computeBridgeHmac(
  action: string,
  ts: number,
  nonce: string,
  payloadText: string,
  secret: string
): string {
  const signingInput = `${action}.${ts}.${nonce}.${payloadText}`;
  return createHmac('sha256', secret).update(signingInput, 'utf8').digest('hex');
}

export function signBridgeRequest(
  action: BridgeAction,
  payloadText: string,
  secret: string,
  opts?: { ts?: number; nonce?: string; backupFileId?: string; force?: boolean }
): SignedBridgeEnvelope {
  const ts = opts?.ts ?? Math.floor(Date.now() / 1000);
  const nonce = opts?.nonce ?? randomBytes(16).toString('hex');
  const sig = computeBridgeHmac(action, ts, nonce, payloadText, secret);
  const envelope: SignedBridgeEnvelope = {
    action,
    ts,
    nonce,
    payloadText,
    sig,
  };
  if (opts?.backupFileId) envelope.backupFileId = opts.backupFileId;
  if (opts?.force) envelope.force = true;
  return envelope;
}

export function verifyBridgeSignature(
  params: { action: string; ts: number; nonce: string; payloadText: string; sig: string },
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000)
): { ok: boolean; errorCode?: string } {
  if (!params.action || !Number.isFinite(params.ts) || !params.nonce || !params.sig) {
    return { ok: false, errorCode: 'BAD_REQUEST' };
  }
  if (Math.abs(nowSec - params.ts) > MAX_CLOCK_SKEW_SEC) {
    return { ok: false, errorCode: 'TIMESTAMP_EXPIRED' };
  }
  const expected = computeBridgeHmac(
    params.action,
    params.ts,
    params.nonce,
    params.payloadText ?? '',
    secret
  );
  const sigBuf = Buffer.from(String(params.sig).toLowerCase(), 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, errorCode: 'UNAUTHORIZED' };
  }
  return { ok: true };
}

function isAllowedRedirectHost(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'script.google.com' ||
      host.endsWith('.googleusercontent.com') ||
      host === '127.0.0.1' ||
      host === 'localhost'
    );
  } catch {
    return false;
  }
}

function stripHtmlPreview(raw: string): string {
  return raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

interface NodeHttpResult {
  status: number;
  location?: string;
  text: string;
}

function nodeRequestOnce(params: {
  url: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs: number;
}): Promise<NodeHttpResult> {
  return new Promise((resolve, reject) => {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(params.url);
    } catch {
      reject(new Error(`APPS_SCRIPT_INVALID_URL: URL không hợp lệ (${params.url}).`));
      return;
    }

    const isHttps = parsedUrl.protocol === 'https:';
    const transport = isHttps ? https : http;
    const headers: Record<string, string> = { ...(params.headers || {}) };
    const bodyBuf =
      params.method === 'POST' && typeof params.body === 'string'
        ? Buffer.from(params.body, 'utf8')
        : null;

    if (bodyBuf) {
      headers['Content-Length'] = String(bodyBuf.length);
    }

    const req = transport.request(
      parsedUrl,
      {
        method: params.method,
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on('end', () => {
          const rawLocation = res.headers.location;
          const location = Array.isArray(rawLocation) ? rawLocation[0] : rawLocation;
          resolve({
            status: res.statusCode ?? 0,
            location,
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
        res.on('error', (err) => {
          reject(new Error(`APPS_SCRIPT_RESPONSE_ERROR: ${err.message}`));
        });
      }
    );

    req.setTimeout(Math.max(500, params.timeoutMs), () => {
      req.destroy(new Error(`APPS_SCRIPT_TIMEOUT: Hết thời gian chờ phản hồi (${params.timeoutMs}ms).`));
    });

    req.on('error', (err) => {
      reject(new Error(`APPS_SCRIPT_NETWORK_ERROR: ${err.message}`));
    });

    if (bodyBuf) {
      req.write(bodyBuf);
    }
    req.end();
  });
}

export async function callAppsScriptBridge<T extends BridgeResponseBase = BridgeResponseBase>(params: {
  action: BridgeAction;
  payloadText?: string;
  backupFileId?: string;
  force?: boolean;
  timeoutMs?: number;
  config?: Partial<BridgeConfig>;
}): Promise<T> {
  const cfg = getGDriveBridgeConfig(params.config);
  if (!cfg) {
    throw new Error('GDRIVE_NOT_CONFIGURED: Chưa cấu hình GDRIVE_APPS_SCRIPT_URL hoặc GDRIVE_SYNC_SECRET.');
  }

  let payloadText = params.payloadText ?? '';
  if (params.action === 'restore_backup' && !payloadText && params.backupFileId) {
    payloadText = JSON.stringify({ backupFileId: params.backupFileId });
  }

  const body = signBridgeRequest(params.action, payloadText, cfg.secret, {
    backupFileId: params.backupFileId,
    force: params.force,
  });

  const totalTimeoutMs = params.timeoutMs ?? (params.action === 'write' ? 15_000 : 8_000);
  const deadline = Date.now() + totalTimeoutMs;

  // Google Apps Script executes doPost() on the initial POST and returns HTTP 302
  // to a one-time googleusercontent.com URL that must be fetched via GET without body.
  let currentRes = await nodeRequestOnce({
    url: cfg.url,
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(body),
    timeoutMs: totalTimeoutMs,
  });

  let currentBaseUrl = cfg.url;
  let redirectCount = 0;

  while ([301, 302, 303, 307, 308].includes(currentRes.status)) {
    redirectCount += 1;
    if (redirectCount > MAX_REDIRECTS) {
      throw new Error('APPS_SCRIPT_TOO_MANY_REDIRECTS: Vượt quá số lần chuyển hướng tối đa.');
    }

    const location = currentRes.location;
    if (!location) {
      throw new Error(`APPS_SCRIPT_REDIRECT_ERROR: Nhận HTTP ${currentRes.status} nhưng thiếu header Location.`);
    }
    if (location.includes('accounts.google.com') || location.includes('ServiceLogin')) {
      throw new Error(
        'APPS_SCRIPT_AUTH_REQUIRED: Web App đang yêu cầu đăng nhập Google. Hãy Deploy lại với Execute as: Me và Who has access: Anyone.'
      );
    }

    const resolvedLocation = new URL(location, currentBaseUrl).toString();
    if (!isAllowedRedirectHost(resolvedLocation)) {
      throw new Error(`APPS_SCRIPT_UNSAFE_REDIRECT: Host chuyển hướng không hợp lệ (${resolvedLocation}).`);
    }

    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw new Error(`APPS_SCRIPT_TIMEOUT: Hết thời gian chờ chuyển hướng (${totalTimeoutMs}ms).`);
    }

    currentRes = await nodeRequestOnce({
      url: resolvedLocation,
      method: 'GET',
      timeoutMs: remainingMs,
    });
    currentBaseUrl = resolvedLocation;
  }

  if (currentRes.status < 200 || currentRes.status >= 300) {
    throw new Error(`APPS_SCRIPT_HTTP_${currentRes.status}: Máy chủ Google Apps Script trả về lỗi HTTP.`);
  }

  let parsed: T;
  try {
    parsed = JSON.parse(currentRes.text) as T;
  } catch {
    const snippet = stripHtmlPreview(currentRes.text);
    throw new Error(
      `APPS_SCRIPT_INVALID_JSON: Phản hồi không phải JSON hợp lệ (${snippet || 'empty response'}).`
    );
  }

  return parsed;
}
