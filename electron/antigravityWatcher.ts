import fs from 'node:fs';
import path from 'node:path';
import chokidar, { FSWatcher } from 'chokidar';

export function getAntigravityAppStoragePath(): string {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Roaming');
    return path.join(appData, 'Antigravity', 'app_storage.json');
  }
  if (process.platform === 'darwin') {
    return path.join(process.env.HOME || '', 'Library', 'Application Support', 'Antigravity', 'app_storage.json');
  }
  return path.join(process.env.HOME || '', '.config', 'Antigravity', 'app_storage.json');
}

export function extractActiveEmailFromState(storagePath = getAntigravityAppStoragePath()): string | null {
  if (!fs.existsSync(storagePath)) return null;
  try {
    const content = fs.readFileSync(storagePath, 'utf-8');
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const username = parsed['agy.onboarding.lastLoginUsername'];
    if (typeof username === 'string' && username.includes('@')) {
      return username.trim().toLowerCase();
    }
    return null;
  } catch {
    return null;
  }
}

export class AntigravityWatcher {
  private watcher: FSWatcher | null = null;
  private storagePath: string;

  constructor(storagePath = getAntigravityAppStoragePath()) {
    this.storagePath = storagePath;
  }

  start(onEmailDetected: (email: string | null) => void): void {
    onEmailDetected(extractActiveEmailFromState(this.storagePath));

    if (!fs.existsSync(path.dirname(this.storagePath))) return;
    this.watcher = chokidar.watch(this.storagePath, {
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 300, pollInterval: 150 }
    });

    this.watcher.on('change', () => {
      onEmailDetected(extractActiveEmailFromState(this.storagePath));
    });
    this.watcher.on('add', () => {
      onEmailDetected(extractActiveEmailFromState(this.storagePath));
    });
  }

  stop(): void {
    if (this.watcher) {
      void this.watcher.close();
      this.watcher = null;
    }
  }
}
