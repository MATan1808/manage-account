import React, { useEffect, useState } from 'react';
import { X, Chrome } from 'lucide-react';
import type {
  AccountRecord,
  BillingType,
  ChromeProfileInfo,
  CreateAccountInput,
  FarmRole,
  PlanTier,
  UpdateAccountInput
} from '../../electron/types';

interface AccountModalProps {
  open: boolean;
  editingAccount: AccountRecord | null;
  chromeProfiles: ChromeProfileInfo[];
  onClose: () => void;
  onSaveCreate: (input: CreateAccountInput) => Promise<void>;
  onSaveUpdate: (input: UpdateAccountInput) => Promise<void>;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  editingAccount,
  chromeProfiles,
  onClose,
  onSaveCreate,
  onSaveUpdate
}) => {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [planTier, setPlanTier] = useState<PlanTier>('free');
  const [billingType, setBillingType] = useState<BillingType>('free');
  const [planExpiresAt, setPlanExpiresAt] = useState('');
  const [assignedTo, setAssignedTo] = useState('Anh Tân');
  const [chromeProfileDir, setChromeProfileDir] = useState('');
  const [farmRole, setFarmRole] = useState<FarmRole>('none');
  const [farmOwnerEmail, setFarmOwnerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingAccount) {
      setEmail(editingAccount.email);
      setDisplayName(editingAccount.displayName);
      setPlanTier(editingAccount.planTier);
      setBillingType(editingAccount.billingType);
      setPlanExpiresAt(editingAccount.planExpiresAt ? editingAccount.planExpiresAt.slice(0, 10) : '');
      setAssignedTo(editingAccount.assignedTo);
      setChromeProfileDir(editingAccount.chromeProfileDir);
      setFarmRole(editingAccount.farmRole || 'none');
      setFarmOwnerEmail(editingAccount.farmOwnerEmail || '');
      setNotes(editingAccount.notes);
    } else {
      setEmail('');
      setDisplayName('');
      setPlanTier('pro');
      setBillingType('paid');
      setPlanExpiresAt('');
      setAssignedTo('Anh Tân');
      setChromeProfileDir('');
      setFarmRole('none');
      setFarmOwnerEmail('');
      setNotes('');
    }
  }, [editingAccount, open]);

  if (!open) return null;

  const handleSelectProfile = (dirName: string) => {
    setChromeProfileDir(dirName);
    const found = chromeProfiles.find((p) => p.profileDirName === dirName);
    if (found) {
      if (!displayName) setDisplayName(found.name);
      if (!email && found.userName.includes('@')) setEmail(found.userName);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSaving(true);
    try {
      const expiresIso = planExpiresAt ? new Date(`${planExpiresAt}T23:59:59Z`).toISOString() : null;
      if (editingAccount) {
        await onSaveUpdate({
          id: editingAccount.id,
          displayName: displayName.trim() || email.trim(),
          planTier,
          billingType,
          planExpiresAt: expiresIso,
          assignedTo: assignedTo.trim() || 'Anh Tân',
          chromeProfileDir,
          farmRole,
          farmOwnerEmail: farmRole === 'member' ? farmOwnerEmail.trim() || null : farmRole === 'owner' ? email.trim() : null,
          notes
        });
      } else {
        await onSaveCreate({
          email: email.trim(),
          displayName: displayName.trim() || email.trim(),
          planTier,
          billingType,
          planStartAt: null,
          planExpiresAt: expiresIso,
          assignedTo: assignedTo.trim() || 'Anh Tân',
          chromeProfileDir,
          farmRole,
          farmOwnerEmail: farmRole === 'member' ? farmOwnerEmail.trim() || null : farmRole === 'owner' ? email.trim() : null,
          notes
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-surface-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-base font-semibold text-zinc-100">
            {editingAccount ? 'Cập nhật tài khoản' : 'Thêm tài khoản Google / Antigravity'}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-sm">
          {chromeProfiles.length > 0 && (
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <Chrome className="h-3.5 w-3.5 text-sky-400" />
                Chọn nhanh từ Chrome Profile trên máy ({chromeProfiles.length})
              </label>
              <select
                value={chromeProfileDir}
                onChange={(e) => handleSelectProfile(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              >
                <option value="">-- Không chọn / Tự nhập --</option>
                {chromeProfiles.map((p) => (
                  <option key={p.profileDirName} value={p.profileDirName}>
                    {p.name} ({p.profileDirName}) {p.userName ? `— ${p.userName}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Email Google *</label>
              <input
                type="email"
                required
                disabled={Boolean(editingAccount)}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@gmail.com"
                className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Tên hiển thị</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="VD: Tân 360 / Acc Pro 1"
                className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Gói (Real-time)</label>
              <select
                value={planTier}
                onChange={(e) => {
                  const next = e.target.value as PlanTier;
                  setPlanTier(next);
                  setBillingType(next === 'free' ? 'free' : 'paid');
                }}
                className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              >
                <option value="free">Thường (Free)</option>
                <option value="plus">Plus</option>
                <option value="pro">Pro</option>
                <option value="ultra">Ultra</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Loại thanh toán</label>
              <select
                value={billingType}
                onChange={(e) => setBillingType(e.target.value as BillingType)}
                className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              >
                <option value="free">Gói Free</option>
                <option value="paid">Gói Paid</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Ngày hết hạn</label>
              <input
                type="date"
                value={planExpiresAt}
                onChange={(e) => setPlanExpiresAt(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Người đang sử dụng (Đánh dấu)</label>
            <input
              type="text"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="VD: Anh Tân, Nhân viên A..."
              className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">Vai trò Farm (Google Family)</label>
              <select
                value={farmRole}
                onChange={(e) => setFarmRole(e.target.value as FarmRole)}
                className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              >
                <option value="none">Không thuộc Farm</option>
                <option value="owner">Chủ Farm (Family Manager)</option>
                <option value="member">Member trong Farm</option>
              </select>
            </div>

            {farmRole === 'member' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">Email Chủ Farm</label>
                <input
                  type="email"
                  value={farmOwnerEmail}
                  onChange={(e) => setFarmOwnerEmail(e.target.value)}
                  placeholder="chufarm@gmail.com"
                  className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">Ghi chú</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ghi chú thêm về tài khoản hoặc gói..."
              className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : editingAccount ? 'Lưu thay đổi' : 'Thêm tài khoản'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
