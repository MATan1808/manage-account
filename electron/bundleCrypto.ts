import crypto from 'node:crypto';
import { AccountRecord } from './types';

export interface ExportedAccountEntry {
  email: string;
  displayName: string;
  planTier: AccountRecord['planTier'];
  billingType: AccountRecord['billingType'];
  planStartAt: string | null;
  planExpiresAt: string | null;
  assignedTo: string;
  chromeProfileDir: string;
  notes: string;
}

export interface BundlePayload {
  version: 1;
  exportedAt: string;
  dpapiNotice: string;
  accounts: ExportedAccountEntry[];
}

interface EncryptedEnvelope {
  encrypted: true;
  algorithm: 'aes-256-gcm';
  salt: string;
  iv: string;
  tag: string;
  data: string;
}

interface PlainEnvelope {
  encrypted: false;
  payload: BundlePayload;
}

export function serializeBundle(accounts: AccountRecord[], password?: string): Buffer {
  const payload: BundlePayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    dpapiNotice:
      'Chrome trên Windows mã hóa cookie bằng Windows DPAPI. Khi chuyển sang máy mới hoặc cài lại Windows, hãy mở Chrome Profile từ app và đăng nhập lại 1 lần nếu Google yêu cầu xác minh.',
    accounts: accounts.map((a) => ({
      email: a.email,
      displayName: a.displayName,
      planTier: a.planTier,
      billingType: a.billingType,
      planStartAt: a.planStartAt,
      planExpiresAt: a.planExpiresAt,
      assignedTo: a.assignedTo,
      chromeProfileDir: a.chromeProfileDir,
      notes: a.notes
    }))
  };

  if (!password || password.trim().length === 0) {
    const plain: PlainEnvelope = { encrypted: false, payload };
    return Buffer.from(JSON.stringify(plain, null, 2), 'utf-8');
  }

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(password, salt, 32);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const jsonBytes = Buffer.from(JSON.stringify(payload), 'utf-8');
  const encrypted = Buffer.concat([cipher.update(jsonBytes), cipher.final()]);
  const tag = cipher.getAuthTag();

  const envelope: EncryptedEnvelope = {
    encrypted: true,
    algorithm: 'aes-256-gcm',
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('base64')
  };

  return Buffer.from(JSON.stringify(envelope, null, 2), 'utf-8');
}

export function deserializeBundle(raw: Buffer, password?: string): BundlePayload {
  const parsed = JSON.parse(raw.toString('utf-8')) as EncryptedEnvelope | PlainEnvelope;

  if (!parsed.encrypted) {
    return parsed.payload;
  }

  if (!password || password.trim().length === 0) {
    throw new Error('File backup đã được mã hóa. Vui lòng nhập mật khẩu để giải mã.');
  }

  const salt = Buffer.from(parsed.salt, 'hex');
  const iv = Buffer.from(parsed.iv, 'hex');
  const tag = Buffer.from(parsed.tag, 'hex');
  const key = crypto.scryptSync(password, salt, 32);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(parsed.data, 'base64')),
    decipher.final()
  ]);

  return JSON.parse(decrypted.toString('utf-8')) as BundlePayload;
}
