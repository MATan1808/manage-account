import React, { useState } from 'react';
import { BarChart3, Calendar, Clock, Cpu, DollarSign, RefreshCw, UserCheck } from 'lucide-react';
import type { AccountRecord, UsageAnalytics } from '../../electron/types';

interface UsageTableProps {
  accounts: AccountRecord[];
  analytics: UsageAnalytics | null;
  days: number;
  onChangeDays: (days: number) => void;
  onRefreshPricing: () => Promise<void>;
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function fmtUsd(usd: number): string {
  if (usd >= 10) return `$${usd.toFixed(2)}`;
  if (usd >= 0.01) return `$${usd.toFixed(2)}`;
  if (usd > 0) return `$${usd.toFixed(4)}`;
  return '$0.00';
}

function fmtShortDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export const UsageTable: React.FC<UsageTableProps> = ({
  accounts,
  analytics,
  days,
  onChangeDays,
  onRefreshPricing
}) => {
  const [refreshingPrice, setRefreshingPrice] = useState(false);

  const sortedAccounts = [...accounts].sort(
    (a, b) => b.tokensUsedByOwner + b.tokensUsedByOthers - (a.tokensUsedByOwner + a.tokensUsedByOthers)
  );

  const daily = analytics?.daily ?? [];
  const maxDaily = Math.max(1, ...daily.map((d) => d.totalTokens));
  const byModel = analytics?.byModel ?? [];
  const maxModel = Math.max(1, ...byModel.map((m) => m.tokensUsed));
  const recentLogs = analytics?.recentLogs ?? [];
  const pricing = analytics?.pricing;
  const perModelPrices = pricing?.perModel ?? [];

  const handleRefreshPrice = async () => {
    setRefreshingPrice(true);
    try {
      await onRefreshPricing();
    } finally {
      setRefreshingPrice(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1d / 7d / 30d Cumulative Token + USD Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-orange-400" /> Tổng dồn 1 ngày (Hôm nay)
            </span>
            <span className="font-semibold tabular-nums text-emerald-400">{fmtUsd(analytics?.cost1dUsd ?? 0)}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums text-zinc-100">{fmt(analytics?.tokens1d ?? 0)}</span>
            <span className="text-[11px] text-zinc-500">tokens</span>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-sky-400" /> Tổng dồn 7 ngày
            </span>
            <span className="font-semibold tabular-nums text-emerald-400">{fmtUsd(analytics?.cost7dUsd ?? 0)}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums text-sky-400">{fmt(analytics?.tokens7d ?? 0)}</span>
            <span className="text-[11px] text-zinc-500">tokens</span>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-indigo-400" /> Tổng dồn 30 ngày
            </span>
            <span className="font-semibold tabular-nums text-emerald-400">{fmtUsd(analytics?.cost30dUsd ?? 0)}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold tabular-nums text-indigo-400">{fmt(analytics?.tokens30d ?? 0)}</span>
            <span className="text-[11px] text-zinc-500">tokens</span>
          </div>
        </div>
      </div>

      {/* Live API Pricing Table (Per Model) */}
      <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-zinc-400" />
            <span className="font-medium text-zinc-200">
              Bảng giá từng Model ({pricing?.isLive ? 'OpenRouter Live API' : 'Baseline 2026'})
            </span>
            {pricing?.updatedAt && (
              <span className="text-[11px] text-zinc-500">
                · Cập nhật {new Date(pricing.updatedAt).toLocaleString('vi-VN')}
              </span>
            )}
          </div>

          <button
            onClick={handleRefreshPrice}
            disabled={refreshingPrice}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-[11px] font-medium text-zinc-200 hover:border-zinc-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${refreshingPrice ? 'animate-spin' : ''}`} />
            {refreshingPrice ? 'Đang kéo giá...' : 'Cập nhật giá API'}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {perModelPrices.map((m) => (
            <div
              key={m.modelKey}
              className="rounded-lg border border-zinc-800/80 bg-[#15151a] px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-zinc-200">{m.label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-emerald-400">
                  ${m.blendedPerMillionUsd}/1M
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-zinc-400">
                <span>In ${m.inputPerMillionUsd} · Out ${m.outputPerMillionUsd}</span>
                <span className="truncate text-[10px] text-zinc-500">{m.source}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily Bar Chart */}
      <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <BarChart3 className="h-4 w-4 text-orange-400" />
            Biểu đồ tiêu hao Token &amp; Giá trị USD theo ngày ({days} ngày)
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Anh Tân
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Người khác
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#0d0d11] p-0.5 text-[11px]">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  onClick={() => onChangeDays(d)}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    days === d ? 'bg-orange-500 text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {d} ngày
                </button>
              ))}
            </div>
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
                title={`${d.date}\nAnh Tân: ${fmt(d.ownerTokens)}\nNgười khác: ${fmt(d.othersTokens)}\nTổng: ${fmt(d.totalTokens)} (${fmtUsd(d.costUsd)})`}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-[9px] text-emerald-400 opacity-0 transition-opacity group-hover:opacity-100">
                  {d.totalTokens > 0 ? fmtUsd(d.costUsd) : ''}
                </span>
                <div className="flex w-full max-w-[28px] flex-1 items-end">
                  <div
                    className="flex w-full flex-col overflow-hidden rounded-t bg-zinc-800/40 transition-colors"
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
                      <span className="font-medium text-zinc-100">
                        {fmt(m.tokensUsed)} · <span className="text-emerald-400">{fmtUsd(m.costUsd)}</span>
                      </span>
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
            <thead className="border-b border-zinc-800 bg-[#16161c] text-[11px] font-medium text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-medium">Tài khoản</th>
                <th className="px-4 py-3 font-medium">Người giữ</th>
                <th className="px-4 py-3 text-right font-medium">Anh Tân dùng</th>
                <th className="px-4 py-3 text-right font-medium">Người khác dùng</th>
                <th className="px-4 py-3 text-right font-medium">Tổng tiêu hao</th>
                <th className="px-4 py-3 text-right font-medium">Quy đổi (USD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {sortedAccounts.map((acc) => {
                const total = acc.tokensUsedByOwner + acc.tokensUsedByOthers;
                const costUsd = analytics?.accountCostsUsd?.[acc.id] ?? 0;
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

                    <td className="px-4 py-3 text-right font-medium tabular-nums text-sky-400">
                      {fmt(acc.tokensUsedByOwner)}
                    </td>

                    <td className="px-4 py-3 text-right font-medium tabular-nums text-amber-400">
                      {fmt(acc.tokensUsedByOthers)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-zinc-100">
                      {fmt(total)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-400">
                      {fmtUsd(costUsd)}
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
