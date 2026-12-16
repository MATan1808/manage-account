import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import initSqlJs from 'sql.js';
import { extractActiveEmailFromState } from '../electron/antigravityWatcher';
import { parseAntigravityQuotaResponse } from '../electron/antigravityQuota';
import { deserializeBundle, serializeBundle } from '../electron/bundleCrypto';
import { scanChromeProfiles } from '../electron/chromeProfiles';
import { AccountDatabase } from '../electron/db';
import { readAntigravityFrom9Router } from '../electron/nineRouterImport';
import { buildGoogleAuthUrl, generatePkcePair, parseCallbackUrl } from '../electron/oauthServer';

describe('AccountDatabase & Real-time Sync', () => {
  it('creates accounts, updates models dynamically when tier changes, and tracks active Antigravity account', async () => {
    const db = await AccountDatabase.create(':memory:');

    const acc = db.createAccount({
      email: 'tan@360.org.vn',
      displayName: 'Tân 360',
      planTier: 'free',
      billingType: 'free',
      assignedTo: 'Anh Tân'
    });

    const freeModels = acc.models.filter((m) => m.isAvailable).map((m) => m.modelId);
    expect(freeModels).toContain('gemini-4-hydrogen-medium');
    expect(freeModels).not.toContain('claude-opus-5-5-medium');

    // Upgrade real-time to Pro -> Claude Opus 5.5 & Sonnet 5.5 become available
    const upgraded = db.applyRealtimeSync(acc.id, {
      planTier: 'pro',
      billingType: 'paid',
      status: 'active'
    });
    const proModels = upgraded.models.filter((m) => m.isAvailable).map((m) => m.modelId);
    expect(proModels).toContain('claude-opus-5-5-medium');
    expect(proModels).toContain('orchestrator-gemini-4-neon-high');

    // Mark active on Antigravity
    const list = db.setAntigravityActiveEmail('tan@360.org.vn');
    expect(list.find((a) => a.id === acc.id)?.isActiveAntigravity).toBe(true);

    // Record usage for owner and another user
    db.recordUsage({
      accountId: acc.id,
      modelId: 'claude-opus-5-5-medium',
      tokensUsed: 1500,
      usedBy: 'Anh Tân',
      isOwner: true
    });
    const afterUsage = db.recordUsage({
      accountId: acc.id,
      modelId: 'claude-opus-5-5-medium',
      tokensUsed: 500,
      usedBy: 'Nhân viên A',
      isOwner: false
    });

    expect(afterUsage.tokensUsedByOwner).toBe(1500);
    expect(afterUsage.tokensUsedByOthers).toBe(500);

    const summary = db.getSummary();
    expect(summary.totalAccounts).toBe(1);
    expect(summary.activeAntigravityEmail).toBe('tan@360.org.vn');
    expect(summary.totalTokensOwner).toBe(1500);
    expect(summary.totalTokensOthers).toBe(500);

    db.close();
  });
});

describe('Bundle Export / Import Encryption', () => {
  it('serializes and deserializes encrypted .macc bundle with AES-256-GCM', async () => {
    const db = await AccountDatabase.create(':memory:');
    const acc = db.createAccount({
      email: 'ultra@360.org.vn',
      displayName: 'Ultra Acc',
      planTier: 'ultra',
      billingType: 'paid',
      assignedTo: 'Anh Tân',
      chromeProfileDir: 'Profile 3'
    });

    const plain = serializeBundle([{ account: acc, refreshToken: 'secret-ref' }]);
    const plainRestored = deserializeBundle(plain);
    expect(plainRestored.accounts[0].refreshToken).toBeUndefined();

    const encrypted = serializeBundle([{ account: acc, refreshToken: 'secret-ref', projectId: 'proj-1' }], 'secret-pass-123');
    expect(() => deserializeBundle(encrypted, 'wrong-pass')).toThrow();

    const restored = deserializeBundle(encrypted, 'secret-pass-123');
    expect(restored.accounts).toHaveLength(1);
    expect(restored.accounts[0].email).toBe('ultra@360.org.vn');
    expect(restored.accounts[0].chromeProfileDir).toBe('Profile 3');
    expect(restored.accounts[0].refreshToken).toBe('secret-ref');

    db.close();
  });
});

