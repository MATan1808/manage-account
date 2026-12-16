import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { Database } from 'sql.js';
import { v4 as uuidv4 } from 'uuid';
import { AntigravityQuotaResult } from './antigravityQuota';
import { ANTIGRAVITY_MODEL_CATALOG, isModelAvailableForTier } from './catalog';
import { estimateTokensCostUsd, FALLBACK_PRICING_2026, PricingSnapshot } from './pricingService';
import {
  AccountModel,
  AccountRecord,
  AccountStatus,
  BillingType,
  CreateAccountInput,
  DailyUsagePoint,
  DashboardSummary,
  FarmMemberInfo,
  FarmRole,
  ModelUsagePoint,
  PlanTier,
  RecentUsageItem,
  UpdateAccountInput,
  UsageAnalytics
} from './types';

export class AccountDatabase {
  private db: Database;
  private dbPath: string;

  private constructor(db: Database, dbPath: string) {
    this.db = db;
    this.dbPath = dbPath;
    this.createSchema();
  }

  static async create(dbPath: string, wasmPath?: string): Promise<AccountDatabase> {
    const SQL = await initSqlJs(
      wasmPath
        ? { locateFile: () => wasmPath }
        : undefined
    );

    let db: Database;
    if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
    } else {
      db = new SQL.Database();
    }

