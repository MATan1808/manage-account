import React from 'react';
import {
  Chrome,
  Edit3,
  Globe,
  RefreshCw,
  Trash2,
  UserCheck,
  Zap
} from 'lucide-react';
import type { AccountRecord, PlanTier, QuotaBucket } from '../../electron/types';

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
  free: { label: 'Free', badge: 'bg-zinc-800 text-zinc-300 border-zinc-700' },
  plus: { label: 'Plus', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  pro: { label: 'Pro', badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  ultra: { label: 'Ultra', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' }
};

function formatCountdown(iso: string | null): string {
  if (!iso) return '-';
  const diffSec = Math.floor((new Date(iso).getTime() - Date.now()) / 1000);
  if (diffSec <= 0) return 'Đã reset';
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (d > 0) return `in ${d}d ${h}h ${m}m`;
  if (h > 0) return `in ${h}h ${m}m`;
  return `in ${m}m`;
}

interface QuotaRowItem {
  key: string;
  label: string;
  pct: number;
  disabled: boolean;
  resetText: string;
}

function formatBucketLabel(b: QuotaBucket): string {
  if (!b.window) return b.groupName;
  const winLabel = b.window === 'weekly' ? 'Weekly' : b.window;
  if (b.groupName.toLowerCase().includes(winLabel.toLowerCase())) {
    return b.groupName;
  }
  return `${b.groupName} (${winLabel})`;
}

function buildQuotaRows(buckets: QuotaBucket[]): QuotaRowItem[] {
  return buckets.map((b, idx) => ({
    key: `${b.groupName}-${b.window}-${idx}`,
    label: formatBucketLabel(b),
    pct: b.disabled || b.remainingPercent === null ? 0 : b.remainingPercent,
    disabled: b.disabled,
    resetText: formatCountdown(b.resetTime)
  }));
}

function getStatusColor(pct: number): { dot: string; bar: string; text: string } {
  if (pct > 50) return { dot: 'bg-emerald-400', bar: 'bg-emerald-500', text: 'text-emerald-400' };
  if (pct >= 20) return { dot: 'bg-amber-400', bar: 'bg-amber-500', text: 'text-amber-400' };
  return { dot: 'bg-rose-500', bar: 'bg-rose-500', text: 'text-rose-400' };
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
  const quotaRows = buildQuotaRows(account.quotaBuckets || []);
  const availableModels = account.models.filter((m) => m.isAvailable);

  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        account.isActiveAntigravity
          ? 'border-orange-500/70 bg-[#181412] shadow-lg shadow-orange-950/20'
          : 'border-zinc-800/90 bg-[#121216] hover:border-zinc-700'
      }`}
    >
      {/* Card Header (9Router style) */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500/20 to-indigo-500/20 text-sky-400">
            <Zap className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-zinc-100">
                {account.displayName || 'Antigravity'}
              </span>
              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${tierStyle.badge}`}>
                {tierStyle.label}
              </span>
              {account.isActiveAntigravity && (
                <span className="rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  Active Anti
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
              <span className="truncate">{account.email}</span>
              <span className="inline-flex items-center gap-1 text-amber-400/90">
                <UserCheck className="h-3 w-3" /> {account.assignedTo}
              </span>
            </div>
          </div>
        </div>

        {/* Action Icons */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={() => onSync(account.id)}
            title="Đồng bộ quota real-time"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-emerald-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onOpenGoogleSession(account.id)}
            title="Mở phiên Google đã đăng nhập"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-sky-400"
          >
            <Globe className="h-3.5 w-3.5" />
          </button>
          {account.chromeProfileDir && (
            <button
              onClick={() => onOpenChrome(account.chromeProfileDir)}
              title={`Mở Chrome (${account.chromeProfileDir})`}
              className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-sky-300"
            >
              <Chrome className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={() => onEdit(account)}
            title="Chỉnh sửa"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onDelete(account.id)}
            title="Xóa"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          {/* Toggle Active Antigravity switch */}
          <button
            onClick={() => onSetActiveAnti(account.email)}
            title={account.isActiveAntigravity ? 'Đang bật trên Antigravity' : 'Đánh dấu đang dùng trên Antigravity'}
            className={`ml-1 relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              account.isActiveAntigravity ? 'bg-orange-500' : 'bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                account.isActiveAntigravity ? 'translate-x-4' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Quota count label */}
      <div className="mt-2.5 text-[11px] text-zinc-500">
        {quotaRows.length} quotas · {availableModels.length} models
        {account.planExpiresAt ? ` · Hết hạn ${new Date(account.planExpiresAt).toLocaleDateString('vi-VN')}` : ''}
      </div>

      {/* Quota Rows (9Router exact API buckets) */}
      <div className="mt-2 space-y-2">
        {quotaRows.length === 0 ? (
          <div className="rounded-lg border border-zinc-800/70 bg-zinc-900/50 px-3 py-2 text-[11px] text-zinc-500">
            Chưa có dữ liệu quota từ Google API — bấm nút Đồng bộ hoặc Đăng nhập Google để lấy hạn mức thực tế.
          </div>
        ) : (
          quotaRows.map((row) => {
            const colors = getStatusColor(row.pct);
            return (
              <div key={row.key} className="grid grid-cols-[170px_1fr_38px_80px] items-center gap-2.5 text-[11px]">
                <div className="flex items-center gap-1.5 truncate text-zinc-300">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors.dot}`} />
                  <span className="truncate">{row.label}</span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div className={`h-full rounded-full ${colors.bar}`} style={{ width: `${row.pct}%` }} />
                </div>

                <span className={`text-right font-medium ${colors.text}`}>{row.pct}%</span>
                <span className="text-right text-[10px] text-zinc-500">{row.resetText}</span>
              </div>
            );
          })
        )}
      </div>

      {/* Available Models compact footer */}
      <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-zinc-800/70 pt-2">
        {availableModels.map((m) => (
          <span
            key={m.id}
            className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400"
          >
            {m.modelName}
          </span>
        ))}
      </div>
    </div>
  );
};
