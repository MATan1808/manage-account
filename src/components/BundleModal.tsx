import React, { useState } from 'react';
import { Download, Lock, Upload, X } from 'lucide-react';

interface BundleModalProps {
  open: boolean;
  mode: 'export' | 'import';
  onClose: () => void;
  onConfirm: (password?: string) => Promise<void>;
}

export const BundleModal: React.FC<BundleModalProps> = ({ open, mode, onClose, onConfirm }) => {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onConfirm(password.trim() || undefined);
      setPassword('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-surface-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
            {mode === 'export' ? (
              <>
                <Download className="h-4 w-4 text-emerald-400" /> Xuất Backup Profile (.macc)
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 text-sky-400" /> Nhập Backup Profile (.macc)
              </>
            )}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
          <p className="text-xs leading-relaxed text-zinc-400">
            {mode === 'export'
              ? 'Xuất danh sách tài khoản, nhãn người dùng và cấu hình Chrome Profile. Nhập mật khẩu AES-256 bên dưới để lưu kèm luôn OAuth Token (cài lại Win xong nhập lại là tự kéo quota ngay).'
              : 'Khôi phục danh sách tài khoản từ file .macc và tự động đồng bộ lại quota nếu có token. Lưu ý: Chrome trên Windows mã hóa cookie theo máy (DPAPI), nên sang Windows mới cần đăng nhập lại trên trình duyệt Chrome.'}
          </p>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Lock className="h-3.5 w-3.5 text-amber-400" />
              Mật khẩu mã hóa AES-256 (tùy chọn)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Để trống nếu không đặt mật khẩu"
              className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {busy ? 'Đang xử lý...' : mode === 'export' ? 'Chọn nơi lưu file' : 'Chọn file để nhập'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
