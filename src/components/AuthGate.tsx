import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { VaultMetaDoc } from '../types/vault';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { StrengthMeter } from './StrengthMeter';

interface AuthGateProps {
  user: User | null;
  authLoading: boolean;
  metaLoading: boolean;
  vaultMeta: VaultMetaDoc | null;
  authError: string | null;
  firebaseReady?: boolean;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateMasterPassword: (password: string) => Promise<void>;
  onUnlockVault: (password: string) => Promise<boolean>;
  onResetVault: () => Promise<void>;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function AuthGate({
  user,
  authLoading,
  metaLoading,
  vaultMeta,
  authError,
  firebaseReady = true,
  onGoogleSignIn,
  onSignOut,
  onCreateMasterPassword,
  onUnlockVault,
  onResetVault,
  theme,
  onToggleTheme,
}: AuthGateProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetPhrase, setResetPhrase] = useState('');

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (password.length < 10) {
      setLocalError('Master password must be at least 10 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateMasterPassword(password);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Failed to initialize vault.';
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // plain error string
      }
      setLocalError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!password) {
      setLocalError('Enter your master password to unlock.');
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onUnlockVault(password);
      if (!ok) {
        setLocalError('Incorrect master password. Please try again.');
      } else {
        setPassword('');
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to unlock vault.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async () => {
    if (resetPhrase !== 'RESET VAULT') return;
    setSubmitting(true);
    try {
      await onResetVault();
      setConfirmResetOpen(false);
      setResetPhrase('');
      setPassword('');
      setLocalError(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8F7F4] dark:bg-[#111113] text-[#111113] dark:text-[#F8F7F4] flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b-2 border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#18181B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight uppercase whitespace-nowrap shrink-0">
            Keystone Vault
          </span>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-1.5 sm:py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            {user && (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] hover:bg-[#E34A27] hover:border-[#E34A27] hover:text-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:px-6 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Auth / Unlock Container (first on mobile for immediate thumb access) */}
          <div className="lg:col-span-6 lg:order-2">
            <div className="bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] p-5 sm:p-8">
              {authLoading || metaLoading ? (
                <div className="py-10 space-y-4">
                  <div className="h-6 w-48 bg-[#111113]/15 dark:bg-[#F8F7F4]/15 animate-pulse" />
                  <div className="h-4 w-full bg-[#111113]/10 dark:bg-[#F8F7F4]/10 animate-pulse" />
                  <div className="h-11 w-full bg-[#111113]/20 dark:bg-[#F8F7F4]/20 animate-pulse" />
                </div>
              ) : !user ? (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-display text-2xl font-semibold uppercase tracking-tight">
                      Sign in to access your vault
                    </h2>
                    <p className="text-xs text-[#111113]/75 dark:text-[#F8F7F4]/75 mt-2 leading-relaxed">
                      Authenticate your account first, then unlock your encrypted records with your master password.
                    </p>
                  </div>

                  {authError && (
                    <div className="flex items-start gap-2.5 p-3 border-2 border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] text-xs text-[#E34A27]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!firebaseReady}
                    onClick={() => void onGoogleSignIn()}
                    className="w-full min-h-[44px] flex items-center justify-center gap-3 px-5 py-3.5 text-xs font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Continue with Google
                  </button>
                </div>
              ) : !vaultMeta ? (
                <form onSubmit={handleCreateSubmit} className="space-y-5">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#111113]/65 dark:text-[#F8F7F4]/65 mb-1 truncate">
                      Account · {user.email}
                    </div>
                    <h2 className="font-display text-2xl font-semibold uppercase tracking-tight">
                      Create Master Password
                    </h2>
                    <p className="text-xs text-[#111113]/75 dark:text-[#F8F7F4]/75 mt-1.5 leading-relaxed">
                      This password encrypts every secret locally. It is never transmitted or stored anywhere.
                    </p>
                  </div>

                  {authError && (
                    <div className="flex items-start gap-2.5 p-3 border-2 border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] text-xs text-[#E34A27]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="create-master-password"
                      className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                    >
                      Master password (min 10 chars)
                    </label>
                    <div className="relative">
                      <input
                        id="create-master-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                        className="w-full px-3.5 py-2.5 pr-11 text-base sm:text-xs font-mono bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] focus:outline-none focus:border-[#E34A27]"
                        placeholder="Enter a strong master password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {password && <StrengthMeter password={password} showSuggestions />}

                  <div>
                    <label
                      htmlFor="confirm-master-password"
                      className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                    >
                      Confirm master password
                    </label>
                    <input
                      id="confirm-master-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      className="w-full px-3.5 py-2.5 text-base sm:text-xs font-mono bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] focus:outline-none focus:border-[#E34A27]"
                      placeholder="Re-enter master password"
                    />
                  </div>

                  {localError && (
                    <div className="flex items-start gap-2 p-3 border-2 border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] text-xs text-[#E34A27]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{localError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    {submitting ? 'Initializing vault...' : 'Create Vault'}
                  </button>
                </form>
              ) : (
                <div className="space-y-5">
                  <form onSubmit={handleUnlockSubmit} className="space-y-5">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-[#111113]/65 dark:text-[#F8F7F4]/65 mb-1 truncate">
                        {user.displayName ? `${user.displayName} · ` : ''}
                        {user.email}
                      </div>
                      <h2 className="font-display text-2xl font-semibold uppercase tracking-tight">
                        Unlock Your Vault
                      </h2>
                      <p className="text-xs text-[#111113]/75 dark:text-[#F8F7F4]/75 mt-1">
                        Enter your master password to decrypt credentials locally.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="unlock-master-password"
                        className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                      >
                        Master password
                      </label>
                      <div className="relative">
                        <input
                          id="unlock-master-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="current-password"
                          autoFocus
                          required
                          className="w-full px-3.5 py-2.5 pr-11 text-base sm:text-xs font-mono bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] focus:outline-none focus:border-[#E34A27]"
                          placeholder="Enter master password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {localError && (
                      <div className="flex items-start gap-2 p-3 border-2 border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] text-xs text-[#E34A27]">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{localError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[44px] flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      {submitting ? 'Deriving key...' : 'Unlock Vault'}
                    </button>
                  </form>

                  <div className="pt-4 border-t border-[#111113]/20 dark:border-[#F8F7F4]/20 flex items-center justify-between text-xs">
                    <span className="text-[#111113]/65 dark:text-[#F8F7F4]/65">
                      Forgot master password?
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen((prev) => !prev)}
                      className="min-h-[36px] text-[#E34A27] font-bold uppercase tracking-wider hover:underline cursor-pointer"
                    >
                      Reset vault
                    </button>
                  </div>

                  {confirmResetOpen && (
                    <div className="p-4 border-2 border-dashed border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] space-y-3">
                      <p className="text-xs leading-relaxed">
                        Zero-knowledge encryption means forgotten master passwords cannot be recovered. Resetting deletes all encrypted items. Type{' '}
                        <span className="font-bold">RESET VAULT</span> to confirm.
                      </p>
                      <input
                        type="text"
                        value={resetPhrase}
                        onChange={(e) => setResetPhrase(e.target.value)}
                        placeholder="RESET VAULT"
                        className="w-full px-3 py-2 text-base sm:text-xs font-mono bg-[#EDEBE6] dark:bg-[#18181B] border border-[#111113] dark:border-[#F8F7F4]"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmResetOpen(false);
                            setResetPhrase('');
                          }}
                          className="min-h-[40px] px-3 py-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={resetPhrase !== 'RESET VAULT' || submitting}
                          onClick={() => void handleResetConfirm()}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[#F8F7F4] bg-[#E34A27] disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete & Reset
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Architectural Overview */}
          <div className="lg:col-span-6 lg:order-1 space-y-5 sm:space-y-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E34A27]">
              Zero-Knowledge Credential Storage
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold uppercase tracking-tight leading-[0.95] [text-wrap:balance]">
              Encrypted before anything leaves your browser.
            </h1>
            <p className="text-xs sm:text-sm text-[#111113]/75 dark:text-[#F8F7F4]/75 leading-relaxed max-w-lg">
              Keystone Vault derives a 256-bit AES-GCM key locally from your master password using PBKDF2-SHA256. Only encrypted ciphertext is synced to your cloud vault.
            </p>
            <div className="pt-5 border-t-2 border-[#111113] dark:border-[#F8F7F4] grid grid-cols-3 gap-4 sm:gap-6 max-w-lg">
              <div>
                <div className="font-mono text-xs sm:text-sm font-bold tabular-nums">
                  AES-256-GCM
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#111113]/60 dark:text-[#F8F7F4]/60 mt-1 uppercase tracking-wider">
                  Local cipher
                </div>
              </div>
              <div>
                <div className="font-mono text-xs sm:text-sm font-bold tabular-nums">
                  310,000
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#111113]/60 dark:text-[#F8F7F4]/60 mt-1 uppercase tracking-wider">
                  PBKDF2 rounds
                </div>
              </div>
              <div>
                <div className="font-mono text-xs sm:text-sm font-bold tabular-nums">
                  RFC 6238
                </div>
                <div className="text-[10px] sm:text-[11px] text-[#111113]/60 dark:text-[#F8F7F4]/60 mt-1 uppercase tracking-wider">
                  2FA TOTP
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <OfflineIndicator />
    </div>
  );
}
