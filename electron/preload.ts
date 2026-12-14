import { contextBridge, ipcRenderer } from 'electron';
import { AccountRecord, ManageAccountApi } from './types';

const api: ManageAccountApi = {
  getAccounts: () => ipcRenderer.invoke('accounts:list'),
  getSummary: () => ipcRenderer.invoke('accounts:summary'),
  createAccount: (input) => ipcRenderer.invoke('accounts:create', input),
  loginWithGoogle: () => ipcRenderer.invoke('google:login'),
  openGoogleSession: (accountId) => ipcRenderer.invoke('google:openSession', accountId),
  updateAccount: (input) => ipcRenderer.invoke('accounts:update', input),
  deleteAccount: (id) => ipcRenderer.invoke('accounts:delete', id),
  syncAccountNow: (id) => ipcRenderer.invoke('accounts:syncOne', id),
  syncAllAccounts: () => ipcRenderer.invoke('accounts:syncAll'),
  recordUsage: (payload) => ipcRenderer.invoke('accounts:recordUsage', payload),
  scanChromeProfiles: () => ipcRenderer.invoke('chrome:scan'),
  openChromeProfile: (profileDir) => ipcRenderer.invoke('chrome:open', profileDir),
  exportProfiles: (payload) => ipcRenderer.invoke('bundle:export', payload),
  importProfiles: (payload) => ipcRenderer.invoke('bundle:import', payload),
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
