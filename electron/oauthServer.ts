import crypto from 'node:crypto';
import http from 'node:http';
import { URL } from 'node:url';

export interface OAuthStartInfo {
  authUrl: string;
  redirectUri: string;
  state: string;
  codeVerifier: string;
}

export interface OAuthTokenResult {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  email: string;
  displayName: string;
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());
  return { codeVerifier, codeChallenge };
}

export function buildGoogleAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set(
    'scope',
    'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile'
  );
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'select_account consent');
  url.searchParams.set('state', params.state);
  url.searchParams.set('code_challenge', params.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export function parseCallbackUrl(rawUrl: string): { code: string; state: string | null } {
  const parsed = new URL(rawUrl.trim());
  const error = parsed.searchParams.get('error');
  if (error) {
    throw new Error(`Google từ chối xác thực: ${error}`);
  }
  const code = parsed.searchParams.get('code');
  if (!code) {
    throw new Error('Không tìm thấy mã code trong Callback URL.');
  }
  return {
    code,
    state: parsed.searchParams.get('state')
  };
}

export async function exchangeCodeForUser(params: {
  code: string;
  clientId: string;
  clientSecret?: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<OAuthTokenResult> {
  const body = new URLSearchParams({
    code: params.code,
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    grant_type: 'authorization_code',
    code_verifier: params.codeVerifier
  });
  if (params.clientSecret && params.clientSecret.trim()) {
    body.set('client_secret', params.clientSecret.trim());
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || tokenJson.error || 'Đổi token Google thất bại.');
  }

  const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` }
  });
  const userJson = (await userRes.json()) as {
    email?: string;
    name?: string;
  };

  if (!userRes.ok || !userJson.email) {
    throw new Error('Không lấy được email từ Google UserInfo.');
  }

  return {
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token,
    expiresIn: tokenJson.expires_in ?? 3600,
    email: userJson.email.toLowerCase(),
    displayName: userJson.name || userJson.email
  };
}

export class LocalOAuthCallbackServer {
  private server: http.Server | null = null;

  async start(
    expectedState: string,
    onCode: (code: string) => void
  ): Promise<{ port: number; redirectUri: string }> {
    await this.stop();

    return new Promise((resolve, reject) => {
      const server = http.createServer((req, res) => {
        try {
          const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
          if (reqUrl.pathname !== '/callback') {
            res.writeHead(404);
            res.end('Not found');
            return;
          }

          const error = reqUrl.searchParams.get('error');
          const code = reqUrl.searchParams.get('code');
          const state = reqUrl.searchParams.get('state');

          if (error || !code || (state && state !== expectedState)) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end('<h3>Xác thực thất bại hoặc sai state. Bạn có thể đóng tab này.</h3>');
            return;
          }

          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            '<div style="font-family:sans-serif;padding:24px;background:#09090b;color:#f4f4f5;">' +
              '<h2>Kết nối thành công!</h2>' +
              '<p>Bạn có thể đóng tab trình duyệt này và quay lại ứng dụng <b>Manage Account</b>.</p>' +
            '</div>'
          );
          onCode(code);
        } catch {
          res.writeHead(400);
          res.end('Bad request');
        }
      });

      server.on('error', reject);
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (!addr || typeof addr === 'string') {
          reject(new Error('Không mở được cổng callback cục bộ.'));
          return;
        }
        this.server = server;
        resolve({
          port: addr.port,
          redirectUri: `http://127.0.0.1:${addr.port}/callback`
        });
      });
    });
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
}
