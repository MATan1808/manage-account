import React, { useEffect, useState } from 'react';
import { Check, Chrome, Copy, Globe, KeyRound, Loader2, X } from 'lucide-react';
import type { AccountRecord, ChromeProfileInfo } from '../../electron/types';

interface ConnectModalProps {
  open: boolean;
  chromeProfiles: ChromeProfileInfo[];
  onClose: () => void;
  onConnected: (account: AccountRecord) => void;
  onFallbackSessionLogin: () => Promise<void>;
}

export const ConnectModal: React.FC<ConnectModalProps> = ({
  open,
  chromeProfiles,
  onClose,
  onConnected,
  onFallbackSessionLogin
}) => {
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [showConfig, setShowConfig] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState('');
  const [authUrl, setAuthUrl] = useState('');
  const [callbackInput, setCallbackInput] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !window.manageAccountApi) return;
    setErrorMsg(null);
    setAuthUrl('');
    setCallbackInput('');
    setWaiting(false);

    void window.manageAccountApi.getOAuthSettings().then((s) => {
      setClientId(s.clientId);
      setClientSecret(s.clientSecret);
      setShowConfig(!s.clientId);
    });

    const unsub = window.manageAccountApi.onOAuthCompleted((acc) => {
      setWaiting(false);
      onConnected(acc);
      onClose();
    });
    return unsub;
  }, [open, onClose, onConnected]);

  if (!open) return null;

  const handleSaveAndStart = async () => {
    setErrorMsg(null);
    if (!clientId.trim()) {
      setErrorMsg('Vui lòng nhập Google OAuth Client ID (Desktop App).');
      return;
    }
    try {
      await window.manageAccountApi.saveOAuthSettings({
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim()
      });
      setShowConfig(false);
      const session = await window.manageAccountApi.startOAuthConnect(selectedProfile || undefined);
      setAuthUrl(session.authUrl);
      setWaiting(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể khởi tạo phiên OAuth.');
    }
  };

  const handleManualConnect = async () => {
    if (!callbackInput.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const acc = await window.manageAccountApi.submitOAuthCallbackUrl(callbackInput.trim());
      setWaiting(false);
      onConnected(acc);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Callback URL không hợp lệ.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    await window.manageAccountApi.cancelOAuthConnect();
    setWaiting(false);
    onClose();
  };

  const handleCopy = async () => {
    if (!authUrl) return;
    await navigator.clipboard.writeText(authUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-surface-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-base font-semibold text-zinc-100">Connect Google / Antigravity</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              title="Cấu hình OAuth Client ID"
              className="rounded-lg border border-zinc-800 bg-surface-850 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-zinc-600"
            >
              <KeyRound className="mr-1 inline h-3 w-3 text-amber-400" />
              OAuth Config
            </button>
            <button onClick={handleCancel} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          {showConfig && (
            <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-surface-850 p-3.5">
              <p className="text-[11px] text-zinc-400">
                Nhập <b>Google OAuth Client ID</b> (loại Desktop App từ Google Cloud Console) để mở luồng đăng nhập chuẩn 9Router qua Chrome:
              </p>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="xxxx.apps.googleusercontent.com"
                className="w-full rounded-lg border border-zinc-700 bg-surface-900 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              />
              <input
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="Client Secret (tùy chọn với PKCE)"
                className="w-full rounded-lg border border-zinc-700 bg-surface-900 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
              />
            </div>
          )}

          {!waiting && (
            <div className="space-y-3">
              {chromeProfiles.length > 0 && (
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                    <Chrome className="h-3.5 w-3.5 text-sky-400" />
                    Chọn Chrome Profile để mở xác thực ({chromeProfiles.length})
                  </label>
                  <select
                    value={selectedProfile}
                    onChange={(e) => setSelectedProfile(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-zinc-100 outline-none focus:border-indigo-500"
                  >
                    <option value="">Mặc định (Chrome hiện tại)</option>
                    {chromeProfiles.map((p) => (
                      <option key={p.profileDirName} value={p.profileDirName}>
                        {p.name} ({p.profileDirName}) {p.userName ? `— ${p.userName}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSaveAndStart}
                  className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Mở Chrome &amp; Kết nối OAuth (Giống 9r)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    onClose();
                    await onFallbackSessionLogin();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2.5 text-xs font-medium text-emerald-300 hover:border-emerald-500"
                >
                  <Globe className="h-3.5 w-3.5" /> Đăng nhập trực tiếp trong App
                </button>
              </div>
            </div>
          )}

          {waiting && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-surface-850 px-4 py-3 text-zinc-200">
                <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
                <span>Waiting for popup authorization...</span>
              </div>

              <div className="flex items-center gap-3 text-[10px] font-semibold tracking-wider text-zinc-500">
                <div className="h-px flex-1 bg-zinc-800" />
                <span>OR PASTE CALLBACK URL MANUALLY</span>
                <div className="h-px flex-1 bg-zinc-800" />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Step 1: Open this URL in your browser
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={authUrl}
                    className="flex-1 rounded-lg border border-zinc-800 bg-surface-950 px-3 py-2 font-mono text-[11px] text-zinc-300 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-surface-850 px-3 py-2 text-xs text-zinc-200 hover:border-zinc-500"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Step 2: Paste the callback URL here
                </label>
                <p className="mb-1.5 text-[11px] text-zinc-500">
                  After authorization, copy the full URL from your browser.
                </p>
                <input
                  type="text"
                  value={callbackInput}
                  onChange={(e) => setCallbackInput(e.target.value)}
                  placeholder="http://127.0.0.1:.../callback?code=..."
                  className="w-full rounded-lg border border-zinc-700 bg-surface-950 px-3 py-2 font-mono text-[11px] text-zinc-100 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!callbackInput.trim() || submitting}
                  onClick={handleManualConnect}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {submitting ? 'Connecting...' : 'Connect'}
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
