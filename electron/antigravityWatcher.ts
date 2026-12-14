import fs from 'node:fs';
import path from 'node:path';
import chokidar, { FSWatcher } from 'chokidar';

export function getAntigravityStatePath(): string {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  return path.join(home, '.gemini', 'antigravity', 'antigravity_state.pbtxt');
}

export function extractActiveEmailFromState(statePath = getAntigravityStatePath()): string | null {
  if (!fs.existsSync(statePath)) return null;
  try {
    const content = fs.readFileSync(statePath, 'utf-8');
    const match = content.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    return match ? match[0].toLowerCase() : null;
  } catch {
    return null;
  }
}

export class AntigravityWatcher {
  private watcher: FSWatcher | null = null;
  private statePath: string;

  constructor(statePath = getAntigravityStatePath()) {
    this.statePath = statePath;
  }

  start(onEmailDetected: (email: string | null) => void): void {
    onEmailDetected(extractActiveEmailFromState(this.statePath));

    if (!fs.existsSync(path.dirname(this.statePath))) return;
    this.watcher = chokidar.watch(this.statePath, {
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 400, pollInterval: 150 }
    });

    this.watcher.on('change', () => {
      onEmailDetected(extractActiveEmailFromState(this.statePath));
    });
    this.watcher.on('add', () => {
      onEmailDetected(extractActiveEmailFromState(this.statePath));
    });
  }

  stop(): void {
    if (this.watcher) {
      void this.watcher.close();
      this.watcher = null;
    }
  }
}
