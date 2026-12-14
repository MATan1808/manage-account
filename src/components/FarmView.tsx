import React from 'react';
import { Crown, SearchCheck, UserMinus, UserPlus, Users } from 'lucide-react';
import type { AccountRecord, FarmRole } from '../../electron/types';

interface FarmViewProps {
  accounts: AccountRecord[];
  onInspectFamily: (accountId: string) => void;
  onSetFarmRole: (accountId: string, farmRole: FarmRole, farmOwnerEmail: string | null) => Promise<void>;
}

export const FarmView: React.FC<FarmViewProps> = ({
  accounts,
  onInspectFamily,
  onSetFarmRole
}) => {
  const owners = accounts.filter((a) => a.farmRole === 'owner');
  const unassigned = accounts.filter((a) => a.farmRole === 'none');
  const totalLinkedMembers = accounts.filter((a) => a.farmRole === 'member').length;

  const getMembersForOwner = (owner: AccountRecord) => {
    const ownerEmail = owner.email.toLowerCase();
    const linked = accounts.filter(
      (a) => a.farmRole === 'member' && a.farmOwnerEmail?.toLowerCase() === ownerEmail
    );
    const linkedEmails = new Set(linked.map((a) => a.email.toLowerCase()));

    const externalOnly = (owner.farmMembers || []).filter(
      (m) => !linkedEmails.has(m.email.toLowerCase()) && m.email.toLowerCase() !== ownerEmail
    );

    return { linked, externalOnly };
  };

  return (
    <div className="space-y-5">
      {/* Farm Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Số Chủ Farm (Family Manager)</span>
            <Crown className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-zinc-100">{owners.length}</div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Tổng Member đã liên kết</span>
            <Users className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-zinc-100">{totalLinkedMembers}</div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Tài khoản chưa gán Farm</span>
            <UserPlus className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-zinc-100">{unassigned.length}</div>
        </div>
      </div>

      {/* Farm Owner Cards */}
      {owners.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#121216] p-10 text-center">
          <p className="text-sm font-medium text-zinc-300">Chưa có tài khoản Chủ Farm nào</p>
          <p className="mt-1 text-xs text-zinc-500">
            Chọn một tài khoản bên dưới bấm <b>Đặt làm Chủ Farm</b>, hoặc bấm <b>Quét Family</b> để tự đọc từ Google Family.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {owners.map((owner) => {
            const { linked, externalOnly } = getMembersForOwner(owner);
            const totalMembers = linked.length + externalOnly.length;

            return (
              <div key={owner.id} className="rounded-xl border border-amber-500/40 bg-[#141311] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-zinc-800/80 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Crown className="h-4 w-4 text-amber-400" />
                      <span className="text-sm font-semibold text-zinc-100">{owner.displayName}</span>
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        Chủ Farm · {totalMembers}/5
                      </span>
                      <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300">
                        {owner.planTier.toUpperCase()} · {owner.billingType === 'paid' ? 'Paid' : 'Free'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-400">{owner.email}</div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onInspectFamily(owner.id)}
                      title="Mở families.google.com để quét danh sách Member"
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:border-sky-500"
                    >
                      <SearchCheck className="h-3.5 w-3.5" /> Quét Family
                    </button>
                    <button
                      onClick={() => void onSetFarmRole(owner.id, 'none', null)}
                      title="Gỡ vai trò Chủ Farm"
                      className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:border-rose-500 hover:text-rose-400"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Members List */}
                <div className="mt-3 space-y-2">
                  {totalMembers === 0 ? (
                    <p className="text-xs text-zinc-500">
                      Chưa có Member nào. Bấm <b>Quét Family</b> hoặc gán từ danh sách tài khoản bên dưới.
                    </p>
                  ) : (
                    <>
                      {linked.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-zinc-200">{m.displayName}</span>
                            <span className="ml-2 text-zinc-400">{m.email}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-emerald-400">Đã có trong App</span>
                            <button
                              onClick={() => void onSetFarmRole(m.id, 'none', null)}
                              className="text-[11px] text-zinc-500 hover:text-rose-400"
                            >
                              Gỡ
                            </button>
                          </div>
                        </div>
                      ))}

                      {externalOnly.map((m) => (
                        <div
                          key={m.email}
                          className="flex items-center justify-between rounded-lg border border-zinc-800/60 bg-zinc-900/40 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-zinc-300">{m.name}</span>
                            <span className="ml-2 text-zinc-500">{m.email}</span>
                          </div>
                          <span className="text-[11px] text-zinc-500">Member (ngoài app)</span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unassigned Accounts Quick Actions */}
      {unassigned.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-[#121216] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Tài khoản chưa phân loại Farm ({unassigned.length})
          </h3>
          <div className="space-y-2">
            {unassigned.map((acc) => (
              <div
                key={acc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-medium text-zinc-200">{acc.displayName}</span>
                  <span className="ml-2 text-zinc-400">{acc.email}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => void onSetFarmRole(acc.id, 'owner', acc.email)}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
                  >
                    <Crown className="h-3 w-3" /> Đặt làm Chủ Farm
                  </button>

                  {owners.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          void onSetFarmRole(acc.id, 'member', e.target.value);
                        }
                      }}
                      className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 outline-none"
                    >
                      <option value="">-- Gán vào Chủ Farm --</option>
                      {owners.map((o) => (
                        <option key={o.id} value={o.email}>
                          Member của {o.displayName} ({o.email})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    onClick={() => onInspectFamily(acc.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] text-sky-300 hover:border-sky-500"
                  >
                    <SearchCheck className="h-3 w-3" /> Quét Family
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
