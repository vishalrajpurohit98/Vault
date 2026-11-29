import * as XLSX from 'xlsx';
import {
  decryptJSON,
  deriveMasterKey,
  encryptJSON,
  generateSalt,
} from './crypto';
import {
  DecryptedVaultPayload,
  VAULT_CONSTRAINTS,
  VaultCategory,
  VaultItem,
} from '../types/vault';

export type FontPreset = 'industrial' | 'technical' | 'geometric' | 'editorial';

export const FONT_PRESETS: Array<{
  id: FontPreset;
  name: string;
  description: string;
}> = [
  {
    id: 'industrial',
    name: 'Industrial Mono',
    description: 'Oswald + Space Mono',
  },
  {
    id: 'technical',
    name: 'Technical Sans',
    description: 'Plus Jakarta Sans + Public Sans',
  },
  {
    id: 'geometric',
    name: 'Modern Geometric',
    description: 'Outfit + DM Sans',
  },
  {
    id: 'editorial',
    name: 'Editorial Serif',
    description: 'Fraunces + Lora',
  },
];

export interface BackupEntry {
  category: VaultCategory;
  favorite: boolean;
  payload: DecryptedVaultPayload;
}

interface EncryptedBackupFile {
  format: 'keystone-encrypted-backup-v1';
  exportedAt: string;
  kdfIterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  itemCount: number;
}

interface LocalSnapshotRecord {
  savedAt: string;
  itemCount: number;
  iv: string;
  ciphertext: string;
}

export interface LocalSnapshotMeta {
  savedAt: string;
  itemCount: number;
}

