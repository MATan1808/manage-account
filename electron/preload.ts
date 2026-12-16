import { contextBridge, ipcRenderer } from 'electron';
import { AccountRecord, ManageAccountApi } from './types';

const api: ManageAccountApi = {
  getAccounts: () => ipcRenderer.invoke('accounts:list'),
  getSummary: () => ipcRenderer.invoke('accounts:summary'),
  getUsageAnalytics: (days) => ipcRenderer.invoke('usage:analytics', days),
  refreshPricing: () => ipcRenderer.invoke('pricing:refresh'),
  createAccount: (input) => ipcRenderer.invoke('accounts:create', input),
  loginWithGoogle: () => ipcRenderer.invoke('google:login'),
  openGoogleSession: (accountId) => ipcRenderer.invoke('google:openSession', accountId),
  inspectGoogleFamily: (accountId) => ipcRenderer.invoke('google:inspectFamily', accountId),
  getOAuthSettings: () => ipcRenderer.invoke('oauth:getSettings'),
  saveOAuthSettings: (settings) => ipcRenderer.invoke('oauth:saveSettings', settings),
  startOAuthConnect: (chromeProfileDir) => ipcRenderer.invoke('oauth:start', chromeProfileDir),
  submitOAuthCallbackUrl: (callbackUrl) => ipcRenderer.invoke('oauth:submitCallback', callbackUrl),
  cancelOAuthConnect: () => ipcRenderer.invoke('oauth:cancel'),
  onOAuthCompleted: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, acc: AccountRecord) => cb(acc);
    ipcRenderer.on('oauth:completed', listener);
    return () => ipcRenderer.removeListener('oauth:completed', listener);
  },
  openUrlInChrome: (url, profileDir) => ipcRenderer.invoke('chrome:openUrl', url, profileDir),
  updateAccount: (input) => ipcRenderer.invoke('accounts:update', input),
  deleteAccount: (id) => ipcRenderer.invoke('accounts:delete', id),
  syncAccountNow: (id) => ipcRenderer.invoke('accounts:syncOne', id),
  syncAllAccounts: () => ipcRenderer.invoke('accounts:syncAll'),
  recordUsage: (payload) => ipcRenderer.invoke('accounts:recordUsage', payload),
  scanChromeProfiles: () => ipcRenderer.invoke('chrome:scan'),
  openChromeProfile: (profileDir) => ipcRenderer.invoke('chrome:open', profileDir),
  exportProfiles: (payload) => ipcRenderer.invoke('bundle:export', payload),
  importProfiles: (payload) => ipcRenderer.invoke('bundle:import', payload),
  importFrom9Router: () => ipcRenderer.invoke('9router:import'),
  getAntigravityActiveEmail: () => ipcRenderer.invoke('anti:getActive'),
  setAntigravityActiveEmail: (email) => ipcRenderer.invoke('anti:setActive', email),
  onAccountsUpdated: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, accounts: AccountRecord[]) => cb(accounts);
    ipcRenderer.on('accounts:updated', listener);
    return () => {
      ipcRenderer.removeListener('accounts:updated', listener);
    };
  }
};

contextBridge.exposeInMainWorld('manageAccountApi', api);
