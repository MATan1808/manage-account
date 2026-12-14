import React from 'react';
import {
  Chrome,
  Edit3,
  Globe,
  RefreshCw,
  Sparkles,
  Trash2,
  UserCheck,
  Zap
} from 'lucide-react';
import type { AccountModel, AccountRecord, PlanTier } from '../../electron/types';

interface AccountCardProps {
  account: AccountRecord;
  onEdit: (account: AccountRecord) => void;
  onDelete: (id: string) => void;
  onSync: (id: string) => void;
  onOpenChrome: (profileDir: string) => void;
  onOpenGoogleSession: (id: string) => void;
  onSetActiveAnti: (email: string) => void;
}

const TIER_STYLES: Record<PlanTier, { label: string; badge: string }> = {
  free: { label: 'Thường', badge: 'bg-zinc-800 text-zinc-300 border-zinc-700' },
  plus: { label: 'Plus', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  pro: { label: 'Pro', badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  ultra: { label: 'Ultra', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' }
};

function calcAvgPercent(models: AccountModel[], window: '5h' | '1w'): number {
  const active = models.filter((m) => m.isAvailable);
  if (active.length === 0) return 0;
  let totalUsed = 0;
  let totalLimit = 0;
  for (const m of active) {
    totalUsed += window === '5h' ? m.quota5hUsed : m.quota1wUsed;
    totalLimit += window === '5h' ? m.quota5hLimit : m.quota1wLimit;
  }
  if (totalLimit === 0) return 0;
  return Math.min(100, Math.round(((totalLimit - totalUsed) / totalLimit) * 100));
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export const AccountCard: React.FC<AccountCardProps> = ({
  account,
  onEdit,
  onDelete,
  onSync,
  onOpenChrome,
  onOpenGoogleSession,
  onSetActiveAnti
}) => {
  const tierStyle = TIER_STYLES[account.planTier];
  const availableModels = account.models.filter((m) => m.isAvailable);
  const remain5h = calcAvgPercent(account.models, '5h');
  const remain1w = calcAvgPercent(account.models, '1w');

  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        account.isActiveAntigravity
          ? 'border-indigo-500/70 bg-indigo-950/20 shadow-lg shadow-indigo-950/30'
          : 'border-zinc-800 bg-surface-900 hover:border-zinc-700'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-zinc-100">{account.displayName}</h3>

            {account.isActiveAntigravity && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500 px-2 py-0.5 text-[11px] font-medium text-white">
                <Zap className="h-3 w-3" /> Đang sử dụng (Anti)
              </span>
            )}

            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${tierStyle.badge}`}>
              {tierStyle.label} · {account.billingType === 'paid' ? 'Paid' : 'Free'}
            </span>

            {account.status === 'expired' && (
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                Hết hạn / Bị quét
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="truncate">{account.email}</span>
            <span className="inline-flex items-center gap-1 text-amber-300/90">
              <UserCheck className="h-3.5 w-3.5" /> {account.assignedTo}
            </span>
            {account.planExpiresAt && (
              <span>Hết hạn: {new Date(account.planExpiresAt).toLocaleDateString('vi-VN')}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!account.isActiveAntigravity && (
            <button
              onClick={() => onSetActiveAnti(account.email)}
              title="Đánh dấu đang dùng trên Antigravity"
              className="rounded-lg border border-zinc-700 bg-surface-850 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:border-indigo-500 hover:text-indigo-300"
            >
              Dùng trên Anti
            </button>
          )}
          <button
            onClick={() => onOpenGoogleSession(account.id)}
            title="Mở phiên Google đã đăng nhập & đồng bộ gói thực tế"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-surface-850 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 hover:border-emerald-500"
          >
            <Globe className="h-3.5 w-3.5" /> Phiên Google
          </button>
          {account.chromeProfileDir && (
            <button
              onClick={() => onOpenChrome(account.chromeProfileDir)}
              title={`Mở Chrome Profile (${account.chromeProfileDir})`}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-surface-850 px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:border-sky-500"
            >
              <Chrome className="h-3.5 w-3.5" /> Chrome
            </button>
          )}
          <button
            onClick={() => onSync(account.id)}
            title="Đồng bộ real-time ngay"
            className="rounded-lg border border-zinc-700 bg-surface-850 p-1.5 text-zinc-300 hover:border-emerald-500 hover:text-emerald-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onEdit(account)}
            title="Chỉnh sửa"
            className="rounded-lg border border-zinc-700 bg-surface-850 p-1.5 text-zinc-300 hover:border-zinc-500"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onDelete(account.id)}
            title="Xóa"
            className="rounded-lg border border-zinc-700 bg-surface-850 p-1.5 text-zinc-400 hover:border-rose-500 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quota bars */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
            <span>Quota còn lại (5 giờ)</span>
            <span className="font-medium text-zinc-200">{remain5h}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full rounded-full ${remain5h > 30 ? 'bg-emerald-500' : 'bg-amber-500'}`}
              style={{ width: `${remain5h}%` }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
            <span>Quota còn lại (1 tuần)</span>
            <span className="font-medium text-zinc-200">{remain1w}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className={`h-full rounded-full ${remain1w > 30 ? 'bg-sky-500' : 'bg-rose-500'}`}
              style={{ width: `${remain1w}%` }}
            />
          </div>
        </div>
      </div>

      {/* Models + Token stats */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
          {availableModels.map((m) => (
            <span
              key={m.id}
              className="rounded-md border border-zinc-800 bg-surface-850 px-2 py-0.5 text-[11px] text-zinc-300"
            >
              {m.modelName}
            </span>
          ))}
        </div>

        <div className="text-[11px] text-zinc-400">
          Đã dùng: <span className="text-sky-300">{formatTokens(account.tokensUsedByOwner)}</span> (Anh Tân) ·{' '}
          <span className="text-amber-300">{formatTokens(account.tokensUsedByOthers)}</span> (Người khác)
        </div>
      </div>
    </div>
  );
};