    const instance = new AccountDatabase(db, dbPath);
    instance.ensureMigrations();
    instance.persist();
    return instance;
  }

  private ensureMigrations(): void {
    const cols = this.queryAll<{ name: string }>('PRAGMA table_info(accounts)');
    if (!cols.some((c) => c.name === 'session_partition')) {
      this.db.run("ALTER TABLE accounts ADD COLUMN session_partition TEXT NOT NULL DEFAULT ''");
    }
    if (!cols.some((c) => c.name === 'access_token')) {
      this.db.run("ALTER TABLE accounts ADD COLUMN access_token TEXT NOT NULL DEFAULT ''");
    }
    if (!cols.some((c) => c.name === 'refresh_token')) {
      this.db.run("ALTER TABLE accounts ADD COLUMN refresh_token TEXT NOT NULL DEFAULT ''");
    }
    if (!cols.some((c) => c.name === 'project_id')) {
      this.db.run("ALTER TABLE accounts ADD COLUMN project_id TEXT NOT NULL DEFAULT 'aicode-consumers'");
    }
    if (!cols.some((c) => c.name === 'quota_buckets')) {
      this.db.run("ALTER TABLE accounts ADD COLUMN quota_buckets TEXT NOT NULL DEFAULT '[]'");
    }
    if (!cols.some((c) => c.name === 'farm_role')) {
      this.db.run("ALTER TABLE accounts ADD COLUMN farm_role TEXT NOT NULL DEFAULT 'none'");
    }
    if (!cols.some((c) => c.name === 'farm_owner_email')) {
      this.db.run('ALTER TABLE accounts ADD COLUMN farm_owner_email TEXT');
    }
    if (!cols.some((c) => c.name === 'farm_members')) {
      this.db.run("ALTER TABLE accounts ADD COLUMN farm_members TEXT NOT NULL DEFAULT '[]'");
    }
  }

  private createSchema(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        display_name TEXT NOT NULL,
        plan_tier TEXT NOT NULL DEFAULT 'free',
        billing_type TEXT NOT NULL DEFAULT 'free',
        plan_start_at TEXT,
        plan_expires_at TEXT,
        is_active_antigravity INTEGER NOT NULL DEFAULT 0,
        assigned_to TEXT NOT NULL DEFAULT 'Anh Tân',
        chrome_profile_dir TEXT NOT NULL DEFAULT '',
        session_partition TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        notes TEXT NOT NULL DEFAULT '',
        last_synced_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS account_models (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        model_id TEXT NOT NULL,
        model_name TEXT NOT NULL,
        is_available INTEGER NOT NULL DEFAULT 0,
        quota_5h_used REAL NOT NULL DEFAULT 0,
        quota_5h_limit REAL NOT NULL DEFAULT 0,
        quota_5h_reset_at TEXT,
        quota_1w_used REAL NOT NULL DEFAULT 0,
        quota_1w_limit REAL NOT NULL DEFAULT 0,
        quota_1w_reset_at TEXT,
        updated_at TEXT NOT NULL,
        UNIQUE(account_id, model_id)
      );

      CREATE TABLE IF NOT EXISTS usage_logs (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        model_id TEXT NOT NULL,
        tokens_used INTEGER NOT NULL,
        used_by TEXT NOT NULL,
        is_owner INTEGER NOT NULL DEFAULT 1,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  }

  persist(): void {
    if (this.dbPath === ':memory:') return;
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const data = this.db.export();
    fs.writeFileSync(this.dbPath, Buffer.from(data));
  }

  close(): void {
    this.persist();
    this.db.close();
  }

  private queryAll<T = Record<string, unknown>>(sql: string, params: (string | number | null)[] = []): T[] {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    stmt.free();
    return rows;
  }

  private queryOne<T = Record<string, unknown>>(sql: string, params: (string | number | null)[] = []): T | null {
    const rows = this.queryAll<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  private syncModelsForTier(accountId: string, tier: PlanTier): void {
    const now = new Date();
    const nowIso = now.toISOString();
    const reset5h = new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString();
    const reset1w = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

    for (const def of ANTIGRAVITY_MODEL_CATALOG) {
      const available = isModelAvailableForTier(def, tier) ? 1 : 0;
      const limit5h = def.quota5hLimitByTier[tier];
      const limit1w = def.quota1wLimitByTier[tier];

      const existing = this.queryOne<{ id: string }>(
        'SELECT id FROM account_models WHERE account_id = ? AND model_id = ?',
        [accountId, def.modelId]
      );

      if (existing) {
        this.db.run(
          `UPDATE account_models
           SET model_name = ?, is_available = ?, quota_5h_limit = ?, quota_1w_limit = ?,
               quota_5h_reset_at = COALESCE(quota_5h_reset_at, ?),
               quota_1w_reset_at = COALESCE(quota_1w_reset_at, ?),
               updated_at = ?
           WHERE id = ?`,
          [def.modelName, available, limit5h, limit1w, reset5h, reset1w, nowIso, existing.id]
        );
      } else {
        this.db.run(
          `INSERT INTO account_models (
            id, account_id, model_id, model_name, is_available,
            quota_5h_used, quota_5h_limit, quota_5h_reset_at,
            quota_1w_used, quota_1w_limit, quota_1w_reset_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 0, ?, ?, ?)`,
          [uuidv4(), accountId, def.modelId, def.modelName, available, limit5h, reset5h, limit1w, reset1w, nowIso]
        );
      }
    }
  }

  createAccount(input: CreateAccountInput): AccountRecord {
    const nowIso = new Date().toISOString();
    const id = uuidv4();
    const tier: PlanTier = input.planTier ?? 'free';
    const billing: BillingType = input.billingType ?? (tier === 'free' ? 'free' : 'paid');

    this.db.run(
      `INSERT INTO accounts (
        id, email, display_name, plan_tier, billing_type,
        plan_start_at, plan_expires_at, is_active_antigravity,
        assigned_to, chrome_profile_dir, session_partition, status, notes,
        last_synced_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'active', ?, ?, ?, ?)`,
      [
        id,
        input.email.trim().toLowerCase(),
        input.displayName.trim() || input.email.trim(),
        tier,
        billing,
        input.planStartAt ?? nowIso,
        input.planExpiresAt ?? null,
        input.assignedTo?.trim() || 'Anh Tân',
        input.chromeProfileDir?.trim() || '',
        input.sessionPartition?.trim() || `persist:google-${id}`,
        input.notes?.trim() || '',
        nowIso,
        nowIso,
        nowIso
      ]
    );

    this.syncModelsForTier(id, tier);
    this.persist();
    return this.getAccountById(id)!;
  }

  updateAccount(input: UpdateAccountInput): AccountRecord {
    const existing = this.getAccountById(input.id);
    if (!existing) {
      throw new Error(`Account not found: ${input.id}`);
    }

    const nowIso = new Date().toISOString();
    const nextTier = input.planTier ?? existing.planTier;
    const nextBilling = input.billingType ?? existing.billingType;
    const nextFarmRole = input.farmRole ?? existing.farmRole;
    const nextFarmOwner =
      input.farmOwnerEmail !== undefined ? input.farmOwnerEmail : existing.farmOwnerEmail;
    const nextFarmMembers =
      input.farmMembers !== undefined ? input.farmMembers : existing.farmMembers;

    this.db.run(
      `UPDATE accounts SET
        display_name = ?,
        plan_tier = ?,
        billing_type = ?,
        plan_start_at = ?,
        plan_expires_at = ?,
        assigned_to = ?,
        chrome_profile_dir = ?,
        farm_role = ?,
        farm_owner_email = ?,
        farm_members = ?,
        status = ?,
        notes = ?,
        is_active_antigravity = ?,
        updated_at = ?
      WHERE id = ?`,
      [
        input.displayName ?? existing.displayName,
        nextTier,
        nextBilling,
        input.planStartAt !== undefined ? input.planStartAt : existing.planStartAt,
        input.planExpiresAt !== undefined ? input.planExpiresAt : existing.planExpiresAt,
        input.assignedTo ?? existing.assignedTo,
        input.chromeProfileDir ?? existing.chromeProfileDir,
        nextFarmRole,
        nextFarmOwner ? nextFarmOwner.trim().toLowerCase() : null,
        JSON.stringify(nextFarmMembers),
        input.status ?? existing.status,
        input.notes ?? existing.notes,
        input.isActiveAntigravity !== undefined ? (input.isActiveAntigravity ? 1 : 0) : (existing.isActiveAntigravity ? 1 : 0),
        nowIso,
        input.id
      ]
    );

    if (input.planTier && input.planTier !== existing.planTier) {
      this.syncModelsForTier(input.id, nextTier);
    }

    this.persist();
    return this.getAccountById(input.id)!;
  }

  applyDetectedFarmInfo(
    accountId: string,
    payload: { farmRole: FarmRole; farmOwnerEmail: string | null; farmMembers: FarmMemberInfo[] }
  ): AccountRecord {
    const ownerAcc = this.getAccountById(accountId);
    if (!ownerAcc) throw new Error(`Account not found: ${accountId}`);

    const nowIso = new Date().toISOString();
    this.db.run(
      `UPDATE accounts SET
        farm_role = ?,
        farm_owner_email = ?,
        farm_members = ?,
        updated_at = ?
      WHERE id = ?`,
      [
        payload.farmRole,
        payload.farmOwnerEmail ? payload.farmOwnerEmail.trim().toLowerCase() : null,
        JSON.stringify(payload.farmMembers),
        nowIso,
        accountId
      ]
    );

    // Auto-link any existing member accounts in DB to this Farm Owner
    if (payload.farmRole === 'owner' && payload.farmMembers.length > 0) {
      for (const m of payload.farmMembers) {
        const memEmail = m.email.trim().toLowerCase();
        if (memEmail && memEmail !== ownerAcc.email.toLowerCase()) {
          this.db.run(
            `UPDATE accounts SET farm_role = 'member', farm_owner_email = ?, updated_at = ? WHERE LOWER(email) = ?`,
            [ownerAcc.email.toLowerCase(), nowIso, memEmail]
          );
        }
      }
    }

    this.persist();
    return this.getAccountById(accountId)!;
  }

  saveAccountTokens(
    accountId: string,
    tokens: { accessToken: string; refreshToken?: string; projectId?: string }
  ): void {
    const nowIso = new Date().toISOString();
    this.db.run(
      `UPDATE accounts SET
        access_token = ?,
        refresh_token = COALESCE(NULLIF(?, ''), refresh_token),
        project_id = COALESCE(NULLIF(?, ''), project_id),
        updated_at = ?
      WHERE id = ?`,
      [tokens.accessToken, tokens.refreshToken || '', tokens.projectId || '', nowIso, accountId]
    );
    this.persist();
  }

  getAccountTokens(accountId: string): { accessToken: string; refreshToken: string; projectId: string } | null {
    const row = this.queryOne<{ access_token: string; refresh_token: string; project_id: string }>(
      'SELECT access_token, refresh_token, project_id FROM accounts WHERE id = ?',
      [accountId]
    );
    if (!row) return null;
    return {
      accessToken: row.access_token || '',
      refreshToken: row.refresh_token || '',
      projectId: row.project_id || 'aicode-consumers'
    };
  }

  applyLiveQuotaBuckets(accountId: string, quota: AntigravityQuotaResult): AccountRecord {
    const nowIso = new Date().toISOString();
    const existing = this.getAccountById(accountId);
    const prevBuckets = existing?.quotaBuckets ?? [];

    this.db.run(
      `UPDATE accounts SET
        plan_tier = ?,
        status = 'active',
        quota_buckets = ?,
        last_synced_at = ?,
        updated_at = ?
      WHERE id = ?`,
      [quota.planTier, JSON.stringify(quota.buckets), nowIso, nowIso, accountId]
    );

    this.syncModelsForTier(accountId, quota.planTier);

    // Record automatic usage delta when quota percentage drops
    if (existing && prevBuckets.length > 0) {
      const assigned = existing.assignedTo || 'Anh Tân';
      const isOwner = assigned.toLowerCase().includes('tân') || assigned.toLowerCase().includes('tan');
      for (const nextB of quota.buckets) {
        if (nextB.remainingPercent === null) continue;
        const prevB = prevBuckets.find(
          (p) => p.groupName === nextB.groupName && p.window === nextB.window
        );
        if (prevB && prevB.remainingPercent !== null && prevB.remainingPercent > nextB.remainingPercent) {
          const deltaPct = prevB.remainingPercent - nextB.remainingPercent;
          const isClaude = nextB.groupName.toLowerCase().includes('claude');
          const baseLimit = isClaude ? 1_200_000 : 3_000_000;
          const estimatedTokens = Math.round((deltaPct / 100) * baseLimit);
          if (estimatedTokens > 0) {
            this.db.run(
              `INSERT INTO usage_logs (id, account_id, model_id, tokens_used, used_by, is_owner, recorded_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [uuidv4(), accountId, nextB.groupName, estimatedTokens, assigned, isOwner ? 1 : 0, nowIso]
            );
          }
        }
      }
    }

    const findBucket = (keyword: string, win: '5h' | 'weekly') =>
      quota.buckets.find((b) => b.groupName.toLowerCase().includes(keyword) && b.window === win);

    const g5h = findBucket('gemini', '5h');
    const gw = findBucket('gemini', 'weekly');
    const c5h = findBucket('claude', '5h');
    const cw = findBucket('claude', 'weekly');

    const models = this.queryAll<{ id: string; model_id: string; quota_5h_limit: number; quota_1w_limit: number }>(
      'SELECT id, model_id, quota_5h_limit, quota_1w_limit FROM account_models WHERE account_id = ?',
      [accountId]
    );

    for (const m of models) {
      const isClaude = m.model_id.includes('claude');
      const b5h = isClaude ? c5h : g5h;
      const bw = isClaude ? cw : gw;

      const used5h =
        b5h && b5h.remainingPercent !== null
          ? Math.round(((100 - b5h.remainingPercent) / 100) * m.quota_5h_limit)
          : 0;
      const used1w =
        bw && bw.remainingPercent !== null
          ? Math.round(((100 - bw.remainingPercent) / 100) * m.quota_1w_limit)
          : 0;

      this.db.run(
        `UPDATE account_models SET
          quota_5h_used = ?,
          quota_1w_used = ?,
          quota_5h_reset_at = COALESCE(?, quota_5h_reset_at),
          quota_1w_reset_at = COALESCE(?, quota_1w_reset_at),
          updated_at = ?
        WHERE id = ?`,
        [used5h, used1w, b5h?.resetTime ?? null, bw?.resetTime ?? null, nowIso, m.id]
      );
    }

    this.persist();
    return this.getAccountById(accountId)!;
  }

  applyRealtimeSync(
    accountId: string,
    payload: {
      planTier: PlanTier;
      billingType: BillingType;
      status: AccountStatus;
      planExpiresAt?: string | null;
    }
  ): AccountRecord {
    const existing = this.getAccountById(accountId);
    if (!existing) throw new Error(`Account not found: ${accountId}`);

    const nowIso = new Date().toISOString();
    this.db.run(
      `UPDATE accounts SET
        plan_tier = ?,
        billing_type = ?,
        status = ?,
        plan_expires_at = COALESCE(?, plan_expires_at),
        last_synced_at = ?,
        updated_at = ?
      WHERE id = ?`,
      [
        payload.planTier,
        payload.billingType,
        payload.status,
        payload.planExpiresAt ?? null,
        nowIso,
        nowIso,
        accountId
      ]
    );

    this.syncModelsForTier(accountId, payload.planTier);
    this.persist();
    return this.getAccountById(accountId)!;
  }

  setAntigravityActiveEmail(email: string | null): AccountRecord[] {
    const normalized = email ? email.trim().toLowerCase() : null;
    const nowIso = new Date().toISOString();

    this.db.run('UPDATE accounts SET is_active_antigravity = 0, updated_at = ?', [nowIso]);
    if (normalized) {
      this.db.run(
        'UPDATE accounts SET is_active_antigravity = 1, updated_at = ? WHERE LOWER(email) = ?',
        [nowIso, normalized]
      );
    }
    this.persist();
    return this.getAllAccounts();
  }

  recordUsage(payload: {
    accountId: string;
    modelId: string;
    tokensUsed: number;
    usedBy: string;
    isOwner: boolean;
  }): AccountRecord {
    const nowIso = new Date().toISOString();
    this.db.run(
      `INSERT INTO usage_logs (id, account_id, model_id, tokens_used, used_by, is_owner, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), payload.accountId, payload.modelId, payload.tokensUsed, payload.usedBy, payload.isOwner ? 1 : 0, nowIso]
    );

    this.db.run(
      `UPDATE account_models
       SET quota_5h_used = quota_5h_used + ?,
           quota_1w_used = quota_1w_used + ?,
           updated_at = ?
       WHERE account_id = ? AND model_id = ?`,
      [payload.tokensUsed, payload.tokensUsed, nowIso, payload.accountId, payload.modelId]
    );

    this.persist();
    return this.getAccountById(payload.accountId)!;
  }

  deleteAccount(id: string): void {
    this.db.run('DELETE FROM usage_logs WHERE account_id = ?', [id]);
    this.db.run('DELETE FROM account_models WHERE account_id = ?', [id]);
    this.db.run('DELETE FROM accounts WHERE id = ?', [id]);
    this.persist();
  }

  private mapAccountRow(row: Record<string, unknown>): AccountRecord {
    const id = String(row.id);
    const modelRows = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM account_models WHERE account_id = ? ORDER BY is_available DESC, model_name ASC',
      [id]
    );

    const models: AccountModel[] = modelRows.map((m) => ({
      id: String(m.id),
      accountId: String(m.account_id),
      modelId: String(m.model_id),
      modelName: String(m.model_name),
      isAvailable: Number(m.is_available) === 1,
      quota5hUsed: Number(m.quota_5h_used),
      quota5hLimit: Number(m.quota_5h_limit),
      quota5hResetAt: m.quota_5h_reset_at ? String(m.quota_5h_reset_at) : null,
      quota1wUsed: Number(m.quota_1w_used),
      quota1wLimit: Number(m.quota_1w_limit),
      quota1wResetAt: m.quota_1w_reset_at ? String(m.quota_1w_reset_at) : null,
      updatedAt: String(m.updated_at)
    }));

    const usageAgg = this.queryOne<{ owner_tokens: number | null; other_tokens: number | null }>(
      `SELECT
        SUM(CASE WHEN is_owner = 1 THEN tokens_used ELSE 0 END) AS owner_tokens,
        SUM(CASE WHEN is_owner = 0 THEN tokens_used ELSE 0 END) AS other_tokens
       FROM usage_logs WHERE account_id = ?`,
      [id]
    );

    let quotaBuckets: AccountRecord['quotaBuckets'] = [];
    try {
      if (row.quota_buckets) {
        quotaBuckets = JSON.parse(String(row.quota_buckets)) as AccountRecord['quotaBuckets'];
      }
    } catch {
      quotaBuckets = [];
    }

    let farmMembers: FarmMemberInfo[] = [];
    try {
      if (row.farm_members) {
        farmMembers = JSON.parse(String(row.farm_members)) as FarmMemberInfo[];
      }
    } catch {
      farmMembers = [];
    }

    return {
      id,
      email: String(row.email),
      displayName: String(row.display_name),
      planTier: String(row.plan_tier) as PlanTier,
      billingType: String(row.billing_type) as BillingType,
      planStartAt: row.plan_start_at ? String(row.plan_start_at) : null,
      planExpiresAt: row.plan_expires_at ? String(row.plan_expires_at) : null,
      isActiveAntigravity: Number(row.is_active_antigravity) === 1,
      assignedTo: String(row.assigned_to),
      chromeProfileDir: String(row.chrome_profile_dir),
      sessionPartition: String(row.session_partition || ''),
      status: String(row.status) as AccountStatus,
      notes: String(row.notes),
      lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      models,
      quotaBuckets,
      farmRole: (row.farm_role ? String(row.farm_role) : 'none') as FarmRole,
      farmOwnerEmail: row.farm_owner_email ? String(row.farm_owner_email) : null,
      farmMembers,
      tokensUsedByOwner: Number(usageAgg?.owner_tokens ?? 0),
      tokensUsedByOthers: Number(usageAgg?.other_tokens ?? 0)
    };
  }

  getAccountById(id: string): AccountRecord | null {
    const row = this.queryOne<Record<string, unknown>>('SELECT * FROM accounts WHERE id = ?', [id]);
    return row ? this.mapAccountRow(row) : null;
  }

  getAllAccounts(): AccountRecord[] {
    const rows = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM accounts ORDER BY is_active_antigravity DESC, updated_at DESC'
    );
    return rows.map((r) => this.mapAccountRow(r));
  }

  getSetting(key: string): string | null {
    const row = this.queryOne<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [key]);
    return row ? row.value : null;
  }

  setSetting(key: string, value: string): void {
    this.db.run(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value]
    );
    this.persist();
  }

  getSummary(): DashboardSummary {
    const accounts = this.getAllAccounts();
    const activeAnti = accounts.find((a) => a.isActiveAntigravity);

    const activeWithQuota5h = accounts.filter((a) =>
      a.status === 'active' &&
      a.models.some((m) => m.isAvailable && m.quota5hLimit > 0 && m.quota5hUsed < m.quota5hLimit)
    ).length;

    const activeWithQuota1w = accounts.filter((a) =>
      a.status === 'active' &&
      a.models.some((m) => m.isAvailable && m.quota1wLimit > 0 && m.quota1wUsed < m.quota1wLimit)
    ).length;

    return {
      totalAccounts: accounts.length,
      activeWithQuota5h,
      activeWithQuota1w,
      activeAntigravityEmail: activeAnti?.email ?? null,
      totalTokensOwner: accounts.reduce((sum, a) => sum + a.tokensUsedByOwner, 0),
      totalTokensOthers: accounts.reduce((sum, a) => sum + a.tokensUsedByOthers, 0)
    };
  }

  getPricingSnapshot(): PricingSnapshot {
    const raw = this.getSetting('model_pricing_cache');
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as PricingSnapshot;
        if (!parsed.perModel || parsed.perModel.length === 0) {
          parsed.perModel = FALLBACK_PRICING_2026.perModel;
        }
        return parsed;
      } catch {
        // Fallback below
      }
    }
    return FALLBACK_PRICING_2026;
  }

  savePricingSnapshot(snapshot: PricingSnapshot): void {
    this.setSetting('model_pricing_cache', JSON.stringify(snapshot));
  }

  getUsageAnalytics(days = 14): UsageAnalytics {
    const pricing = this.getPricingSnapshot();
    const safeDays = Math.max(1, Math.min(90, days));
    const toLocalDateKey = (dt: Date) => {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    const now = new Date();
    const start30 = new Date(now);
    start30.setDate(start30.getDate() - 29);
    start30.setHours(0, 0, 0, 0);

    const startPeriod = new Date(now);
    startPeriod.setDate(startPeriod.getDate() - (safeDays - 1));
    startPeriod.setHours(0, 0, 0, 0);

    const queryStart = (safeDays > 30 ? startPeriod : start30).toISOString();

    const dailyMap = new Map<string, DailyUsagePoint>();
    for (let i = 0; i < safeDays; i++) {
      const d = new Date(startPeriod);
      d.setDate(startPeriod.getDate() + i);
      const key = toLocalDateKey(d);
      dailyMap.set(key, { date: key, ownerTokens: 0, othersTokens: 0, totalTokens: 0, costUsd: 0 });
    }

    // Fetch raw logs in window so cost per model is exact
    const rawLogs = this.queryAll<{
      account_id: string;
      model_id: string;
      tokens_used: number;
      is_owner: number;
      day: string;
    }>(
      `SELECT
        account_id,
        model_id,
        tokens_used,
        is_owner,
        strftime('%Y-%m-%d', recorded_at, 'localtime') AS day
       FROM usage_logs
       WHERE recorded_at >= ?`,
      [queryStart]
    );

    const todayKey = toLocalDateKey(now);
    const d7Start = new Date(now);
    d7Start.setDate(d7Start.getDate() - 6);
    const d7Key = toLocalDateKey(d7Start);
    const d30Key = toLocalDateKey(start30);
    const periodKey = toLocalDateKey(startPeriod);

    let tokens1d = 0;
    let tokens7d = 0;
    let tokens30d = 0;
    let cost1dUsd = 0;
    let cost7dUsd = 0;
    let cost30dUsd = 0;

    const modelAgg = new Map<string, { tokens: number; cost: number }>();

    for (const r of rawLogs) {
      const tokens = Number(r.tokens_used ?? 0);
      const cost = estimateTokensCostUsd(String(r.model_id), tokens, pricing);
      const day = String(r.day);

      if (day === todayKey) {
        tokens1d += tokens;
        cost1dUsd += cost;
      }
      if (day >= d7Key) {
        tokens7d += tokens;
        cost7dUsd += cost;
      }
      if (day >= d30Key) {
        tokens30d += tokens;
        cost30dUsd += cost;
      }

      if (day >= periodKey) {
        const cur = modelAgg.get(String(r.model_id)) ?? { tokens: 0, cost: 0 };
        cur.tokens += tokens;
        cur.cost += cost;
        modelAgg.set(String(r.model_id), cur);
      }

      const dp = dailyMap.get(day);
      if (dp) {
        if (Number(r.is_owner) === 1) {
          dp.ownerTokens += tokens;
        } else {
          dp.othersTokens += tokens;
        }
        dp.totalTokens += tokens;
        dp.costUsd += cost;
      }
    }

    // All-time cost per account
    const allLogsForAcc = this.queryAll<{ account_id: string; model_id: string; tokens_used: number }>(
      'SELECT account_id, model_id, tokens_used FROM usage_logs'
    );
    const accountCostsUsd: Record<string, number> = {};
    for (const r of allLogsForAcc) {
      const accId = String(r.account_id);
      const cost = estimateTokensCostUsd(String(r.model_id), Number(r.tokens_used ?? 0), pricing);
      accountCostsUsd[accId] = (accountCostsUsd[accId] ?? 0) + cost;
    }

    const daily = Array.from(dailyMap.values());
    const periodTotalTokens = daily.reduce((s, d) => s + d.totalTokens, 0);
    const periodCostUsd = daily.reduce((s, d) => s + d.costUsd, 0);

    const byModel: ModelUsagePoint[] = Array.from(modelAgg.entries())
      .map(([modelId, agg]) => ({ modelId, tokensUsed: agg.tokens, costUsd: agg.cost }))
      .sort((a, b) => b.tokensUsed - a.tokensUsed);

    const logRows = this.queryAll<{
      id: string;
      account_id: string;
      email: string;
      display_name: string;
      model_id: string;
      tokens_used: number;
      used_by: string;
      is_owner: number;
      recorded_at: string;
    }>(
      `SELECT l.id, l.account_id, a.email, a.display_name, l.model_id, l.tokens_used, l.used_by, l.is_owner, l.recorded_at
       FROM usage_logs l
       JOIN accounts a ON a.id = l.account_id
       ORDER BY l.recorded_at DESC
       LIMIT 30`
    );

    const recentLogs: RecentUsageItem[] = logRows.map((r) => ({
      id: String(r.id),
      accountId: String(r.account_id),
      email: String(r.email),
      displayName: String(r.display_name),
      modelId: String(r.model_id),
      tokensUsed: Number(r.tokens_used),
      usedBy: String(r.used_by),
      isOwner: Number(r.is_owner) === 1,
      recordedAt: String(r.recorded_at)
    }));

    return {
      days: safeDays,
      todayTokens: tokens1d,
      tokens1d,
      tokens7d,
      tokens30d,
      cost1dUsd,
      cost7dUsd,
      cost30dUsd,
      periodTotalTokens,
      periodCostUsd,
      pricing,
      accountCostsUsd,
      daily,
      byModel,
      recentLogs
    };
  }
}