export function exportPasswordsToExcel(items: VaultItem[]): void {
  const wb = XLSX.utils.book_new();

  const logins = items
    .filter((i) => i.category === 'login')
    .map((i) => ({
      Title: i.payload.title || '',
      Username: i.payload.username || '',
      Password: i.payload.password || '',
      Website: i.payload.url || '',
      'TOTP Secret': i.payload.totpSecret || '',
      Favorite: i.favorite ? 'Yes' : 'No',
      Notes: i.payload.notes || '',
      'Updated At': i.updatedAt.toISOString(),
    }));

  const cards = items
    .filter((i) => i.category === 'card')
    .map((i) => ({
      Title: i.payload.title || '',
      Cardholder: i.payload.cardholderName || '',
      'Card Number': i.payload.cardNumber || '',
      Expiration: i.payload.cardExpiry || '',
      CVV: i.payload.cardCvv || '',
      Favorite: i.favorite ? 'Yes' : 'No',
      Notes: i.payload.notes || '',
      'Updated At': i.updatedAt.toISOString(),
    }));

  const others = items
    .filter((i) => i.category === 'note' || i.category === 'identity')
    .map((i) => ({
      Category: i.category,
      Title: i.payload.title || '',
      'Full Name': i.payload.identityFullName || '',
      Email: i.payload.identityEmail || '',
      Phone: i.payload.identityPhone || '',
      Address: i.payload.identityAddress || '',
      Notes: i.payload.notes || '',
      Favorite: i.favorite ? 'Yes' : 'No',
      'Updated At': i.updatedAt.toISOString(),
    }));

  const loginRows =
    logins.length > 0
      ? logins
      : [
          {
            Title: '',
            Username: '',
            Password: '',
            Website: '',
            'TOTP Secret': '',
            Favorite: '',
            Notes: '',
            'Updated At': '',
          },
        ];

  const loginSheet = XLSX.utils.json_to_sheet(loginRows);
  loginSheet['!cols'] = [
    { wch: 24 },
    { wch: 28 },
    { wch: 26 },
    { wch: 32 },
    { wch: 22 },
    { wch: 10 },
    { wch: 32 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, loginSheet, 'Logins');

  if (cards.length > 0) {
    const cardSheet = XLSX.utils.json_to_sheet(cards);
    cardSheet['!cols'] = [
      { wch: 22 },
      { wch: 24 },
      { wch: 22 },
      { wch: 12 },
      { wch: 8 },
      { wch: 10 },
      { wch: 28 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, cardSheet, 'Payment Cards');
  }

  if (others.length > 0) {
    const otherSheet = XLSX.utils.json_to_sheet(others);
    otherSheet['!cols'] = [
      { wch: 12 },
      { wch: 24 },
      { wch: 24 },
      { wch: 26 },
      { wch: 18 },
      { wch: 32 },
      { wch: 36 },
      { wch: 10 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, otherSheet, 'Notes & Identities');
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `keystone-vault-passwords-${dateTag}.xlsx`);
}

export async function downloadEncryptedBackupFile(
  items: VaultItem[],
  passphrase: string
): Promise<void> {
  const salt = generateSalt();
  const iterations = VAULT_CONSTRAINTS.DEFAULT_KDF_ITERATIONS;
  const backupKey = await deriveMasterKey(passphrase, salt, iterations);
  const entries: BackupEntry[] = items.map((item) => ({
    category: item.category,
    favorite: item.favorite,
    payload: item.payload,
  }));

  const { iv, ciphertext } = await encryptJSON(backupKey, { items: entries });

  const fileObj: EncryptedBackupFile = {
    format: 'keystone-encrypted-backup-v1',
    exportedAt: new Date().toISOString(),
    kdfIterations: iterations,
    salt,
    iv,
    ciphertext,
    itemCount: entries.length,
  };

  const blob = new Blob([JSON.stringify(fileObj, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `keystone-vault-backup-${new Date().toISOString().slice(0, 10)}.ksvault.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function isEncryptedBackupContent(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as Partial<EncryptedBackupFile>;
    return parsed.format === 'keystone-encrypted-backup-v1';
  } catch {
    return false;
  }
}

export async function decryptEncryptedBackupContent(
  text: string,
  passphrase: string
): Promise<BackupEntry[]> {
  const parsed = JSON.parse(text) as EncryptedBackupFile;
  if (parsed.format !== 'keystone-encrypted-backup-v1') {
    throw new Error('Invalid encrypted backup format.');
  }

  const key = await deriveMasterKey(
    passphrase,
    parsed.salt,
    parsed.kdfIterations
  );
  const decrypted = await decryptJSON<{ items?: BackupEntry[] }>(
    key,
    parsed.iv,
    parsed.ciphertext
  );

  if (!Array.isArray(decrypted.items)) {
    throw new Error('Backup payload is corrupted.');
  }

  return decrypted.items.filter((entry) => Boolean(entry.payload?.title));
}

function getLocalSnapshotStorageKey(uid: string): string {
  return `keystone_local_snapshot_${uid}`;
}

export function getLocalSnapshotMeta(uid: string): LocalSnapshotMeta | null {
  try {
    const raw = localStorage.getItem(getLocalSnapshotStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalSnapshotRecord>;
    if (!parsed.savedAt || typeof parsed.itemCount !== 'number') return null;
    return {
      savedAt: parsed.savedAt,
      itemCount: parsed.itemCount,
    };
  } catch {
    return null;
  }
}

export async function saveLocalSnapshot(
  uid: string,
  key: CryptoKey,
  items: VaultItem[]
): Promise<LocalSnapshotMeta> {
  const entries: BackupEntry[] = items.map((item) => ({
    category: item.category,
    favorite: item.favorite,
    payload: item.payload,
  }));

  const { iv, ciphertext } = await encryptJSON(key, { items: entries });
  const record: LocalSnapshotRecord = {
    savedAt: new Date().toISOString(),
    itemCount: entries.length,
    iv,
    ciphertext,
  };

  localStorage.setItem(getLocalSnapshotStorageKey(uid), JSON.stringify(record));
  return {
    savedAt: record.savedAt,
    itemCount: record.itemCount,
  };
}

export async function decryptLocalSnapshot(
  uid: string,
  key: CryptoKey
): Promise<BackupEntry[]> {
  const raw = localStorage.getItem(getLocalSnapshotStorageKey(uid));
  if (!raw) {
    throw new Error('No local snapshot found on this device.');
  }
  const parsed = JSON.parse(raw) as LocalSnapshotRecord;
  const decrypted = await decryptJSON<{ items?: BackupEntry[] }>(
    key,
    parsed.iv,
    parsed.ciphertext
  );
  if (!Array.isArray(decrypted.items)) {
    throw new Error('Local snapshot could not be read.');
  }
  return decrypted.items.filter((entry) => Boolean(entry.payload?.title));
}

export function clearLocalSnapshot(uid: string): void {
  localStorage.removeItem(getLocalSnapshotStorageKey(uid));
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseExtraPairs(extraRaw: string): {
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  formattedLines: string[];
} {
  if (!extraRaw.trim()) {
    return { formattedLines: [] };
  }
  const parts = extraRaw
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);

  let cardNumber: string | undefined;
  let cardExpiry: string | undefined;
  let cardCvv: string | undefined;
  const formattedLines: string[] = [];

  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const k = part.slice(0, eqIdx).trim();
      const v = part.slice(eqIdx + 1).trim();
      const kNorm = k.toLowerCase();
      if (kNorm === 'card no' || kNorm === 'card number') {
        cardNumber = v;
      } else if (kNorm === 'expiry' || kNorm === 'exp' || kNorm === 'expiration') {
        cardExpiry = v;
      } else if (kNorm === 'cvv' || kNorm === 'cvc') {
        cardCvv = v;
      }
      formattedLines.push(`${k}: ${v}`);
    } else {
      formattedLines.push(part);
    }
  }

  return { cardNumber, cardExpiry, cardCvv, formattedLines };
}

export function mapRowsToBackupEntries(
  rows: Array<Record<string, unknown>>
): BackupEntry[] {
  const entries: BackupEntry[] = [];

  for (const rawRow of rows) {
    const normalized: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawRow)) {
      const cleanKey = normalizeHeader(key);
      if (!cleanKey) continue;
      normalized[cleanKey] = String(val ?? '').trim();
    }

    const title =
      normalized.title ||
      normalized.name ||
      normalized.service ||
      normalized.website ||
      normalized.url ||
      '';
    const username =
      normalized.username ||
      normalized.loginusername ||
      normalized.email ||
      normalized.user ||
      '';
    const passwordRaw =
      normalized.password || normalized.loginpassword || normalized.pass || '';
    const password = passwordRaw === '***' ? '' : passwordRaw;
    const url = normalized.url || normalized.website || normalized.link || '';
    const totpSecret = normalized.totpsecret || normalized.totp || '';
    const sheetCategory = normalized.category || '';
    const tags = normalized.tags || '';
    const baseNotes = normalized.notes || normalized.note || normalized.extra1 || '';
    const extraRaw =
      normalized.extralabelvalue ||
      normalized.extra ||
      normalized.additional ||
      normalized.details ||
      '';
    const favVal = (normalized.favorite || normalized.fav || '').toLowerCase();
    const favorite = favVal === 'yes' || favVal === 'true' || favVal === '1';

    if (!title && !username && !password && !extraRaw) {
      continue;
    }

    const extraParsed = parseExtraPairs(extraRaw);
    const hasCardTag =
      tags.toLowerCase().includes('#card') ||
      sheetCategory.toLowerCase() === 'card' ||
      (Boolean(extraParsed.cardNumber) &&
        title.toLowerCase().includes('card'));

    let category: VaultCategory = 'login';
    if (hasCardTag && extraParsed.cardNumber) {
      category = 'card';
    } else if (sheetCategory.toLowerCase() === 'identity') {
      category = 'identity';
    } else if (
      sheetCategory.toLowerCase() === 'note' ||
      (!username && !password && !url && !extraParsed.cardNumber && (baseNotes || extraRaw))
    ) {
      category = 'note';
    }

    const noteSections: string[] = [];
    if (sheetCategory) noteSections.push(`Category: ${sheetCategory}`);
    if (tags) noteSections.push(`Tags: ${tags}`);
    if (baseNotes) noteSections.push(baseNotes);
    if (extraParsed.formattedLines.length > 0) {
      noteSections.push(extraParsed.formattedLines.join('\n'));
    }
    if (passwordRaw === '***') {
      noteSections.push('Password masked (***) in source sheet.');
    }

    entries.push({
      category,
      favorite,
      payload: {
        title: title || username || 'Imported Entry',
        username: username || undefined,
        password: password || undefined,
        url: url || undefined,
        totpSecret: totpSecret || undefined,
        cardNumber: extraParsed.cardNumber || undefined,
        cardExpiry: extraParsed.cardExpiry || undefined,
        cardCvv: extraParsed.cardCvv || undefined,
        notes: noteSections.join('\n').slice(0, 8192) || undefined,
        passwordUpdatedAt: Date.now(),
      },
    });
  }

  return entries;
}

export function parseSpreadsheetBuffer(buffer: ArrayBuffer): BackupEntry[] {
  const wb = XLSX.read(buffer, { type: 'array' });
  const allEntries: BackupEntry[] = [];

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });
    const parsed = mapRowsToBackupEntries(rows);
    allEntries.push(...parsed);
  }

  return allEntries;
}

export function parseDelimitedText(text: string): BackupEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const firstLine = lines[0];
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = tabCount > commaCount ? '\t' : ',';

  const headers = parseDelimitedLine(firstLine, delimiter).map((h) => h.trim());
  const rows: Array<Record<string, unknown>> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseDelimitedLine(lines[i], delimiter);
    const rowObj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      if (h) rowObj[h] = cols[idx] ?? '';
    });
    rows.push(rowObj);
  }

  return mapRowsToBackupEntries(rows);
}
