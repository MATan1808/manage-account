import React from 'react';
import { Activity, Cpu, ShieldCheck, Users } from 'lucide-react';
import type { DashboardSummary } from '../../electron/types';

interface SummaryBarProps {
  summary: DashboardSummary;
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export const SummaryBar: React.FC<SummaryBarProps> = ({ summary }) => {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl border border-zinc-800 bg-surface-900 p-4">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Tổng tài khoản &amp; Còn Quota</span>
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-zinc-100">{summary.totalAccounts}</span>
          <span className="text-xs text-emerald-400">
            {summary.activeWithQuota5h} còn 5h · {summary.activeWithQuota1w} còn 1w
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-surface-900 p-4">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Đang dùng trên Antigravity</span>
          <Activity className="h-4 w-4 text-indigo-400" />
        </div>
        <div className="mt-2 truncate text-sm font-medium text-indigo-300">
          {summary.activeAntigravityEmail || 'Chưa phát hiện tài khoản Active'}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500">Theo dõi trạng thái cục bộ real-time</div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-surface-900 p-4">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Token Anh Tân đã dùng</span>
          <Cpu className="h-4 w-4 text-sky-400" />
        </div>
        <div className="mt-2 text-2xl font-semibold text-zinc-100">
          {formatNumber(summary.totalTokensOwner)}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500">Tiêu hao trên máy chính</div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-surface-900 p-4">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Token Người khác dùng</span>
          <Users className="h-4 w-4 text-amber-400" />
        </div>
        <div className="mt-2 text-2xl font-semibold text-zinc-100">
          {formatNumber(summary.totalTokensOthers)}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500">Tài khoản được chia sẻ / gắn nhãn</div>
      </div>
    </div>
  );
};
