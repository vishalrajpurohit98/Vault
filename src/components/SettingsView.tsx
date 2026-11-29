import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  HardDrive,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  BackupEntry,
  clearLocalSnapshot,
  decryptEncryptedBackupContent,
  decryptLocalSnapshot,
  downloadEncryptedBackupFile,
  exportPasswordsToExcel,
  FONT_PRESETS,
  FontPreset,
  getLocalSnapshotMeta,
  isEncryptedBackupContent,
  LocalSnapshotMeta,
  parseDelimitedText,
  parseSpreadsheetBuffer,
  saveLocalSnapshot,
} from '../lib/backup';
import {
  DecryptedVaultPayload,
  VaultCategory,
  VaultItem,
  VaultMetaDoc,
} from '../types/vault';
import { PWAInstallButton } from './PWAInstallButton';
import { StrengthMeter } from './StrengthMeter';

interface SettingsViewProps {
  uid: string;
  cryptoKey: CryptoKey;
  vaultMeta: VaultMetaDoc;
  items: VaultItem[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  fontPreset: FontPreset;
  onChangeFontPreset: (preset: FontPreset) => void;
  clipboardClearSeconds: number;
  onChangeClipboardClear: (seconds: number) => void;
  onChangeAutoLock: (minutes: number) => Promise<void>;
  onRotateMasterPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<boolean>;
  onImportItems: (
    entries: Array<{
      category: VaultCategory;
      favorite: boolean;
      payload: DecryptedVaultPayload;
    }>
  ) => Promise<number>;
  onReplaceItems: (
    entries: Array<{
      category: VaultCategory;
      favorite: boolean;
      payload: DecryptedVaultPayload;
    }>
  ) => Promise<number>;
  onResetVault: () => Promise<void>;
}

export function SettingsView({
  uid,
  cryptoKey,
  vaultMeta,
  items,
  theme,
  onToggleTheme,
  fontPreset,
  onChangeFontPreset,
  clipboardClearSeconds,
  onChangeClipboardClear,
  onChangeAutoLock,
  onRotateMasterPassword,
  onImportItems,
  onReplaceItems,
  onResetVault,
}: SettingsViewProps) {
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [rotating, setRotating] = useState(false);
  const [rotateStatus, setRotateStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Encrypted local file backup & restore state
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [showBackupPassForm, setShowBackupPassForm] = useState(false);
  const [pendingEncryptedText, setPendingEncryptedText] = useState<string | null>(
    null
  );
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [pendingRestoreEntries, setPendingRestoreEntries] = useState<
    BackupEntry[] | null
  >(null);
  const [restoreBusy, setRestoreBusy] = useState(false);

  // In-browser encrypted local snapshot state
  const [snapshotMeta, setSnapshotMeta] = useState<LocalSnapshotMeta | null>(
    null
  );
  const [snapshotStatus, setSnapshotStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [exportJsonConfirmed, setExportJsonConfirmed] = useState(false);
  const [excelExportConfirmed, setExcelExportConfirmed] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showPasteImport, setShowPasteImport] = useState(false);
  const [pasteImportText, setPasteImportText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [resetPhrase, setResetPhrase] = useState('');
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setSnapshotMeta(getLocalSnapshotMeta(uid));
  }, [uid]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setRotateStatus(null);
    if (newPwd.length < 10) {
      setRotateStatus({
        type: 'error',
        text: 'New master password must be at least 10 characters.',
      });
      return;
    }
    if (newPwd !== confirmPwd) {
      setRotateStatus({
        type: 'error',
        text: 'New passwords do not match.',
      });
      return;
    }

    setRotating(true);
    try {
      const ok = await onRotateMasterPassword(currentPwd, newPwd);
      if (!ok) {
        setRotateStatus({
          type: 'error',
          text: 'Current master password is incorrect.',
        });
      } else {
        setCurrentPwd('');
        setNewPwd('');
        setConfirmPwd('');
        setRotateStatus({
          type: 'success',
          text: `Master password updated and ${items.length} vault items re-encrypted.`,
        });
      }
    } catch (err) {
      setRotateStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to update master password.',
      });
    } finally {
      setRotating(false);
    }
  };

  const handleDownloadEncryptedBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (backupPassphrase.length < 8) {
      setImportStatus({
        type: 'error',
        text: 'Backup passphrase must be at least 8 characters.',
      });
      return;
    }
    await downloadEncryptedBackupFile(items, backupPassphrase);
    setBackupPassphrase('');
    setShowBackupPassForm(false);
    setImportStatus({
      type: 'success',
      text: `Encrypted local backup downloaded (${items.length} items).`,
    });
  };

  const handleSaveLocalSnapshot = async () => {
    setSnapshotStatus(null);
    try {
      const meta = await saveLocalSnapshot(uid, cryptoKey, items);
      setSnapshotMeta(meta);
      setSnapshotStatus({
        type: 'success',
        text: `Saved encrypted local snapshot on this browser (${meta.itemCount} items).`,
      });
    } catch (err) {
      setSnapshotStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to save local snapshot.',
      });
    }
  };

  const handleRestoreLocalSnapshot = async (mode: 'merge' | 'replace') => {
    setSnapshotStatus(null);
    setRestoreBusy(true);
    try {
      const entries = await decryptLocalSnapshot(uid, cryptoKey);
      const count =
        mode === 'replace'
          ? await onReplaceItems(entries)
          : await onImportItems(entries);
      setSnapshotStatus({
        type: 'success',
        text: `${mode === 'replace' ? 'Replaced vault with' : 'Merged'} ${count} items from local browser snapshot.`,
      });
    } catch (err) {
      setSnapshotStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to decrypt local snapshot. Make sure you are using the same master password.',
      });
    } finally {
      setRestoreBusy(false);
    }
  };

  const handleExportJson = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      format: 'keystone-vault-v1',
      items: items.map((item) => ({
        category: item.category,
        favorite: item.favorite,
        payload: item.payload,
      })),
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `keystone-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportJsonConfirmed(false);
  };

  const handleExportExcel = () => {
    exportPasswordsToExcel(items);
    setExcelExportConfirmed(false);
    setImportStatus({
      type: 'success',
      text: `Exported ${items.length} vault entries to Excel (.xlsx).`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(null);
    setPendingEncryptedText(null);
    setPendingRestoreEntries(null);

    try {
      const lowerName = file.name.toLowerCase();
      let entries: BackupEntry[] = [];

      if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        entries = parseSpreadsheetBuffer(buffer);
      } else {
        const text = await file.text();

        if (isEncryptedBackupContent(text)) {
          setPendingEncryptedText(text);
          setRestorePassphrase('');
          return;
        }

        if (lowerName.endsWith('.json')) {
          const parsed = JSON.parse(text) as {
            items?: Array<{
              category?: VaultCategory;
              favorite?: boolean;
              payload?: DecryptedVaultPayload;
            }>;
          };
          if (Array.isArray(parsed.items)) {
            for (const raw of parsed.items) {
              if (raw.payload?.title) {
                entries.push({
                  category: raw.category || 'login',
                  favorite: Boolean(raw.favorite),
                  payload: raw.payload,
                });
              }
            }
          }
        } else {
          entries = parseDelimitedText(text);
        }
      }

      if (entries.length === 0) {
        setImportStatus({
          type: 'error',
          text: 'No valid entries found in the selected file.',
        });
      } else {
        setPendingRestoreEntries(entries);
      }
    } catch (err) {
      setImportStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to parse backup file.',
      });
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleParsePastedRows = () => {
    setImportStatus(null);
    setPendingEncryptedText(null);
    setPendingRestoreEntries(null);

    const trimmed = pasteImportText.trim();
    if (!trimmed) {
      setImportStatus({
        type: 'error',
        text: 'Paste your spreadsheet or CSV rows (including the header line) first.',
      });
      return;
    }

    const entries = parseDelimitedText(trimmed);
    if (entries.length === 0) {
      setImportStatus({
        type: 'error',
        text: 'Could not detect valid rows. Make sure the first line contains column headers like Title, Username, Password.',
      });
      return;
    }

    setPendingRestoreEntries(entries);
    setShowPasteImport(false);
    setPasteImportText('');
  };

  const handleDecryptPendingBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncryptedText) return;
    setImportStatus(null);
    try {
      const entries = await decryptEncryptedBackupContent(
        pendingEncryptedText,
        restorePassphrase
      );
      setPendingEncryptedText(null);
      setRestorePassphrase('');
      setPendingRestoreEntries(entries);
    } catch {
      setImportStatus({
        type: 'error',
        text: 'Incorrect backup passphrase or corrupted backup file.',
      });
    }
  };

  const handleExecuteRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingRestoreEntries) return;
    setRestoreBusy(true);
    setImportStatus(null);
    try {
      const count =
        mode === 'replace'
          ? await onReplaceItems(pendingRestoreEntries)
          : await onImportItems(pendingRestoreEntries);
      setPendingRestoreEntries(null);
      setImportStatus({
        type: 'success',
        text: `${mode === 'replace' ? 'Replaced vault with' : 'Merged'} ${count} encrypted ${count === 1 ? 'item' : 'items'}.`,
      });
    } catch (err) {
      setImportStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to restore backup.',
      });
    } finally {
      setRestoreBusy(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 sm:py-2 text-base sm:text-xs font-mono bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] focus:outline-none focus:border-[#E34A27]';

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 bg-black/[0.02] dark:bg-white/[0.02]">
      <div className="max-w-2xl mx-auto space-y-6 sm:space-y-8 pb-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase tracking-tight">
            Vault Settings
          </h2>
          <p className="text-xs text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1.5">
            Configure typography, session lock timing, local encrypted backups, Excel export, and master key rotation.
          </p>
        </div>

        {/* Typography & Font Selection */}
        <section className="bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-[#E34A27]" />
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Typography & Font Preset
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FONT_PRESETS.map((preset) => {
              const active = fontPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeFontPreset(preset.id)}
                  className={`min-h-[56px] p-3.5 text-left border-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111113] text-[#F8F7F4] border-[#111113] dark:bg-[#F8F7F4] dark:text-[#111113] dark:border-[#F8F7F4]'
                      : 'bg-[#F8F7F4] dark:bg-[#111113] border-[#111113]/40 dark:border-[#F8F7F4]/40 hover:border-[#E34A27]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {preset.name}
                    </span>
                    {active && (
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#E34A27]">
                        Active
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] mt-1 ${
                      active
                        ? 'opacity-80'
                        : 'text-[#111113]/65 dark:text-[#F8F7F4]/65'
                    }`}
                  >
                    {preset.description}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Session & Appearance */}
        <section className="bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] divide-y divide-[#111113]/20 dark:divide-[#F8F7F4]/20">
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider">
                Auto-lock vault on inactivity
              </div>
              <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1">
                Clears the decryption key from memory after idle time.
              </div>
            </div>
            <select
              aria-label="Auto-lock timeout"
              value={vaultMeta.autoLockMinutes}
              onChange={(e) => void onChangeAutoLock(Number(e.target.value))}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-base sm:text-xs font-bold bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] cursor-pointer"
            >
              <option value={5}>5 minutes</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={60}>1 hour</option>
              <option value={0}>Never in session</option>
            </select>
          </div>

          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider">
                Clear clipboard after copying
              </div>
              <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1">
                Overwrites copied passwords in the clipboard automatically.
              </div>
            </div>
            <select
              aria-label="Clipboard clear timeout"
              value={clipboardClearSeconds}
              onChange={(e) => onChangeClipboardClear(Number(e.target.value))}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-base sm:text-xs font-bold bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] cursor-pointer"
            >
              <option value={15}>15 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>60 seconds</option>
              <option value={0}>Off</option>
            </select>
          </div>

          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider">
                Appearance
              </div>
              <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1">
                Switch between light paper and dark obsidian themes.
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </button>
          </div>

          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider">
                Install as Web App (PWA)
              </div>
              <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-1">
                Launch Keystone Vault in a standalone window on desktop or mobile.
              </div>
            </div>
            <PWAInstallButton variant="card" />
          </div>
        </section>

        {/* Local Backup & Restore + Excel Export */}
        <section className="bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] p-4 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#E34A27]" />
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Local Backup, Restore & Excel Export
            </h3>
          </div>

          {/* 1. Download All Passwords in Excel (.xlsx) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#111113]/20 dark:border-[#F8F7F4]/20">
            <div>
              <div className="text-xs font-bold">
                Download all passwords in Excel (.xlsx)
              </div>
              <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-0.5">
                Exports Logins, Cards, and Notes/Identities into formatted spreadsheet tabs.
              </div>
            </div>
            {!excelExportConfirmed ? (
              <button
                type="button"
                onClick={() => setExcelExportConfirmed(true)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel (.xlsx)
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExcelExportConfirmed(false)}
                  className="min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#E34A27] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Download .xlsx
                </button>
              </div>
            )}
          </div>

          {/* 2. Encrypted Local Backup File (.ksvault.json) */}
          <div className="space-y-3 pb-4 border-b border-[#111113]/20 dark:border-[#F8F7F4]/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold">
                  Encrypted local backup file (.ksvault.json)
                </div>
                <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-0.5">
                  Protected with AES-256-GCM and a passphrase you choose for offline storage.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBackupPassForm((prev) => !prev)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Create Encrypted Backup
              </button>
            </div>

            {showBackupPassForm && (
              <form
                onSubmit={handleDownloadEncryptedBackup}
                className="p-4 bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] space-y-3"
              >
                <label
                  htmlFor="backup-passphrase"
                  className="block text-[11px] font-bold uppercase tracking-wider"
                >
                  Backup passphrase (min 8 chars)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="backup-passphrase"
                    type="password"
                    required
                    minLength={8}
                    value={backupPassphrase}
                    onChange={(e) => setBackupPassphrase(e.target.value)}
                    placeholder="Enter backup passphrase"
                    className={inputCls}
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#E34A27] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Download Backup
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* 3. Restore / Import from Local File */}
          <div className="space-y-3 pb-4 border-b border-[#111113]/20 dark:border-[#F8F7F4]/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold">
                  Restore / import from Excel, CSV, or Backup
                </div>
                <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-0.5">
                  Supports .xlsx / .xls spreadsheets, .csv, encrypted .ksvault.json, or pasted rows.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.csv,.xlsx,.xls"
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Select File (.xlsx/.csv/.json)
                </button>
                <button
                  type="button"
                  onClick={() => setShowPasteImport((prev) => !prev)}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Paste Rows
                </button>
              </div>
            </div>

            {showPasteImport && (
              <div className="p-4 bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] space-y-3">
                <label
                  htmlFor="paste-spreadsheet-rows"
                  className="block text-[11px] font-bold uppercase tracking-wider"
                >
                  Paste Excel / Google Sheets / CSV rows (first row = headers)
                </label>
                <textarea
                  id="paste-spreadsheet-rows"
                  rows={5}
                  value={pasteImportText}
                  onChange={(e) => setPasteImportText(e.target.value)}
                  placeholder="Title&#9;Username&#9;Password&#9;URL&#9;Category&#9;Tags&#9;Notes&#9;Favorite&#9;Extra"
                  className="w-full px-3 py-2 text-base sm:text-xs font-mono bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] focus:outline-none focus:border-[#E34A27]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasteImport(false);
                      setPasteImportText('');
                    }}
                    className="min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleParsePastedRows}
                    className="min-h-[40px] px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#E34A27] cursor-pointer"
                  >
                    Parse Rows
                  </button>
                </div>
              </div>
            )}

            {pendingEncryptedText && (
              <form
                onSubmit={handleDecryptPendingBackup}
                className="p-4 bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#E34A27] space-y-3"
              >
                <div className="text-xs font-bold">
                  Encrypted backup detected — enter its passphrase to decrypt:
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    required
                    value={restorePassphrase}
                    onChange={(e) => setRestorePassphrase(e.target.value)}
                    placeholder="Backup passphrase"
                    className={inputCls}
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-0 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Decrypt File
                  </button>
                </div>
              </form>
            )}

            {pendingRestoreEntries && (
              <div className="p-4 bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] space-y-3">
                <div className="text-xs font-bold">
                  Ready to restore {pendingRestoreEntries.length}{' '}
                  {pendingRestoreEntries.length === 1 ? 'item' : 'items'}:
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={restoreBusy}
                    onClick={() => void handleExecuteRestore('merge')}
                    className="min-h-[40px] px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] cursor-pointer"
                  >
                    {restoreBusy ? 'Restoring...' : 'Merge into Vault'}
                  </button>
                  <button
                    type="button"
                    disabled={restoreBusy}
                    onClick={() => void handleExecuteRestore('replace')}
                    className="min-h-[40px] px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#E34A27] cursor-pointer"
                  >
                    Replace Existing Vault
                  </button>
                  <button
                    type="button"
                    disabled={restoreBusy}
                    onClick={() => setPendingRestoreEntries(null)}
                    className="min-h-[40px] px-3 py-2 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {importStatus && (
              <div
                className={`flex items-center gap-2 p-3 text-xs border-2 ${
                  importStatus.type === 'success'
                    ? 'border-emerald-700 bg-[#F8F7F4] dark:bg-[#111113] text-emerald-700 dark:text-emerald-400'
                    : 'border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] text-[#E34A27]'
                }`}
              >
                <span>{importStatus.text}</span>
              </div>
            )}
          </div>

          {/* 4. On-Device Browser Local Snapshot */}
          <div className="space-y-3 pb-4 border-b border-[#111113]/20 dark:border-[#F8F7F4]/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold">
                  Browser local encrypted snapshot
                </div>
                <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-0.5 tabular-nums">
                  {snapshotMeta
                    ? `Saved ${new Date(snapshotMeta.savedAt).toLocaleString()} · ${snapshotMeta.itemCount} items`
                    : 'Save an AES-256-GCM encrypted snapshot directly in this browser.'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleSaveLocalSnapshot()}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5" />
                Save Local Snapshot
              </button>
            </div>

            {snapshotMeta && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={restoreBusy}
                  onClick={() => void handleRestoreLocalSnapshot('merge')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Merge Snapshot
                </button>
                <button
                  type="button"
                  disabled={restoreBusy}
                  onClick={() => void handleRestoreLocalSnapshot('replace')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F8F7F4] bg-[#E34A27] cursor-pointer"
                >
                  Restore & Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearLocalSnapshot(uid);
                    setSnapshotMeta(null);
                    setSnapshotStatus(null);
                  }}
                  className="min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111113]/65 dark:text-[#F8F7F4]/65 hover:text-[#E34A27] cursor-pointer"
                >
                  Clear Snapshot
                </button>
              </div>
            )}

            {snapshotStatus && (
              <div
                className={`flex items-center gap-2 p-3 text-xs border-2 ${
                  snapshotStatus.type === 'success'
                    ? 'border-emerald-700 bg-[#F8F7F4] dark:bg-[#111113] text-emerald-700 dark:text-emerald-400'
                    : 'border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] text-[#E34A27]'
                }`}
              >
                <span>{snapshotStatus.text}</span>
              </div>
            )}
          </div>

          {/* 5. Unencrypted JSON export */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold">Export plain JSON</div>
              <div className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 mt-0.5">
                Downloads an unencrypted JSON file of your vault items.
              </div>
            </div>
            {!exportJsonConfirmed ? (
              <button
                type="button"
                onClick={() => setExportJsonConfirmed(true)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExportJsonConfirmed(false)}
                  className="min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#E34A27] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Confirm JSON
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Rotate Master Password */}
        <section className="bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#E34A27]" />
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Change Master Password
            </h3>
          </div>
          <p className="text-xs text-[#111113]/70 dark:text-[#F8F7F4]/70 leading-relaxed">
            Rotating your master password generates a new PBKDF2 salt and atomically re-encrypts all {items.length} items in your vault.
          </p>

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label
                htmlFor="settings-current-pwd"
                className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
              >
                Current master password
              </label>
              <input
                id="settings-current-pwd"
                type="password"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="settings-new-pwd"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  New master password
                </label>
                <input
                  id="settings-new-pwd"
                  type="password"
                  required
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label
                  htmlFor="settings-confirm-pwd"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Confirm new password
                </label>
                <input
                  id="settings-confirm-pwd"
                  type="password"
                  required
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            {newPwd && <StrengthMeter password={newPwd} />}

            {rotateStatus && (
              <div
                className={`flex items-center gap-2 p-3 text-xs border-2 ${
                  rotateStatus.type === 'success'
                    ? 'border-emerald-700 bg-[#F8F7F4] dark:bg-[#111113] text-emerald-700 dark:text-emerald-400'
                    : 'border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] text-[#E34A27]'
                }`}
              >
                {rotateStatus.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{rotateStatus.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={rotating}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-5 py-2.5 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {rotating ? 'Re-encrypting...' : 'Update Master Password'}
            </button>
          </form>
        </section>

        {/* Danger Zone */}
        <section className="bg-[#F8F7F4] dark:bg-[#18181B] border-2 border-dashed border-[#E34A27] p-4 sm:p-6 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#E34A27]">
            Danger Zone — Reset Vault
          </h3>
          <p className="text-xs text-[#111113]/75 dark:text-[#F8F7F4]/75 leading-relaxed">
            Permanently delete all {items.length} encrypted items and reset your master password configuration. Type{' '}
            <span className="font-bold">RESET VAULT</span> to enable deletion.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              value={resetPhrase}
              onChange={(e) => setResetPhrase(e.target.value)}
              placeholder="RESET VAULT"
              className="px-3 py-2.5 sm:py-2 text-base sm:text-xs font-mono bg-[#EDEBE6] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4]"
            />
            <button
              type="button"
              disabled={resetPhrase !== 'RESET VAULT' || resetting}
              onClick={async () => {
                setResetting(true);
                try {
                  await onResetVault();
                  setResetPhrase('');
                } finally {
                  setResetting(false);
                }
              }}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#E34A27] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {resetting ? 'Deleting...' : 'Delete All Vault Data'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
