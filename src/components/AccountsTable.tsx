import React from 'react';
import { Chrome, Edit3, Globe, RefreshCw, Trash2, UserCheck } from 'lucide-react';
import type { AccountRecord } from '../../electron/types';

interface AccountsTableProps {
  accounts: AccountRecord[];
  onEdit: (account: AccountRecord) => void;
  onDelete: (id: string) => void;
  onSync: (id: string) => void;
  onOpenChrome: (profileDir: string) => void;
  onOpenGoogleSession: (id: string) => void;
}

const TIER_LABEL: Record<AccountRecord['planTier'], string> = {
  free: 'Free',
  plus: 'Plus',
  pro: 'Pro',
  ultra: 'Ultra'
};

export const AccountsTable: React.FC<AccountsTableProps> = ({
  accounts,
  onEdit,
  onDelete,
  onSync,
  onOpenChrome,
  onOpenGoogleSession
}) => {
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#121216]">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 bg-[#16161c] text-[11px] uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Tài khoản</th>
              <th className="px-4 py-3 font-medium">Gói &amp; Loại</th>
              <th className="px-4 py-3 font-medium">Hết hạn</th>
              <th className="px-4 py-3 font-medium">Người dùng</th>
              <th className="px-4 py-3 font-medium">Chrome Profile</th>
              <th className="px-4 py-3 text-right font-medium">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {accounts.map((acc) => (
              <tr
                key={acc.id}
                className={acc.isActiveAntigravity ? 'bg-orange-500/5' : 'hover:bg-zinc-900/60'}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-zinc-100">{acc.displayName}</span>
                    {acc.isActiveAntigravity && (
                      <span className="rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        Active Anti
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-400">{acc.email}</div>
                </td>

                <td className="px-4 py-3">
                  <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-200">
                    {TIER_LABEL[acc.planTier]} · {acc.billingType === 'paid' ? 'Paid' : 'Free'}
                  </span>
                </td>

                <td className="px-4 py-3 text-zinc-400">
                  {acc.planExpiresAt ? new Date(acc.planExpiresAt).toLocaleDateString('vi-VN') : '—'}
                </td>

                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <UserCheck className="h-3.5 w-3.5" /> {acc.assignedTo}
                  </span>
                </td>

                <td className="px-4 py-3 text-zinc-400">
                  {acc.chromeProfileDir || '—'}
                </td>

                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => onSync(acc.id)}
                      title="Đồng bộ real-time"
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-emerald-400"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onOpenGoogleSession(acc.id)}
                      title="Mở phiên Google"
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-sky-400"
                    >
                      <Globe className="h-3.5 w-3.5" />
                    </button>
                    {acc.chromeProfileDir && (
                      <button
                        onClick={() => onOpenChrome(acc.chromeProfileDir)}
                        title="Mở Chrome Profile"
                        className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-sky-300"
                      >
                        <Chrome className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => onEdit(acc)}
                      title="Chỉnh sửa"
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onDelete(acc.id)}
                      title="Xóa"
                      className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
