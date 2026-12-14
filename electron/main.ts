import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { AntigravityWatcher, extractActiveEmailFromState } from './antigravityWatcher';
import { deserializeBundle, serializeBundle } from './bundleCrypto';
import { openChromeProfile, scanChromeProfiles } from './chromeProfiles';
import { AccountDatabase } from './db';
import { loginAndExtractGoogleAccount, openAndSyncAccountSession } from './googleSession';
import { AccountRecord, CreateAccountInput, UpdateAccountInput } from './types';

let mainWindow: BrowserWindow | null = null;
let db: AccountDatabase;
let watcher: AntigravityWatcher | null = null;
let syncTimer: NodeJS.Timeout | null = null;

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

function evaluateRealtimeStatus(account: AccountRecord): AccountRecord {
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

  ipcMain.handle('accounts:update', (_e, input: UpdateAccountInput) => {
    const updated = db.updateAccount(input);
    broadcastAccounts();
    return updated;
  });

  ipcMain.handle('accounts:delete', (_e, id: string) => {
    db.deleteAccount(id);
    broadcastAccounts();
  });

  ipcMain.handle('accounts:syncOne', (_e, id: string) => {
    const existing = db.getAccountById(id);
    if (!existing) throw new Error('Account not found');
    const synced = evaluateRealtimeStatus(existing);
    broadcastAccounts();
    return synced;
  });

  ipcMain.handle('accounts:syncAll', () => {
    const all = db.getAllAccounts();
    const updated = all.map(evaluateRealtimeStatus);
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

    const buffer = serializeBundle(selected, payload.password);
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

    const existingEmails = new Set(db.getAllAccounts().map((a) => a.email.toLowerCase()));
    let importedCount = 0;
    let skippedCount = 0;

    for (const entry of bundle.accounts) {
      if (existingEmails.has(entry.email.toLowerCase())) {
        skippedCount++;
        continue;
      }
      db.createAccount({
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
  ipcMain.handle('anti:setActive', (_e, email: string | null) => {
    const updated = db.setAntigravityActiveEmail(email);
    broadcastAccounts();
    return updated;
  });
}

app.whenReady().then(async () => {
  const dbPath = path.join(app.getPath('userData'), 'manage_account.db');
  db = await AccountDatabase.create(dbPath, resolveSqlWasmPath());

  registerIpcHandlers();
  await createWindow();

  watcher = new AntigravityWatcher();
  watcher.start((email) => {
    if (email) {
      db.setAntigravityActiveEmail(email);
      broadcastAccounts();
    }
  });

  // Safe background sync every 90 seconds (rate-limited, no Google API spam)
  syncTimer = setInterval(() => {
    const all = db.getAllAccounts();
    all.forEach(evaluateRealtimeStatus);
    broadcastAccounts();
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