describe('Chrome Profile Scanner', () => {
  it('reads profiles from a Chrome Local State JSON file', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-test-'));
    fs.writeFileSync(
      path.join(tmpDir, 'Local State'),
      JSON.stringify({
        profile: {
          info_cache: {
            Default: { name: 'Tân Ma', user_name: 'tanma@gmail.com' },
            'Profile 1': { name: '4M Gemini', user_name: '4m@gmail.com' }
          }
        }
      })
    );

    const profiles = scanChromeProfiles(tmpDir);
    expect(profiles).toHaveLength(2);
    expect(profiles[0].name).toBe('4M Gemini');
    expect(profiles[1].userName).toBe('tanma@gmail.com');

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});

describe('OAuth2 PKCE Helpers (9Router-style flow)', () => {
  it('generates PKCE pair, builds Google Auth URL, and parses callback URL', () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    expect(codeVerifier.length).toBeGreaterThan(20);
    expect(codeChallenge.length).toBeGreaterThan(20);

    const authUrl = buildGoogleAuthUrl({
      clientId: 'test-client.apps.googleusercontent.com',
      redirectUri: 'http://127.0.0.1:20129/callback',
      state: 'abc123',
      codeChallenge
    });
    expect(authUrl).toContain('accounts.google.com/o/oauth2/v2/auth');
    expect(authUrl).toContain('code_challenge_method=S256');

    const parsed = parseCallbackUrl('http://127.0.0.1:20129/callback?code=4/0Axyz&state=abc123');
    expect(parsed.code).toBe('4/0Axyz');
    expect(parsed.state).toBe('abc123');
  });

  it('parses Antigravity retrieveUserQuotaSummary response into real Pro tier & 5h/weekly buckets', async () => {
    const quota = parseAntigravityQuotaResponse({
      groups: [
        {
          displayName: 'Claude',
          buckets: [
            { window: '5h', remainingFraction: 0.75, disabled: false, resetTime: '2026-12-14T15:00:00Z' },
            { window: 'weekly', remainingFraction: 0.5, disabled: false, resetTime: '2026-12-21T00:00:00Z' }
          ]
        },
        {
          displayName: 'Gemini',
          buckets: [
            { window: '5h', remainingFraction: 0.9, disabled: false, resetTime: '2026-12-14T15:00:00Z' },
            { window: 'weekly', remainingFraction: 0.8, disabled: false, resetTime: '2026-12-21T00:00:00Z' }
          ]
        }
      ]
    });

    expect(quota.planTier).toBe('pro');
    expect(quota.buckets).toHaveLength(4);

    const db = await AccountDatabase.create(':memory:');
    const acc = db.createAccount({ email: 'pro@360.org.vn', displayName: 'Pro User', billingType: 'free' });
    const updated = db.applyLiveQuotaBuckets(acc.id, quota);

    expect(updated.planTier).toBe('pro');
    expect(updated.billingType).toBe('free');
    const claudeModel = updated.models.find((m) => m.modelId === 'claude-opus-5-5-medium');
    expect(claudeModel?.isAvailable).toBe(true);
    expect(Math.round(((claudeModel!.quota5hLimit - claudeModel!.quota5hUsed) / claudeModel!.quota5hLimit) * 100)).toBe(75);
    db.close();
  });

  it('extracts active Antigravity email from app_storage.json', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'anti-storage-'));
    const storageFile = path.join(tmpDir, 'app_storage.json');
    fs.writeFileSync(
      storageFile,
      JSON.stringify({ 'agy.onboarding.lastLoginUsername': 'MineChat14@gmail.com' })
    );

    expect(extractActiveEmailFromState(storageFile)).toBe('minechat14@gmail.com');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('auto-records usage delta when quota drops and imports accounts from 9Router SQLite', async () => {
    const db = await AccountDatabase.create(':memory:');
    const acc = db.createAccount({ email: 'delta@360.org.vn', displayName: 'Delta', assignedTo: 'Anh Tân' });

    db.applyLiveQuotaBuckets(acc.id, {
      planTier: 'pro',
      buckets: [{ groupName: 'Gemini Models', window: '5h', remainingPercent: 100, disabled: false, resetTime: null }]
    });
    const afterDrop = db.applyLiveQuotaBuckets(acc.id, {
      planTier: 'pro',
      buckets: [{ groupName: 'Gemini Models', window: '5h', remainingPercent: 90, disabled: false, resetTime: null }]
    });

    expect(afterDrop.tokensUsedByOwner).toBe(300000);
    db.close();

    // Test reading mock 9Router SQLite
    const SQL = await initSqlJs();
    const mockDb = new SQL.Database();
    mockDb.run('CREATE TABLE providerConnections (provider TEXT, email TEXT, data TEXT)');
    mockDb.run(
      'INSERT INTO providerConnections VALUES (?, ?, ?)',
      ['antigravity', '9r@360.org.vn', JSON.stringify({ accessToken: 'tok1', refreshToken: 'ref1', projectId: 'p1' })]
    );
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), '9r-db-'));
    const sqlitePath = path.join(tmpDir, 'data.sqlite');
    fs.writeFileSync(sqlitePath, Buffer.from(mockDb.export()));
    mockDb.close();

    const imported = await readAntigravityFrom9Router(sqlitePath);
    expect(imported).toHaveLength(1);
    expect(imported[0].email).toBe('9r@360.org.vn');
    expect(imported[0].refreshToken).toBe('ref1');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('links Farm Owner and Member accounts automatically via applyDetectedFarmInfo', async () => {
    const db = await AccountDatabase.create(':memory:');
    const owner = db.createAccount({ email: 'owner@360.org.vn', displayName: 'Chủ Farm' });
    const member = db.createAccount({ email: 'mem1@360.org.vn', displayName: 'Member 1' });

    const updatedOwner = db.applyDetectedFarmInfo(owner.id, {
      farmRole: 'owner',
      farmOwnerEmail: 'owner@360.org.vn',
      farmMembers: [
        { email: 'mem1@360.org.vn', name: 'Member 1' },
        { email: 'mem2@gmail.com', name: 'External Member' }
      ]
    });

    expect(updatedOwner.farmRole).toBe('owner');
    expect(updatedOwner.farmMembers).toHaveLength(2);

    const updatedMember = db.getAccountById(member.id);
    expect(updatedMember?.farmRole).toBe('member');
    expect(updatedMember?.farmOwnerEmail).toBe('owner@360.org.vn');

    // Test Usage Analytics by day and model
    db.recordUsage({
      accountId: owner.id,
      modelId: 'Gemini Models',
      tokensUsed: 250000,
      usedBy: 'Anh Tân',
      isOwner: true
    });
    const analytics = db.getUsageAnalytics(7);
    expect(analytics.daily).toHaveLength(7);
    expect(analytics.todayTokens).toBe(250000);
    expect(analytics.tokens1d).toBe(250000);
    expect(analytics.tokens7d).toBe(250000);
    expect(analytics.tokens30d).toBe(250000);
    expect(analytics.cost1dUsd).toBeGreaterThan(0);
    expect(analytics.cost7dUsd).toBeGreaterThan(0);
    expect(analytics.cost30dUsd).toBeGreaterThan(0);
    expect(analytics.pricing.perModel?.length).toBe(6);
    expect(analytics.byModel[0].modelId).toBe('Gemini Models');
    expect(analytics.recentLogs).toHaveLength(1);

    db.close();
  });
});
