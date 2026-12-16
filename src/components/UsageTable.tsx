import React from 'react';
import { BarChart3, Calendar, Clock, Cpu, UserCheck } from 'lucide-react';
import type { AccountRecord, UsageAnalytics } from '../../electron/types';

interface UsageTableProps {
  accounts: AccountRecord[];
  analytics: UsageAnalytics | null;
  days: number;
  onChangeDays: (days: number) => void;
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function fmtShortDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export const UsageTable: React.FC<UsageTableProps> = ({
  accounts,
  analytics,
  days,
  onChangeDays
}) => {
  const sortedAccounts = [...accounts].sort(
    (a, b) => b.tokensUsedByOwner + b.tokensUsedByOthers - (a.tokensUsedByOwner + a.tokensUsedByOthers)
  );

  const daily = analytics?.daily ?? [];
  const maxDaily = Math.max(1, ...daily.map((d) => d.totalTokens));
  const avgDaily = daily.length > 0 ? Math.round((analytics?.periodTotalTokens ?? 0) / daily.length) : 0;

  const byModel = analytics?.byModel ?? [];
  const maxModel = Math.max(1, ...byModel.map((m) => m.tokensUsed));

  const recentLogs = analytics?.recentLogs ?? [];

  return (
    <div className="space-y-5">
      {/* Period Selector & Daily KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#121216] p-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Calendar className="h-3.5 w-3.5 text-orange-400" /> Hôm nay
            </div>
            <div className="mt-1 text-xl font-semibold text-zinc-100">
              {fmt(analytics?.todayTokens ?? 0)}
            </div>
          </div>

          <div className="h-8 w-px bg-zinc-800" />

          <div>
            <div className="text-[11px] text-zinc-400">Tổng {days} ngày gần nhất</div>
            <div className="mt-1 text-xl font-semibold text-sky-400">
              {fmt(analytics?.periodTotalTokens ?? 0)}
            </div>
          </div>

          <div className="h-8 w-px bg-zinc-800" />

          <div>
            <div className="text-[11px] text-zinc-400">Trung bình / ngày</div>
            <div className="mt-1 text-xl font-semibold text-emerald-400">{fmt(avgDaily)}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#0d0d11] p-1 text-xs">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              onClick={() => onChangeDays(d)}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${
                days === d
                  ? 'bg-orange-500 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {d} ngày
            </button>
          ))}
        </div>
      </div>

      {/* Daily Bar Chart (9Router style) */}
      <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <BarChart3 className="h-4 w-4 text-orange-400" />
            Biểu đồ tiêu hao Token theo ngày ({days} ngày)
          </div>
          <div className="flex items-center gap-4 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Anh Tân
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Người khác
            </span>
          </div>
        </div>

        <div className="flex h-44 items-end gap-1.5 border-b border-zinc-800/80 pb-2 pt-4">
          {daily.map((d) => {
            const totalPct = d.totalTokens > 0 ? Math.max(4, Math.round((d.totalTokens / maxDaily) * 100)) : 0;
            const ownerRatio = d.totalTokens > 0 ? (d.ownerTokens / d.totalTokens) * 100 : 0;
            const othersRatio = d.totalTokens > 0 ? (d.othersTokens / d.totalTokens) * 100 : 0;

            return (
              <div
                key={d.date}
                title={`${d.date}\nAnh Tân: ${fmt(d.ownerTokens)}\nNgười khác: ${fmt(d.othersTokens)}\nTổng: ${fmt(d.totalTokens)}`}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-[9px] text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100">
                  {d.totalTokens > 0 ? fmt(d.totalTokens) : ''}
                </span>
                <div className="flex w-full max-w-[28px] flex-1 items-end">
                  <div
                    className="flex w-full flex-col overflow-hidden rounded-t bg-zinc-800/40 transition-all"
                    style={{ height: `${totalPct}%` }}
                  >
                    {othersRatio > 0 && (
                      <div className="w-full bg-amber-500" style={{ height: `${othersRatio}%` }} />
                    )}
                    {ownerRatio > 0 && (
                      <div className="w-full bg-sky-500" style={{ height: `${ownerRatio}%` }} />
                    )}
                  </div>
                </div>
                <span className="text-[10px] text-zinc-500">{fmtShortDate(d.date)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Model Breakdown + Recent Logs */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Model Breakdown */}
        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <Cpu className="h-4 w-4 text-indigo-400" />
            Tiêu hao theo nhóm Model ({days} ngày)
          </div>
          {byModel.length === 0 ? (
            <p className="text-xs text-zinc-500">Chưa có dữ liệu tiêu hao trong khoảng thời gian này.</p>
          ) : (
            <div className="space-y-3">
              {byModel.map((m) => {
                const pct = Math.round((m.tokensUsed / maxModel) * 100);
                return (
                  <div key={m.modelId} className="space-y-1 text-xs">
                    <div className="flex justify-between text-zinc-300">
                      <span className="truncate">{m.modelId}</span>
                      <span className="font-medium text-zinc-100">{fmt(m.tokensUsed)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Usage Logs */}
        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <Clock className="h-4 w-4 text-emerald-400" />
            Nhật ký tiêu hao gần nhất (Theo ngày/giờ)
          </div>
          {recentLogs.length === 0 ? (
            <p className="text-xs text-zinc-500">Chưa có nhật ký tiêu hao nào được ghi nhận.</p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-900/50 px-3 py-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-medium text-zinc-200">{log.displayName}</span>
                      <span className="text-zinc-500">· {log.modelId}</span>
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {new Date(log.recordedAt).toLocaleString('vi-VN')} ·{' '}
                      <span className={log.isOwner ? 'text-sky-400' : 'text-amber-400'}>{log.usedBy}</span>
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold text-zinc-100">+{fmt(log.tokensUsed)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Per-Account Summary Table */}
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
              {sortedAccounts.map((acc) => {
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
    </div>
  );
};
