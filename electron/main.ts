import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { AntigravityWatcher, extractActiveEmailFromState } from './antigravityWatcher';
import {
  fetchAntigravityQuotaSummary,
  getDefaultAntigravityOAuth
} from './antigravityQuota';
import { deserializeBundle, serializeBundle } from './bundleCrypto';
import { openChromeProfile, scanChromeProfiles } from './chromeProfiles';
import { AccountDatabase } from './db';
import {
  inspectGoogleFamily,
  loginAndExtractGoogleAccount,
  openAndSyncAccountSession
} from './googleSession';
import { getDefault9RouterDbPath, readAntigravityFrom9Router } from './nineRouterImport';
import { fetchLiveModelPricing } from './pricingService';
import {
  buildGoogleAuthUrl,
  exchangeCodeForUser,
  generatePkcePair,
  LocalOAuthCallbackServer,
  parseCallbackUrl
} from './oauthServer';
import { AccountRecord, CreateAccountInput, OAuthClientSettings, UpdateAccountInput } from './types';

let mainWindow: BrowserWindow | null = null;
let db: AccountDatabase;
let watcher: AntigravityWatcher | null = null;
let syncTimer: NodeJS.Timeout | null = null;
const oauthServer = new LocalOAuthCallbackServer();
let pendingOAuth: {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  state: string;
  codeVerifier: string;
  chromeProfileDir: string;
} | null = null;

function autoMatchChromeProfiles(): number {
  const profiles = scanChromeProfiles();
  if (profiles.length === 0) return 0;

  const byEmail = new Map<string, string>();
  for (const p of profiles) {
    if (p.userName && p.userName.includes('@')) {
      byEmail.set(p.userName.trim().toLowerCase(), p.profileDirName);
    }
  }

  let matched = 0;
  for (const acc of db.getAllAccounts()) {
    if (!acc.chromeProfileDir) {
      const foundDir = byEmail.get(acc.email.trim().toLowerCase());
      if (foundDir) {
        db.updateAccount({ id: acc.id, chromeProfileDir: foundDir });
        matched++;
      }
    }
  }
  return matched;
}

function broadcastAccounts(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('accounts:updated', db.getAllAccounts());
  }
}

function resolveSqlWasmPath(): string | undefined {
  const candidates = [
    path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'sql-wasm.wasm')
  ];
  return candidates.find((p) => fs.existsSync(p));
}

