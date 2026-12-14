import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ChromeProfileInfo } from './types';

export function getChromeUserDataDir(): string {
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local');
    return path.join(localAppData, 'Google', 'Chrome', 'User Data');
  }
  if (process.platform === 'darwin') {
    return path.join(process.env.HOME || '', 'Library', 'Application Support', 'Google', 'Chrome');
  }
  return path.join(process.env.HOME || '', '.config', 'google-chrome');
}

export function scanChromeProfiles(userDataDir = getChromeUserDataDir()): ChromeProfileInfo[] {
  const localStatePath = path.join(userDataDir, 'Local State');
  if (!fs.existsSync(localStatePath)) {
    return [];
  }

  try {
    const raw = fs.readFileSync(localStatePath, 'utf-8');
    const parsed = JSON.parse(raw) as {
      profile?: {
        info_cache?: Record<string, { name?: string; user_name?: string }>;
      };
    };

    const cache = parsed.profile?.info_cache;
    if (!cache) return [];

    return Object.entries(cache)
      .map(([dirName, info]) => ({
        profileDirName: dirName,
        fullPath: path.join(userDataDir, dirName),
        name: info.name || dirName,
        userName: info.user_name || ''
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

function findChromeExecutable(): string | null {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(process.env['PROGRAMFILES'] || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe')
    ];
    return candidates.find((p) => fs.existsSync(p)) ?? null;
  }
  if (process.platform === 'darwin') {
    const macPath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    return fs.existsSync(macPath) ? macPath : null;
  }
  return 'google-chrome';
}

export function openChromeProfile(profileDirName: string, url?: string): { ok: boolean; message?: string } {
  const exe = findChromeExecutable();
  if (!exe) {
    return { ok: false, message: 'Không tìm thấy Google Chrome trên máy.' };
  }
  const args: string[] = [];
  if (profileDirName) args.push(`--profile-directory=${profileDirName}`);
  if (url) args.push(url);
  const child = spawn(exe, args, {
    detached: true,
    stdio: 'ignore'
  });
  child.unref();
  return { ok: true };
}
