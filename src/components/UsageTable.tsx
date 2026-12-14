import React from 'react';
import { UserCheck } from 'lucide-react';
import type { AccountRecord } from '../../electron/types';

interface UsageTableProps {
  accounts: AccountRecord[];
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export const UsageTable: React.FC<UsageTableProps> = ({ accounts }) => {
  const sorted = [...accounts].sort(
    (a, b) => b.tokensUsedByOwner + b.tokensUsedByOthers - (a.tokensUsedByOwner + a.tokensUsedByOthers)
  );

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-[#121216]">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-zinc-800 bg-[#16161c] text-[11px] uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Tài khoản</th>
              <th className="px-4 py-3 font-medium">Người giữ</th>
              <th className="px-4 py-3 text-right font-medium">Anh Tân dùng</th>
              <th className="px-4 py-3 text-right font-medium">Người khác dùng</th>
              <th className="px-4 py-3 text-right font-medium">Tổng tiêu hao</th>
              <th className="px-4 py-3 text-right font-medium">Đồng bộ gần nhất</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {sorted.map((acc) => {
              const total = acc.tokensUsedByOwner + acc.tokensUsedByOthers;
              return (
                <tr key={acc.id} className="hover:bg-zinc-900/60">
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
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <UserCheck className="h-3.5 w-3.5" /> {acc.assignedTo}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-right font-medium text-sky-400">
                    {fmt(acc.tokensUsedByOwner)}
                  </td>

                  <td className="px-4 py-3 text-right font-medium text-amber-400">
                    {fmt(acc.tokensUsedByOthers)}
                  </td>

                  <td className="px-4 py-3 text-right font-semibold text-zinc-100">
                    {fmt(total)}
                  </td>

                  <td className="px-4 py-3 text-right text-[11px] text-zinc-500">
                    {acc.lastSyncedAt ? new Date(acc.lastSyncedAt).toLocaleTimeString('vi-VN') : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