async function evaluateRealtimeStatus(account: AccountRecord): Promise<AccountRecord> {
  const tokens = db.getAccountTokens(account.id);
  if (tokens && (tokens.accessToken || tokens.refreshToken)) {
    try {
      const defaults = getDefaultAntigravityOAuth();
      const clientId = db.getSetting('oauth_client_id') || defaults.clientId;
      const clientSecret = db.getSetting('oauth_client_secret') || defaults.clientSecret;
      const { quota, newAccessToken } = await fetchAntigravityQuotaSummary({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        projectId: tokens.projectId,
        clientId,
        clientSecret
      });
      if (newAccessToken) {
        db.saveAccountTokens(account.id, { accessToken: newAccessToken });
      }
      return db.applyLiveQuotaBuckets(account.id, quota);
    } catch {
      // Fallback to local expiry check if offline or token needs reauth
    }
  }

  const now = Date.now();
  const isExpired =
    account.planExpiresAt !== null &&
    account.billingType === 'paid' &&
    new Date(account.planExpiresAt).getTime() < now;

  return db.applyRealtimeSync(account.id, {
    planTier: isExpired ? 'free' : account.planTier,
    billingType: isExpired ? 'free' : account.billingType,
    status: isExpired ? 'expired' : account.status
  });
}

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#09090b',
    title: 'Manage Account — Quản lý Tài khoản Google & Antigravity',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (!app.isPackaged && fs.existsSync(path.join(__dirname, '..', 'dist', 'index.html'))) {
    await mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else {
    await mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('accounts:list', () => db.getAllAccounts());
  ipcMain.handle('accounts:summary', () => db.getSummary());
  ipcMain.handle('usage:analytics', (_e, days?: number) => db.getUsageAnalytics(days ?? 14));
  ipcMain.handle('pricing:refresh', async () => {
    const live = await fetchLiveModelPricing();
    db.savePricingSnapshot(live);
    return live;
  });

  ipcMain.handle('accounts:create', (_e, input: CreateAccountInput) => {
    const created = db.createAccount(input);
    broadcastAccounts();
    return created;
  });

  ipcMain.handle('google:login', async () => {
    const result = await loginAndExtractGoogleAccount(mainWindow);
    if (!result) return null;

    const existing = db.getAllAccounts().find((a) => a.email.toLowerCase() === result.email.toLowerCase());
    if (existing) {
      db.updateAccount({
        id: existing.id,
        displayName: result.displayName,
        planTier: result.planTier,
        billingType: result.billingType,
        status: 'active'
      });
      broadcastAccounts();
      return result;
    }

    db.createAccount({
      email: result.email,
      displayName: result.displayName,
      planTier: result.planTier,
      billingType: result.billingType,
      sessionPartition: result.sessionPartition,
      assignedTo: 'Anh Tân'
    });
    broadcastAccounts();
    return result;
  });

  ipcMain.handle('google:openSession', async (_e, accountId: string) => {
    const existing = db.getAccountById(accountId);
    if (!existing) return null;
    const partition = existing.sessionPartition || `persist:google-${existing.id}`;
    const detected = await openAndSyncAccountSession(mainWindow, partition, existing.email);
    if (detected) {
      const updated = db.applyRealtimeSync(existing.id, {
        planTier: detected.planTier,
        billingType: detected.billingType,
        status: 'active'
      });
      broadcastAccounts();
      return updated;
    }
    return existing;
  });

  ipcMain.handle('google:inspectFamily', async (_e, accountId: string) => {
    const existing = db.getAccountById(accountId);
    if (!existing) return null;
    const partition = existing.sessionPartition || `persist:google-${existing.id}`;
    const detected = await inspectGoogleFamily(mainWindow, partition, existing.email);
    if (detected) {
      const updated = db.applyDetectedFarmInfo(existing.id, detected);
      broadcastAccounts();
      return updated;
    }
    return existing;
  });

  ipcMain.handle('accounts:update', (_e, input: UpdateAccountInput) => {
    const updated = db.updateAccount(input);
    broadcastAccounts();
    return updated;
  });

  ipcMain.handle('accounts:delete', (_e, id: string) => {
    db.deleteAccount(id);
    broadcastAccounts();
  });

  ipcMain.handle('accounts:syncOne', async (_e, id: string) => {
    const existing = db.getAccountById(id);
    if (!existing) throw new Error('Account not found');
    const synced = await evaluateRealtimeStatus(existing);
    broadcastAccounts();
    return synced;
  });

  ipcMain.handle('accounts:syncAll', async () => {
    autoMatchChromeProfiles();
    const all = db.getAllAccounts();
    const updated = await Promise.all(all.map((acc) => evaluateRealtimeStatus(acc)));
    broadcastAccounts();
    return updated;
  });

  ipcMain.handle(
    'accounts:recordUsage',
    (_e, payload: { accountId: string; modelId: string; tokensUsed: number; usedBy: string; isOwner: boolean }) => {
      const updated = db.recordUsage(payload);
      broadcastAccounts();
      return updated;
    }
  );

  ipcMain.handle('chrome:scan', () => scanChromeProfiles());
  ipcMain.handle('chrome:open', (_e, profileDir: string) => openChromeProfile(profileDir));
  ipcMain.handle('chrome:openUrl', (_e, url: string, profileDir?: string) =>
    openChromeProfile(profileDir || '', url)
  );

  ipcMain.handle('oauth:getSettings', (): OAuthClientSettings => {
    const defaults = getDefaultAntigravityOAuth();
    return {
      clientId: db.getSetting('oauth_client_id') || defaults.clientId,
      clientSecret: db.getSetting('oauth_client_secret') || defaults.clientSecret
    };
  });

  ipcMain.handle('oauth:saveSettings', (_e, settings: OAuthClientSettings) => {
    db.setSetting('oauth_client_id', settings.clientId.trim());
    db.setSetting('oauth_client_secret', settings.clientSecret.trim());
  });

  const completeOAuthWithCode = async (code: string): Promise<AccountRecord> => {
    if (!pendingOAuth) {
      throw new Error('Không có phiên OAuth nào đang chờ.');
    }
    const ctx = pendingOAuth;
    pendingOAuth = null;
    await oauthServer.stop();

    const user = await exchangeCodeForUser({
      code,
      clientId: ctx.clientId,
      clientSecret: ctx.clientSecret,
      redirectUri: ctx.redirectUri,
      codeVerifier: ctx.codeVerifier
    });

    const existing = db.getAllAccounts().find((a) => a.email.toLowerCase() === user.email.toLowerCase());
    let saved = existing
      ? db.updateAccount({
          id: existing.id,
          displayName: user.displayName,
          chromeProfileDir: ctx.chromeProfileDir || existing.chromeProfileDir,
          status: 'active'
        })
      : db.createAccount({
          email: user.email,
          displayName: user.displayName,
          planTier: 'free',
          billingType: 'free',
          chromeProfileDir: ctx.chromeProfileDir,
          assignedTo: 'Anh Tân'
        });

    db.saveAccountTokens(saved.id, {
      accessToken: user.accessToken,
      refreshToken: user.refreshToken,
      projectId: 'aicode-consumers'
    });

    try {
      const { quota } = await fetchAntigravityQuotaSummary({
        accessToken: user.accessToken,
        refreshToken: user.refreshToken,
        projectId: 'aicode-consumers',
        clientId: ctx.clientId,
        clientSecret: ctx.clientSecret
      });
      saved = db.applyLiveQuotaBuckets(saved.id, quota);
    } catch {
      // Keep created account even if quota endpoint is temporarily unreachable
    }

    broadcastAccounts();
    return saved;
  };

  ipcMain.handle('oauth:start', async (_e, chromeProfileDir?: string) => {
    const defaults = getDefaultAntigravityOAuth();
    const clientId = db.getSetting('oauth_client_id') || defaults.clientId;
    const clientSecret = db.getSetting('oauth_client_secret') || defaults.clientSecret;
    if (!clientId) {
      throw new Error('Chưa tìm thấy OAuth Client ID. Vui lòng nhập Client ID trong mục OAuth Config.');
    }

    const state = crypto.randomBytes(16).toString('hex');
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const { redirectUri } = await oauthServer.start(state, (code) => {
      void completeOAuthWithCode(code).then((acc) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('oauth:completed', acc);
        }
      });
    });

    const authUrl = buildGoogleAuthUrl({
      clientId,
      redirectUri,
      state,
      codeChallenge
    });

    pendingOAuth = {
      clientId,
      clientSecret,
      redirectUri,
      state,
      codeVerifier,
      chromeProfileDir: chromeProfileDir || ''
    };

    openChromeProfile(chromeProfileDir || '', authUrl);
    return { authUrl, redirectUri };
  });

  ipcMain.handle('oauth:submitCallback', async (_e, callbackUrl: string) => {
    const parsed = parseCallbackUrl(callbackUrl);
    return completeOAuthWithCode(parsed.code);
  });

  ipcMain.handle('oauth:cancel', async () => {
    pendingOAuth = null;
    await oauthServer.stop();
  });

  ipcMain.handle('bundle:export', async (_e, payload: { accountIds: string[]; password?: string }) => {
    const all = db.getAllAccounts();
    const selected =
      payload.accountIds.length > 0
        ? all.filter((a) => payload.accountIds.includes(a.id))
        : all;

    const result = await dialog.showSaveDialog({
      title: 'Xuất cấu hình tài khoản & Chrome Profile',
      defaultPath: `manage-account-backup-${new Date().toISOString().slice(0, 10)}.macc`,
      filters: [{ name: 'Manage Account Bundle', extensions: ['macc'] }]
    });

    if (result.canceled || !result.filePath) return null;

    const bundleItems = selected.map((acc) => {
      const tokens = db.getAccountTokens(acc.id);
      return {
        account: acc,
        refreshToken: tokens?.refreshToken || undefined,
        projectId: tokens?.projectId || undefined
      };
    });
    const buffer = serializeBundle(bundleItems, payload.password);
    fs.writeFileSync(result.filePath, buffer);
    return {
      filePath: result.filePath,
      accountCount: selected.length,
      encrypted: Boolean(payload.password && payload.password.trim().length > 0)
    };
  });

  ipcMain.handle('bundle:import', async (_e, payload: { password?: string }) => {
    const result = await dialog.showOpenDialog({
      title: 'Nhập cấu hình tài khoản & Chrome Profile',
      filters: [{ name: 'Manage Account Bundle', extensions: ['macc', 'json'] }],
      properties: ['openFile']
    });

    if (result.canceled || result.filePaths.length === 0) return null;

    const raw = fs.readFileSync(result.filePaths[0]);
    const bundle = deserializeBundle(raw, payload.password);

    let importedCount = 0;
    let skippedCount = 0;

    for (const entry of bundle.accounts) {
      const existing = db.getAllAccounts().find((a) => a.email.toLowerCase() === entry.email.toLowerCase());
      if (existing) {
        if (entry.refreshToken) {
          db.saveAccountTokens(existing.id, {
            accessToken: '',
            refreshToken: entry.refreshToken,
            projectId: entry.projectId || 'aicode-consumers'
          });
          await evaluateRealtimeStatus(existing);
        }
        skippedCount++;
        continue;
      }
      const created = db.createAccount({
        email: entry.email,
        displayName: entry.displayName,
        planTier: entry.planTier,
        billingType: entry.billingType,
        planStartAt: entry.planStartAt,
        planExpiresAt: entry.planExpiresAt,
        assignedTo: entry.assignedTo,
        chromeProfileDir: entry.chromeProfileDir,
        notes: entry.notes
      });
      if (entry.refreshToken) {
        db.saveAccountTokens(created.id, {
          accessToken: '',
          refreshToken: entry.refreshToken,
          projectId: entry.projectId || 'aicode-consumers'
        });
        await evaluateRealtimeStatus(created);
      }
      importedCount++;
    }

    broadcastAccounts();
    return {
      importedCount,
      skippedCount,
      warnings: bundle.dpapiNotice ? [bundle.dpapiNotice] : []
    };
  });

  ipcMain.handle('anti:getActive', () => extractActiveEmailFromState());
  ipcMain.handle('9router:import', async () => {
    const entries = await readAntigravityFrom9Router(getDefault9RouterDbPath(), resolveSqlWasmPath());
    let importedCount = 0;
    let updatedCount = 0;

    for (const entry of entries) {
      const existing = db.getAllAccounts().find((a) => a.email.toLowerCase() === entry.email);
      let target: AccountRecord;
      if (existing) {
        target = existing;
        updatedCount++;
      } else {
        target = db.createAccount({
          email: entry.email,
          displayName: entry.email.split('@')[0],
          planTier: 'free',
          billingType: 'free',
          assignedTo: 'Anh Tân'
        });
        importedCount++;
      }

      db.saveAccountTokens(target.id, {
        accessToken: entry.accessToken,
        refreshToken: entry.refreshToken,
        projectId: entry.projectId
      });
      await evaluateRealtimeStatus(target);
    }

    autoMatchChromeProfiles();
    broadcastAccounts();
    return { importedCount, updatedCount };
  });
  ipcMain.handle('anti:setActive', (_e, email: string | null) => {
    const updated = db.setAntigravityActiveEmail(email);
    broadcastAccounts();
    return updated;
  });
}

app.whenReady().then(async () => {
  const dbPath = path.join(app.getPath('userData'), 'manage_account.db');
  db = await AccountDatabase.create(dbPath, resolveSqlWasmPath());
  autoMatchChromeProfiles();

  registerIpcHandlers();
  await createWindow();

  watcher = new AntigravityWatcher();
  watcher.start((email) => {
    if (email) {
      db.setAntigravityActiveEmail(email);
      broadcastAccounts();
    }
  });

  // Fetch live model pricing once on startup in background
  void fetchLiveModelPricing()
    .then((live) => db.savePricingSnapshot(live))
    .catch(() => undefined);

  // Safe background sync every 90 seconds (rate-limited, no Google API spam)
  syncTimer = setInterval(() => {
    const all = db.getAllAccounts();
    void Promise.all(all.map((acc) => evaluateRealtimeStatus(acc))).then(() => {
      broadcastAccounts();
    });
  }, 90_000);
});

app.on('window-all-closed', () => {
  watcher?.stop();
  if (syncTimer) clearInterval(syncTimer);
  db?.close();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
