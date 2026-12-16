export type PlanTier = 'free' | 'plus' | 'pro' | 'ultra';
export type BillingType = 'free' | 'paid';
export type AccountStatus = 'active' | 'needs_reauth' | 'revoked' | 'expired';
export type FarmRole = 'none' | 'owner' | 'member';

export interface FarmMemberInfo {
  email: string;
  name: string;
}

export interface AccountModel {
  id: string;
  accountId: string;
  modelId: string;
  modelName: string;
  isAvailable: boolean;
  quota5hUsed: number;
  quota5hLimit: number;
  quota5hResetAt: string | null;
  quota1wUsed: number;
  quota1wLimit: number;
  quota1wResetAt: string | null;
  updatedAt: string;
}

export interface QuotaBucket {
  groupName: string;
  window: string;
  remainingPercent: number | null;
  disabled: boolean;
  resetTime: string | null;
}

export interface AccountRecord {
  id: string;
  email: string;
  displayName: string;
  planTier: PlanTier;
  billingType: BillingType;
  planStartAt: string | null;
  planExpiresAt: string | null;
  isActiveAntigravity: boolean;
  assignedTo: string;
  chromeProfileDir: string;
  sessionPartition: string;
  status: AccountStatus;
  notes: string;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
  models: AccountModel[];
  quotaBuckets: QuotaBucket[];
  farmRole: FarmRole;
  farmOwnerEmail: string | null;
  farmMembers: FarmMemberInfo[];
  tokensUsedByOwner: number;
  tokensUsedByOthers: number;
}

export interface UsageLogRecord {
  id: string;
  accountId: string;
  modelId: string;
  tokensUsed: number;
  usedBy: string;
  isOwner: boolean;
  recordedAt: string;
}

export interface CreateAccountInput {
  email: string;
  displayName: string;
  planTier?: PlanTier;
  billingType?: BillingType;
  planStartAt?: string | null;
  planExpiresAt?: string | null;
  assignedTo?: string;
  chromeProfileDir?: string;
  sessionPartition?: string;
  farmRole?: FarmRole;
  farmOwnerEmail?: string | null;
  notes?: string;
}

export interface UpdateAccountInput {
  id: string;
  displayName?: string;
  planTier?: PlanTier;
  billingType?: BillingType;
  planStartAt?: string | null;
  planExpiresAt?: string | null;
  assignedTo?: string;
  chromeProfileDir?: string;
  farmRole?: FarmRole;
  farmOwnerEmail?: string | null;
  farmMembers?: FarmMemberInfo[];
  status?: AccountStatus;
  notes?: string;
  isActiveAntigravity?: boolean;
}

export interface ChromeProfileInfo {
  profileDirName: string;
  fullPath: string;
  name: string;
  userName: string;
}

export interface ExportBundleResult {
  filePath: string;
  accountCount: number;
  encrypted: boolean;
}

export interface ImportBundleResult {
  importedCount: number;
  skippedCount: number;
  warnings: string[];
}

export interface DashboardSummary {
  totalAccounts: number;
  activeWithQuota5h: number;
  activeWithQuota1w: number;
  activeAntigravityEmail: string | null;
  totalTokensOwner: number;
  totalTokensOthers: number;
}

export interface OAuthClientSettings {
  clientId: string;
  clientSecret: string;
}

export interface OAuthFlowSession {
  authUrl: string;
  redirectUri: string;
}

export interface GoogleLoginResult {
  email: string;
  displayName: string;
  planTier: PlanTier;
  billingType: BillingType;
  sessionPartition: string;
}

export interface DailyUsagePoint {
  date: string;
  ownerTokens: number;
  othersTokens: number;
  totalTokens: number;
  costUsd: number;
}

export interface ModelUsagePoint {
  modelId: string;
  tokensUsed: number;
  costUsd: number;
}

export interface ModelPricingRateInfo {
  modelKey: string;
  label: string;
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
  blendedPerMillionUsd: number;
  source: string;
}

export interface PricingSnapshotInfo {
  updatedAt: string;
  source: string;
  isLive: boolean;
  rates: Record<string, ModelPricingRateInfo>;
  perModel?: ModelPricingRateInfo[];
}

export interface RecentUsageItem {
  id: string;
  accountId: string;
  email: string;
  displayName: string;
  modelId: string;
  tokensUsed: number;
  usedBy: string;
  isOwner: boolean;
  recordedAt: string;
}

export interface UsageAnalytics {
  days: number;
  todayTokens: number;
  tokens1d: number;
  tokens7d: number;
  tokens30d: number;
  cost1dUsd: number;
  cost7dUsd: number;
  cost30dUsd: number;
  periodTotalTokens: number;
  periodCostUsd: number;
  pricing: PricingSnapshotInfo;
  accountCostsUsd: Record<string, number>;
  daily: DailyUsagePoint[];
  byModel: ModelUsagePoint[];
  recentLogs: RecentUsageItem[];
}

export interface ManageAccountApi {
  getAccounts: () => Promise<AccountRecord[]>;
  getSummary: () => Promise<DashboardSummary>;
  getUsageAnalytics: (days?: number) => Promise<UsageAnalytics>;
  refreshPricing: () => Promise<PricingSnapshotInfo>;
  createAccount: (input: CreateAccountInput) => Promise<AccountRecord>;
  loginWithGoogle: () => Promise<GoogleLoginResult | null>;
  openGoogleSession: (accountId: string) => Promise<AccountRecord | null>;
  inspectGoogleFamily: (accountId: string) => Promise<AccountRecord | null>;
  getOAuthSettings: () => Promise<OAuthClientSettings>;
  saveOAuthSettings: (settings: OAuthClientSettings) => Promise<void>;
  startOAuthConnect: (chromeProfileDir?: string) => Promise<OAuthFlowSession>;
  submitOAuthCallbackUrl: (callbackUrl: string) => Promise<AccountRecord>;
  cancelOAuthConnect: () => Promise<void>;
  onOAuthCompleted: (cb: (account: AccountRecord) => void) => () => void;
  openUrlInChrome: (url: string, profileDir?: string) => Promise<{ ok: boolean; message?: string }>;
  updateAccount: (input: UpdateAccountInput) => Promise<AccountRecord>;
  deleteAccount: (id: string) => Promise<void>;
  syncAccountNow: (id: string) => Promise<AccountRecord>;
  syncAllAccounts: () => Promise<AccountRecord[]>;
  recordUsage: (payload: {
    accountId: string;
    modelId: string;
    tokensUsed: number;
    usedBy: string;
    isOwner: boolean;
  }) => Promise<AccountRecord>;
  scanChromeProfiles: () => Promise<ChromeProfileInfo[]>;
  openChromeProfile: (profileDir: string) => Promise<{ ok: boolean; message?: string }>;
  exportProfiles: (payload: { accountIds: string[]; password?: string }) => Promise<ExportBundleResult | null>;
  importProfiles: (payload: { password?: string }) => Promise<ImportBundleResult | null>;
  importFrom9Router: () => Promise<{ importedCount: number; updatedCount: number }>;
  getAntigravityActiveEmail: () => Promise<string | null>;
  setAntigravityActiveEmail: (email: string | null) => Promise<AccountRecord[]>;
  onAccountsUpdated: (cb: (accounts: AccountRecord[]) => void) => () => void;
}
