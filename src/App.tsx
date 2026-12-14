import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  LogIn,
  Plus,
  RefreshCw,
  Search,
  Upload
} from 'lucide-react';
import type {
  AccountRecord,
  ChromeProfileInfo,
  CreateAccountInput,
  DashboardSummary,
  PlanTier,
  UpdateAccountInput
} from '../electron/types';
import { AccountCard } from './components/AccountCard';
import { AccountModal } from './components/AccountModal';
import { BundleModal } from './components/BundleModal';
import { ConnectModal } from './components/ConnectModal';
import { SummaryBar } from './components/SummaryBar';

const EMPTY_SUMMARY: DashboardSummary = {
  totalAccounts: 0,
  activeWithQuota5h: 0,
  activeWithQuota1w: 0,
  activeAntigravityEmail: null,
  totalTokensOwner: 0,
  totalTokensOthers: 0
};

export default function App(): React.ReactElement {
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [chromeProfiles, setChromeProfiles] = useState<ChromeProfileInfo[]>([]);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | PlanTier>('all');
  const [onlyQuota5h, setOnlyQuota5h] = useState(false);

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
    const [list, sum, profiles] = await Promise.all([
      window.manageAccountApi.getAccounts(),
      window.manageAccountApi.getSummary(),
      window.manageAccountApi.scanChromeProfiles()
    ]);
    setAccounts(list);
    setSummary(sum);
    setChromeProfiles(profiles);
  }, []);

  useEffect(() => {
    void refreshData();
    if (!window.manageAccountApi) return;
    const unsubscribe = window.manageAccountApi.onAccountsUpdated((updated) => {
      setAccounts(updated);
      void window.manageAccountApi.getSummary().then(setSummary);
    });
    return unsubscribe;
  }, [refreshData]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      if (tierFilter !== 'all' && a.planTier !== tierFilter) return false;
      if (onlyQuota5h) {
        const hasQuota = a.models.some((m) => m.isAvailable && m.quota5hLimit > 0 && m.quota5hUsed < m.quota5hLimit);
        if (!hasQuota) return false;
      }
      if (!q) return true;
      return (
        a.email.toLowerCase().includes(q) ||
        a.displayName.toLowerCase().includes(q) ||
        a.assignedTo.toLowerCase().includes(q)
      );
    });
  }, [accounts, search, tierFilter, onlyQuota5h]);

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
    showToast('Đã đồng bộ toàn bộ tài khoản');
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

  const handleSetActiveAnti = async (email: string) => {
    await window.manageAccountApi.setAntigravityActiveEmail(email);
    await refreshData();
    showToast(`Đang đánh dấu ${email} sử dụng trên Antigravity`);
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
    <div className="min-h-screen bg-surface-950 text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-surface-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
              Manage Account <span className="text-xs font-normal text-indigo-400">· Google &amp; Antigravity</span>
            </h1>
            <p className="text-xs text-zinc-400">
              Theo dõi gói real-time, model khả dụng, quota 5h / 1 tuần &amp; Chrome profiles
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleSyncAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-surface-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-500/60"
            >
              <RefreshCw className="h-3.5 w-3.5 text-emerald-400" /> Đồng bộ tất cả
            </button>
            <button
              onClick={() => setBundleModal({ open: true, mode: 'import' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-surface-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400" /> Nhập Backup
            </button>
            <button
              onClick={() => setBundleModal({ open: true, mode: 'export' })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-surface-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/60"
            >
              <Download className="h-3.5 w-3.5 text-amber-400" /> Xuất Backup
            </button>
            <button
              onClick={() => setConnectModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <LogIn className="h-3.5 w-3.5" /> Đăng nhập Google
            </button>
            <button
              onClick={() => {
                setEditingAccount(null);
                setAccountModalOpen(true);
              }}
              title="Thêm thủ công / Liên kết Chrome Profile"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-surface-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-500"
            >
              <Plus className="h-3.5 w-3.5" /> Gắn Chrome Profile
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-5 py-5">
        <SummaryBar summary={summary} />

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-surface-900 p-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo email, tên hiển thị hoặc người đang dùng..."
              className="w-full rounded-lg border border-zinc-800 bg-surface-850 py-1.5 pl-9 pr-3 text-xs text-zinc-100 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as 'all' | PlanTier)}
              className="rounded-lg border border-zinc-800 bg-surface-850 px-3 py-1.5 text-zinc-200 outline-none focus:border-indigo-500"
            >
              <option value="all">Tất cả gói</option>
              <option value="ultra">Ultra</option>
              <option value="pro">Pro</option>
              <option value="plus">Plus</option>
              <option value="free">Thường (Free)</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-surface-850 px-3 py-1.5 text-zinc-300">
              <input
                type="checkbox"
                checked={onlyQuota5h}
                onChange={(e) => setOnlyQuota5h(e.target.checked)}
                className="accent-indigo-500"
              />
              Chỉ hiện acc còn quota 5h
            </label>
          </div>
        </div>

        {/* Account List */}
        {filteredAccounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-surface-900/50 p-10 text-center">
            <p className="text-sm font-medium text-zinc-300">Chưa có tài khoản nào phù hợp</p>
            <p className="mt-1 text-xs text-zinc-500">
              Nhấn &ldquo;Thêm tài khoản&rdquo; để nhập thủ công hoặc chọn nhanh từ {chromeProfiles.length} Chrome Profiles có sẵn trên máy.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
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
                onSetActiveAnti={handleSetActiveAnti}
              />
            ))}
          </div>
        )}
      </main>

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
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-zinc-700 bg-surface-800 px-4 py-2.5 text-xs font-medium text-zinc-100 shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
