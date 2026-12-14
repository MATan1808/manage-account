import fs from 'node:fs';
import path from 'node:path';
import { PlanTier } from './types';

function readLocal9RouterOAuth(): { clientId: string; clientSecret: string } {
  const candidates = [
    process.env.ANTIGRAVITY_9ROUTER_PATH || '',
    'F:\\BACKUP_LINUX\\9router\\9r-quota.py',
    path.join(process.env.USERPROFILE || process.env.HOME || '', '9router', '9r-quota.py')
  ].filter(Boolean);

  for (const p of candidates) {
    if (!fs.existsSync(p)) continue;
    try {
      const content = fs.readFileSync(p, 'utf-8');
      const idMatch = content.match(/CLIENT_ID_GOOGLE\s*=\s*["']([^"']+)["']/);
      const secMatch = content.match(/CLIENT_SECRET_GOOGLE\s*=\s*["']([^"']+)["']/);
      if (idMatch?.[1]) {
        return { clientId: idMatch[1], clientSecret: secMatch?.[1] || '' };
      }
    } catch {
      // Ignore unreadable file
    }
  }
  return {
    clientId: process.env.ANTIGRAVITY_CLIENT_ID || '',
    clientSecret: process.env.ANTIGRAVITY_CLIENT_SECRET || ''
  };
}

export function getDefaultAntigravityOAuth(): { clientId: string; clientSecret: string } {
  return readLocal9RouterOAuth();
}

export interface QuotaBucketSummary {
  groupName: string;
  window: '5h' | 'weekly';
  remainingPercent: number | null;
  disabled: boolean;
  resetTime: string | null;
}

export interface AntigravityQuotaResult {
  planTier: PlanTier;
  buckets: QuotaBucketSummary[];
}

interface RawQuotaResponse {
  groups?: Array<{
    displayName?: string;
    buckets?: Array<{
      window?: string;
      remainingFraction?: number;
      disabled?: boolean;
      resetTime?: string;
    }>;
  }>;
}

export async function refreshGoogleAccessToken(
  refreshToken: string,
  clientId?: string,
  clientSecret?: string
): Promise<string | null> {
  const defaults = getDefaultAntigravityOAuth();
  const body = new URLSearchParams({
    client_id: clientId || defaults.clientId,
    client_secret: clientSecret || defaults.clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token'
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { access_token?: string };
  return json.access_token ?? null;
}

export function parseAntigravityQuotaResponse(data: RawQuotaResponse): AntigravityQuotaResult {
  const buckets: QuotaBucketSummary[] = [];
  let hasProIndicator = false;

  for (const grp of data.groups ?? []) {
    const groupName = grp.displayName || 'Unknown';
    const lowerName = groupName.toLowerCase();

    for (const b of grp.buckets ?? []) {
      const win = (b.window || '').toLowerCase();
      if (win !== '5h' && win !== 'weekly') continue;

      const remainingPercent =
        typeof b.remainingFraction === 'number'
          ? Math.max(0, Math.min(100, Math.round(b.remainingFraction * 100)))
          : null;

      if ((lowerName.includes('claude') || lowerName.includes('argon')) && remainingPercent !== null) {
        hasProIndicator = true;
      }

      buckets.push({
        groupName,
        window: win,
        remainingPercent,
        disabled: Boolean(b.disabled),
        resetTime: b.resetTime ?? null
      });
    }
  }

  return {
    planTier: hasProIndicator ? 'pro' : 'free',
    buckets
  };
}

export async function fetchAntigravityQuotaSummary(params: {
  accessToken: string;
  refreshToken?: string;
  projectId?: string;
  clientId?: string;
  clientSecret?: string;
}): Promise<{ quota: AntigravityQuotaResult; newAccessToken?: string }> {
  const callApi = async (token: string) => {
    return fetch('https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'User-Agent': 'antigravity/hub/2.24.0 darwin/arm64',
        'Content-Type': 'application/json',
        'X-Client-Name': 'antigravity',
        'X-Client-Version': '2.24.0'
      },
      body: JSON.stringify(params.projectId ? { project: params.projectId } : {})
    });
  };

  let token = params.accessToken;
  let newAccessToken: string | undefined;
  let res = await callApi(token);

  if (res.status === 401 && params.refreshToken) {
    const defaults = getDefaultAntigravityOAuth();
    const refreshed = await refreshGoogleAccessToken(
      params.refreshToken,
      params.clientId || defaults.clientId,
      params.clientSecret || defaults.clientSecret
    );
    if (refreshed) {
      token = refreshed;
      newAccessToken = refreshed;
      res = await callApi(token);
    }
  }

  if (!res.ok) {
    throw new Error(`Antigravity Quota API HTTP ${res.status}`);
  }

  const raw = (await res.json()) as RawQuotaResponse;
  return {
    quota: parseAntigravityQuotaResponse(raw),
    newAccessToken
  };
}
