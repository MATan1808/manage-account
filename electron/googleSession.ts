import { BrowserWindow } from 'electron';
import { v4 as uuidv4 } from 'uuid';
import { BillingType, FarmMemberInfo, FarmRole, GoogleLoginResult, PlanTier } from './types';

interface ExtractedPageInfo {
  email: string | null;
  displayName: string | null;
  planTier: PlanTier;
}

const EXTRACT_SCRIPT = `(() => {
  const result = { email: null, displayName: null, planTier: 'free' };
  const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})/;

  // 1. Check Google account button aria-label or data-email
  const accountEls = document.querySelectorAll('[aria-label*="@"], [data-email], a[href*="SignOutOptions"]');
  for (const el of accountEls) {
    const dataEmail = el.getAttribute('data-email');
    if (dataEmail && emailRegex.test(dataEmail)) {
      result.email = dataEmail.toLowerCase();
    }
    const label = el.getAttribute('aria-label') || '';
    const match = label.match(emailRegex);
    if (match) {
      result.email = match[1].toLowerCase();
      const namePart = label.replace(/^(Google Account:|Tài khoản Google:)\\s*/i, '').split('(')[0].trim();
      if (namePart && !namePart.includes('@')) {
        result.displayName = namePart;
      }
      break;
    }
  }

  // 2. Fallback scan visible header text for email
  if (!result.email) {
    const bodyText = document.body ? document.body.innerText.slice(0, 6000) : '';
    const m = bodyText.match(emailRegex);
    if (m) result.email = m[1].toLowerCase();
  }

  // 3. Detect plan tier from visible UI badges (Gemini / Google One)
  const text = (document.body ? document.body.innerText : '').toLowerCase();
  if (text.includes('ai ultra') || text.includes('google ai ultra')) {
    result.planTier = 'ultra';
  } else if (text.includes('ai pro') || text.includes('google ai pro') || text.includes('gemini advanced')) {
    result.planTier = 'pro';
  } else if (text.includes('ai plus') || text.includes('google ai plus')) {
    result.planTier = 'plus';
  } else {
    result.planTier = 'free';
  }

  return result;
})();`;

async function tryExtractFromWindow(win: BrowserWindow): Promise<ExtractedPageInfo | null> {
  if (win.isDestroyed()) return null;
  try {
    const info = (await win.webContents.executeJavaScript(EXTRACT_SCRIPT, true)) as ExtractedPageInfo;
    return info;
  } catch {
    return null;
  }
}

