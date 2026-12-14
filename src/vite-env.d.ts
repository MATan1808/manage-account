/// <reference types="vite/client" />
import type { ManageAccountApi } from '../electron/types';

declare global {
  interface Window {
    manageAccountApi: ManageAccountApi;
  }
}
