import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Clock,
  Crown,
  DatabaseZap,
  Download,
  Gauge,
  LogIn,
  Plus,
  RefreshCw,
  Search,
  Server,
  Upload
} from 'lucide-react';
import type {
  AccountRecord,
  BillingType,
  ChromeProfileInfo,
  CreateAccountInput,
  DashboardSummary,
  FarmRole,
  PlanTier,
  UpdateAccountInput,
  UsageAnalytics
} from '../electron/types';
import { AccountCard } from './components/AccountCard';
import { AccountModal } from './components/AccountModal';
import { AccountsTable } from './components/AccountsTable';
import { BundleModal } from './components/BundleModal';
import { ConnectModal } from './components/ConnectModal';
import { FarmView } from './components/FarmView';
import { SummaryBar } from './components/SummaryBar';
import { UsageTable } from './components/UsageTable';

type NavTab = 'quota' | 'accounts' | 'farm' | 'usage';
type SortMode = 'default' | 'high_quota' | 'expiring_first';

const EMPTY_SUMMARY: DashboardSummary = {
  totalAccounts: 0,
  activeWithQuota5h: 0,
  activeWithQuota1w: 0,
  activeAntigravityEmail: null,
  totalTokensOwner: 0,
  totalTokensOthers: 0
};

export default function App(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<NavTab>('quota');
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [usageAnalytics, setUsageAnalytics] = useState<UsageAnalytics | null>(null);
  const [usageDays, setUsageDays] = useState<number>(14);
  const [chromeProfiles, setChromeProfiles] = useState<ChromeProfileInfo[]>([]);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | PlanTier>('all');
  const [billingFilter, setBillingFilter] = useState<'all' | BillingType>('all');
  const [sortBy, setSortBy] = useState<SortMode>('default');
  const [onlyQuota5h, setOnlyQuota5h] = useState(false);
  const [countdownSec, setCountdownSec] = useState(90);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountRecord | null>(null);
  const [bundleModal, setBundleModal] = useState<{ open: boolean; mode: 'export' | 'import' }>({
    open: false,
    mode: 'export'
  });
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  }, []);

  const refreshData = useCallback(async () => {
    if (!window.manageAccountApi) return;
    const [list, sum, analytics, profiles] = await Promise.all([
      window.manageAccountApi.getAccounts(),
      window.manageAccountApi.getSummary(),
      window.manageAccountApi.getUsageAnalytics(usageDays),
      window.manageAccountApi.scanChromeProfiles()
    ]);
    setAccounts(list);
    setSummary(sum);
    setUsageAnalytics(analytics);
    setChromeProfiles(profiles);
  }, [usageDays]);

  useEffect(() => {
    void refreshData();
    if (!window.manageAccountApi) return;
    const unsubscribe = window.manageAccountApi.onAccountsUpdated((updated) => {
      setAccounts(updated);
      void window.manageAccountApi.getSummary().then(setSummary);
    });
    return unsubscribe;
  }, [refreshData]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownSec((prev) => {
        if (prev <= 1) {
          void refreshData();
          return 90;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [refreshData]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = accounts.filter((a) => {
      if (tierFilter !== 'all' && a.planTier !== tierFilter) return false;
      if (billingFilter !== 'all' && a.billingType !== billingFilter) return false;
      if (onlyQuota5h) {
        const hasQuota = a.quotaBuckets.some(
          (b) => b.window === '5h' && !b.disabled && (b.remainingPercent ?? 0) > 0
        );
        if (!hasQuota) return false;
      }
      if (!q) return true;
      return (
        a.email.toLowerCase().includes(q) ||
        a.displayName.toLowerCase().includes(q) ||
        a.assignedTo.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'high_quota') {
      const avgPct = (acc: AccountRecord) => {
        const valid = acc.quotaBuckets.filter((b) => b.remainingPercent !== null);
        if (valid.length === 0) return -1;
        return valid.reduce((s, b) => s + (b.remainingPercent ?? 0), 0) / valid.length;
      };
      return [...list].sort((a, b) => avgPct(b) - avgPct(a));
    }

    if (sortBy === 'expiring_first') {
      const earliestReset = (acc: AccountRecord) => {
        const times = acc.quotaBuckets
          .map((b) => (b.resetTime ? new Date(b.resetTime).getTime() : Infinity))
          .filter((t) => Number.isFinite(t));
        return times.length > 0 ? Math.min(...times) : Infinity;
      };
      return [...list].sort((a, b) => earliestReset(a) - earliestReset(b));
    }

    return list;
  }, [accounts, search, tierFilter, billingFilter, onlyQuota5h, sortBy]);

  const handleSaveCreate = async (input: CreateAccountInput) => {
    await window.manageAccountApi.createAccount(input);
    await refreshData();
    showToast(`Đã thêm tài khoản ${input.email}`);
  };

  const handleSaveUpdate = async (input: UpdateAccountInput) => {
    await window.manageAccountApi.updateAccount(input);
    await refreshData();
    showToast('Đã cập nhật thông tin tài khoản');
  };

  const handleDelete = async (id: string) => {
    await window.manageAccountApi.deleteAccount(id);
    await refreshData();
    showToast('Đã xóa tài khoản khỏi danh sách');
  };

  const handleSyncOne = async (id: string) => {
    await window.manageAccountApi.syncAccountNow(id);
    await refreshData();
    showToast('Đã đồng bộ trạng thái real-time');
  };

  const handleSyncAll = async () => {
    await window.manageAccountApi.syncAllAccounts();
    await refreshData();
    setCountdownSec(90);
    showToast('Đã đồng bộ toàn bộ tài khoản');
  };

  const handleImport9Router = async () => {
    try {
      const res = await window.manageAccountApi.importFrom9Router();
      await refreshData();
      showToast(`Đã nhập ${res.importedCount} acc mới, cập nhật ${res.updatedCount} acc từ 9Router`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không đọc được database 9Router');
    }
  };

  const handleOpenChrome = async (profileDir: string) => {
    const res = await window.manageAccountApi.openChromeProfile(profileDir);
    if (!res.ok) showToast(res.message || 'Không thể mở Chrome');
  };

  const handleLoginWithGoogle = async () => {
    showToast('Đang mở cửa sổ đăng nhập Google...');
    const res = await window.manageAccountApi.loginWithGoogle();
    if (res) {
      await refreshData();
      showToast(`Đã đăng nhập ${res.email} (Gói phát hiện: ${res.planTier.toUpperCase()})`);
    } else {
      showToast('Đã hủy hoặc chưa nhận diện được tài khoản đăng nhập');
    }
  };

  const handleOpenGoogleSession = async (accountId: string) => {
    const updated = await window.manageAccountApi.openGoogleSession(accountId);
    if (updated) {
      await refreshData();
      showToast(`Đã đồng bộ phiên ${updated.email} (${updated.planTier.toUpperCase()})`);
    }
  };

  const handleInspectFamily = async (accountId: string) => {
    const updated = await window.manageAccountApi.inspectGoogleFamily(accountId);
    if (updated) {
      await refreshData();
      showToast(`Đã cập nhật thông tin Farm cho ${updated.email}`);
    }
  };

  const handleSetFarmRole = async (accountId: string, farmRole: FarmRole, farmOwnerEmail: string | null) => {
    await window.manageAccountApi.updateAccount({
      id: accountId,
      farmRole,
      farmOwnerEmail
    });
    await refreshData();
    showToast('Đã cập nhật vai trò Farm');
  };

  const handleRefreshPricing = async () => {
    try {
      const updated = await window.manageAccountApi.refreshPricing();
      await refreshData();
      showToast(`Đã cập nhật giá API mới nhất (${updated.source})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không kéo được giá API mới nhất');
    }
  };

  const handleBundleConfirm = async (password?: string) => {
    if (bundleModal.mode === 'export') {
      const res = await window.manageAccountApi.exportProfiles({ accountIds: [], password });
      if (res) {
        showToast(`Đã xuất ${res.accountCount} tài khoản (${res.encrypted ? 'Có mã hóa' : 'Không mã hóa'})`);
      }
    } else {
      const res = await window.manageAccountApi.importProfiles({ password });
      if (res) {
        await refreshData();
        showToast(`Đã nhập ${res.importedCount} tài khoản (bỏ qua ${res.skippedCount} trùng)`);
      }
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#09090b] text-zinc-100">
      {/* Left Sidebar (9Router style) */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-zinc-800/80 bg-[#0d0d11] p-3">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white shadow">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight text-zinc-100">Manage Account</div>
            <div className="text-[10px] text-zinc-500">v1.8.2 · 9r Edition</div>
          </div>
        </div>

        <nav className="mt-5 flex-1 space-y-1 text-xs">
          <button
            onClick={() => setActiveTab('quota')}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium transition-colors ${
              activeTab === 'quota'
                ? 'bg-orange-500/15 text-orange-400'
                : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
            }`}
          >
            <Gauge className="h-4 w-4" /> Quota Tracker
          </button>

          <button
            onClick={() => setActiveTab('accounts')}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium transition-colors ${
              activeTab === 'accounts'
                ? 'bg-orange-500/15 text-orange-400'
                : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
            }`}
          >
            <Server className="h-4 w-4" /> Accounts ({summary.totalAccounts})
          </button>

          <button
            onClick={() => setActiveTab('farm')}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium transition-colors ${
              activeTab === 'farm'
                ? 'bg-orange-500/15 text-orange-400'
                : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
            }`}
          >
            <Crown className="h-4 w-4" /> Quản lý Farm
          </button>

          <button
            onClick={() => setActiveTab('usage')}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium transition-colors ${
              activeTab === 'usage'
                ? 'bg-orange-500/15 text-orange-400'
                : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
            }`}
          >
            <BarChart3 className="h-4 w-4" /> Usage &amp; Token
          </button>
        </nav>

        <div className="space-y-1.5 border-t border-zinc-800/80 pt-3 text-xs">
          <button
            onClick={() => setBundleModal({ open: true, mode: 'import' })}
            className="flex w-full items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-zinc-300 hover:border-sky-500/50"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" /> Nhập Backup (.macc)
          </button>
          <button
            onClick={() => setBundleModal({ open: true, mode: 'export' })}
            className="flex w-full items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-zinc-300 hover:border-amber-500/50"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" /> Xuất Backup (.macc)
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#0b0b0f] px-6 py-4">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-semibold text-zinc-100">
              <Gauge className="h-5 w-5 text-orange-400" />
              {activeTab === 'quota' && 'Quota Tracker'}
              {activeTab === 'accounts' && 'Accounts / Providers'}
              {activeTab === 'farm' && 'Quản lý Chủ Farm & Member'}
              {activeTab === 'usage' && 'Usage & Token Analytics'}
            </h1>
            <p className="text-xs text-zinc-500">
              Theo dõi hạn mức 5h, 1 tuần, gói real-time &amp; tài khoản đang dùng trên Antigravity
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleImport9Router}
              title="Nhập nhanh token Antigravity từ database 9Router trên máy"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-orange-500"
            >
              <DatabaseZap className="h-3.5 w-3.5" /> Nhập từ 9Router
            </button>
            <button
              onClick={() => {
                setEditingAccount(null);
                setAccountModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-orange-500"
            >
              <Plus className="h-3.5 w-3.5" /> Gắn Chrome Profile
            </button>
            <button
              onClick={handleSyncAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-orange-500"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Đồng bộ tất cả
            </button>
            <button
              onClick={() => setConnectModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-orange-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-orange-300"
            >
              <LogIn className="h-3.5 w-3.5" /> Đăng nhập Google
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl space-y-5">
            {activeTab === 'usage' && <SummaryBar summary={summary} />}

            {/* Filter Toolbar (9Router style) */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[240px] max-w-md flex-1">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm email, tên hoặc người đang dùng..."
                  className="w-full rounded-lg border border-zinc-800 bg-[#121216] py-1.5 pl-8 pr-3 text-xs text-zinc-100 outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value as 'all' | PlanTier)}
                  className="rounded-lg border border-zinc-800 bg-[#121216] px-3 py-1.5 text-zinc-200 outline-none focus:border-orange-500"
                >
                  <option value="all">Tất cả gói</option>
                  <option value="ultra">Ultra</option>
                  <option value="pro">Pro</option>
                  <option value="plus">Plus</option>
                  <option value="free">Free</option>
                </select>

                <select
                  value={billingFilter}
                  onChange={(e) => setBillingFilter(e.target.value as 'all' | BillingType)}
                  className="rounded-lg border border-zinc-800 bg-[#121216] px-3 py-1.5 text-zinc-200 outline-none focus:border-orange-500"
                >
                  <option value="all">Paid &amp; Free</option>
                  <option value="paid">Chỉ Paid</option>
                  <option value="free">Chỉ Free</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortMode)}
                  className="rounded-lg border border-zinc-800 bg-[#121216] px-3 py-1.5 text-zinc-200 outline-none focus:border-orange-500"
                >
                  <option value="default">Mặc định (Active Anti)</option>
                  <option value="high_quota">Còn nhiều quota nhất</option>
                  <option value="expiring_first">Sắp reset sớm nhất</option>
                </select>

                <button
                  onClick={() => setOnlyQuota5h((v) => !v)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    onlyQuota5h
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-800 bg-[#121216] text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  Còn quota 5h
                </button>

                <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#121216] px-2.5 py-1.5 text-[11px] text-zinc-400">
                  <Clock className="h-3 w-3 text-orange-400" /> {countdownSec}s
                </span>
              </div>
            </div>

            {/* Tab Content */}
            {filteredAccounts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#121216] p-12 text-center">
                <p className="text-sm font-medium text-zinc-300">Chưa có tài khoản nào</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Bấm <b>Đăng nhập Google</b> để kết nối tài khoản chuẩn 9Router hoặc <b>Gắn Chrome Profile</b> ({chromeProfiles.length} profiles sẵn có).
                </p>
              </div>
            ) : activeTab === 'quota' ? (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {filteredAccounts.map((acc) => (
                  <AccountCard
                    key={acc.id}
                    account={acc}
                    onEdit={(a) => {
                      setEditingAccount(a);
                      setAccountModalOpen(true);
                    }}
                    onDelete={handleDelete}
                    onSync={handleSyncOne}
                    onOpenChrome={handleOpenChrome}
                    onOpenGoogleSession={handleOpenGoogleSession}
                  />
                ))}
              </div>
            ) : activeTab === 'accounts' ? (
              <AccountsTable
                accounts={filteredAccounts}
                onEdit={(a) => {
                  setEditingAccount(a);
                  setAccountModalOpen(true);
                }}
                onDelete={handleDelete}
                onSync={handleSyncOne}
                onOpenChrome={handleOpenChrome}
                onOpenGoogleSession={handleOpenGoogleSession}
              />
            ) : activeTab === 'farm' ? (
              <FarmView
                accounts={filteredAccounts}
                onInspectFamily={handleInspectFamily}
                onSetFarmRole={handleSetFarmRole}
              />
            ) : (
              <UsageTable
                accounts={filteredAccounts}
                analytics={usageAnalytics}
                days={usageDays}
                onChangeDays={setUsageDays}
                onRefreshPricing={handleRefreshPricing}
              />
            )}
          </div>
        </main>
      </div>

      <AccountModal
        open={accountModalOpen}
        editingAccount={editingAccount}
        chromeProfiles={chromeProfiles}
        onClose={() => setAccountModalOpen(false)}
        onSaveCreate={handleSaveCreate}
        onSaveUpdate={handleSaveUpdate}
      />

      <ConnectModal
        open={connectModalOpen}
        chromeProfiles={chromeProfiles}
        onClose={() => setConnectModalOpen(false)}
        onConnected={(acc) => {
          void refreshData();
          showToast(`Đã kết nối thành công ${acc.email}`);
        }}
        onFallbackSessionLogin={handleLoginWithGoogle}
      />

      <BundleModal
        open={bundleModal.open}
        mode={bundleModal.mode}
        onClose={() => setBundleModal((prev) => ({ ...prev, open: false }))}
        onConfirm={handleBundleConfirm}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-zinc-100 shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