export async function loginAndExtractGoogleAccount(parent: BrowserWindow | null): Promise<GoogleLoginResult | null> {
  const sessionPartition = `persist:google-${uuidv4()}`;

  return new Promise((resolve) => {
    let resolved = false;
    let latestDetected: ExtractedPageInfo | null = null;

    const win = new BrowserWindow({
      width: 540,
      height: 740,
      parent: parent ?? undefined,
      title: 'Đăng nhập Google — Tự động nhận diện tài khoản & gói',
      backgroundColor: '#09090b',
      webPreferences: {
        partition: sessionPartition,
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const finish = (result: GoogleLoginResult | null) => {
      if (resolved) return;
      resolved = true;
      if (!win.isDestroyed()) {
        win.close();
      }
      resolve(result);
    };

    const inspectPage = async () => {
      if (win.isDestroyed() || resolved) return;
      const url = win.webContents.getURL();
      if (!url.includes('gemini.google.com') && !url.includes('myaccount.google.com')) {
        return;
      }

      // Wait briefly for Gemini header & subscription badge to render
      await new Promise((r) => setTimeout(r, 1500));
      const info = await tryExtractFromWindow(win);
      if (info && info.email) {
        latestDetected = info;
        if (url.includes('gemini.google.com')) {
          const billingType: BillingType = info.planTier === 'free' ? 'free' : 'paid';
          finish({
            email: info.email,
            displayName: info.displayName || info.email,
            planTier: info.planTier,
            billingType,
            sessionPartition
          });
        }
      }
    };

    win.webContents.on('did-finish-load', () => {
      void inspectPage();
    });
    win.webContents.on('did-navigate-in-page', () => {
      void inspectPage();
    });

    win.on('closed', () => {
      if (!resolved) {
        if (latestDetected?.email) {
          const billingType: BillingType = latestDetected.planTier === 'free' ? 'free' : 'paid';
          resolved = true;
          resolve({
            email: latestDetected.email,
            displayName: latestDetected.displayName || latestDetected.email,
            planTier: latestDetected.planTier,
            billingType,
            sessionPartition
          });
        } else {
          resolved = true;
          resolve(null);
        }
      }
    });

    void win.loadURL('https://accounts.google.com/ServiceLogin?continue=https://gemini.google.com/app');
  });
}

export async function openAndSyncAccountSession(
  parent: BrowserWindow | null,
  sessionPartition: string,
  email: string
): Promise<{ planTier: PlanTier; billingType: BillingType } | null> {
  return new Promise((resolve) => {
    let latestPlan: { planTier: PlanTier; billingType: BillingType } | null = null;

    const win = new BrowserWindow({
      width: 1120,
      height: 780,
      parent: parent ?? undefined,
      title: `Phiên Google: ${email}`,
      backgroundColor: '#09090b',
      webPreferences: {
        partition: sessionPartition,
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const inspect = async () => {
      if (win.isDestroyed()) return;
      const url = win.webContents.getURL();
      if (!url.includes('myaccount.google.com') && !url.includes('gemini.google.com') && !url.includes('one.google.com')) return;
      await new Promise((r) => setTimeout(r, 1500));
      const info = await tryExtractFromWindow(win);
      if (info && !url.includes('myaccount.google.com')) {
        latestPlan = {
          planTier: info.planTier,
          billingType: info.planTier === 'free' ? 'free' : 'paid'
        };
      }
    };

    win.webContents.on('did-finish-load', () => {
      void inspect();
    });

    win.on('closed', () => {
      resolve(latestPlan);
    });

    void win.loadURL('https://myaccount.google.com/');
  });
}

const FAMILY_EXTRACT_SCRIPT = `(() => {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/g;
  const text = document.body ? document.body.innerText : '';
  const lower = text.toLowerCase();

  let farmRole = 'none';
  if (
    lower.includes('family manager') ||
    lower.includes('người quản lý gia đình') ||
    lower.includes('send invitations') ||
    lower.includes('gửi lời mời') ||
    lower.includes('invite family') ||
    lower.includes('mời thành viên')
  ) {
    farmRole = 'owner';
  } else if (
    lower.includes('family member') ||
    lower.includes('thành viên gia đình') ||
    lower.includes('leave family group') ||
    lower.includes('rời khỏi nhóm gia đình')
  ) {
    farmRole = 'member';
  }

  const emails = Array.from(new Set((text.match(emailRegex) || []).map((e) => e.toLowerCase())));
  const members = emails.map((email) => ({ email, name: email.split('@')[0] }));
  return { farmRole, members };
})();`;

export async function inspectGoogleFamily(
  parent: BrowserWindow | null,
  sessionPartition: string,
  ownerEmail: string
): Promise<{ farmRole: FarmRole; farmOwnerEmail: string | null; farmMembers: FarmMemberInfo[] } | null> {
  return new Promise((resolve) => {
    let detected: { farmRole: FarmRole; members: FarmMemberInfo[] } | null = null;

    const win = new BrowserWindow({
      width: 980,
      height: 760,
      parent: parent ?? undefined,
      title: `Kiểm tra Google Family (Chủ Farm): ${ownerEmail}`,
      backgroundColor: '#09090b',
      webPreferences: {
        partition: sessionPartition,
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const inspect = async () => {
      if (win.isDestroyed()) return;
      const url = win.webContents.getURL();
      if (!url.includes('families.google.com')) return;
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const res = (await win.webContents.executeJavaScript(FAMILY_EXTRACT_SCRIPT, true)) as {
          farmRole: FarmRole;
          members: FarmMemberInfo[];
        };
        if (res) {
          detected = res;
        }
      } catch {
        // Ignore transient DOM error
      }
    };

    win.webContents.on('did-finish-load', () => {
      void inspect();
    });
    win.webContents.on('did-navigate-in-page', () => {
      void inspect();
    });

    win.on('closed', () => {
      if (!detected) {
        resolve(null);
        return;
      }
      const lowerOwner = ownerEmail.trim().toLowerCase();
      const filteredMembers = detected.members.filter((m) => m.email !== lowerOwner);
      resolve({
        farmRole: detected.farmRole,
        farmOwnerEmail: detected.farmRole === 'owner' ? lowerOwner : null,
        farmMembers: filteredMembers
      });
    });

    void win.loadURL('https://families.google.com/families');
  });
}
