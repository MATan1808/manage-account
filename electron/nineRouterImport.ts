import fs from 'node:fs';
import path from 'node:path';
import initSqlJs from 'sql.js';

export interface NineRouterAntigravityEntry {
  email: string;
  accessToken: string;
  refreshToken: string;
  projectId: string;
}

export function getDefault9RouterDbPath(): string {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Roaming');
    return path.join(appData, '9router', 'db', 'data.sqlite');
  }
  return path.join(process.env.HOME || '', '.9router', 'db', 'data.sqlite');
}

export async function readAntigravityFrom9Router(
  dbPath = getDefault9RouterDbPath(),
  wasmPath?: string
): Promise<NineRouterAntigravityEntry[]> {
  if (!fs.existsSync(dbPath)) {
    throw new Error(`Không tìm thấy database 9Router tại: ${dbPath}`);
  }

  const SQL = await initSqlJs(wasmPath ? { locateFile: () => wasmPath } : undefined);
  const buffer = fs.readFileSync(dbPath);
  const db = new SQL.Database(buffer);

  try {
    const stmt = db.prepare(
      'SELECT email, data FROM providerConnections WHERE provider = "antigravity"'
    );
    const entries: NineRouterAntigravityEntry[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject() as { email?: string; data?: string };
      const email = (row.email || '').trim().toLowerCase();
      if (!email) continue;
      let parsed: { accessToken?: string; refreshToken?: string; projectId?: string } = {};
      try {
        parsed = row.data ? (JSON.parse(row.data) as typeof parsed) : {};
      } catch {
        parsed = {};
      }
      if (!parsed.accessToken && !parsed.refreshToken) continue;
      entries.push({
        email,
        accessToken: parsed.accessToken || '',
        refreshToken: parsed.refreshToken || '',
        projectId: parsed.projectId || 'aicode-consumers'
      });
    }
    stmt.free();
    return entries;
  } finally {
    db.close();
  }
}
