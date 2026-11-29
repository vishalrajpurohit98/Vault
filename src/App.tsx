import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Layers,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GeneratorView } from './components/GeneratorView';
import { ItemDetail } from './components/ItemDetail';
import { ItemEditorModal } from './components/ItemEditorModal';
import { ItemList } from './components/ItemList';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SecurityAuditView } from './components/SecurityAuditView';
import { SettingsView } from './components/SettingsView';
import { VaultSidebar } from './components/VaultSidebar';
import { FontPreset } from './lib/backup';
import {
  deriveMasterKey,
  evaluatePasswordStrength,
  verifyMasterKey,
} from './lib/crypto';
import { auth, firebaseInitError, googleProvider } from './lib/firebase';
import {
  createVaultMeta,
  deleteVaultItem,
  fetchVaultMeta,
  importVaultItemsBatch,
  replaceVaultItemsBatch,
  resetEntireVault,
  rotateMasterPassword,
  saveVaultItem,
  subscribeVaultItems,
  toggleFavoriteItem,
  updateAutoLockSetting,
} from './lib/vaultService';
import {
  DecryptedVaultPayload,
  NavSection,
  VaultCategory,
  VaultItem,
  VaultMetaDoc,
} from './types/vault';

function getSectionTitle(section: NavSection): string {
  switch (section) {
    case 'all':
      return 'All Items';
    case 'favorites':
      return 'Favorites';
    case 'login':
      return 'Logins';
    case 'card':
      return 'Payment Cards';
    case 'note':
      return 'Secure Notes';
    case 'identity':
      return 'Identities';
    case 'generator':
      return 'Generator';
    case 'audit':
      return 'Security Audit';
    case 'settings':
      return 'Settings';
  }
}

function VaultWorkspace() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('keystone_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage restrictions
    }
    return 'light';
  });

  const [fontPreset, setFontPreset] = useState<FontPreset>(() => {
    try {
      const saved = localStorage.getItem('keystone_font_preset');
      if (
        saved === 'industrial' ||
        saved === 'technical' ||
        saved === 'geometric' ||
        saved === 'editorial'
      ) {
        return saved;
      }
    } catch {
      // ignore storage restrictions
    }
    return 'industrial';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('keystone_theme', theme);
    } catch {
      // ignore storage restrictions
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font', fontPreset);
    try {
      localStorage.setItem('keystone_font_preset', fontPreset);
    } catch {
      // ignore storage restrictions
    }
  }, [fontPreset]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(auth));
  const [authError, setAuthError] = useState<string | null>(() => firebaseInitError);

  const [vaultMeta, setVaultMeta] = useState<VaultMetaDoc | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);

  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);

  const [items, setItems] = useState<VaultItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [decryptionIssues, setDecryptionIssues] = useState(0);

  const [activeSection, setActiveSection] = useState<NavSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'title'>('updated');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VaultItem | null>(null);
  const [prefillPassword, setPrefillPassword] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [clipboardClearSeconds, setClipboardClearSeconds] = useState<number>(30);
  const clearClipboardTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      setCryptoKey(null);
      setItems([]);
      setSelectedId(null);

      if (nextUser) {
        setAuthError(null);
        setMetaLoading(true);
        try {
          const meta = await fetchVaultMeta(nextUser.uid);
          setVaultMeta(meta);
        } catch (err) {
          let readable = 'Unable to reach Firebase Firestore.';
          if (err instanceof Error) {
            try {
              const parsed = JSON.parse(err.message) as { error?: string };
              readable = parsed.error || err.message;
            } catch {
              readable = err.message;
            }
          }
          if (
            readable.toLowerCase().includes('offline') ||
            readable.toLowerCase().includes('not_found') ||
            readable.toLowerCase().includes('does not exist')
          ) {
            readable = `${readable} Verify Firestore Database is created and firestoreDatabaseId in firebase-applet-config.json is set to "(default)" for your own Firebase project.`;
          }
          setAuthError(readable);
          setVaultMeta(null);
        } finally {
          setMetaLoading(false);
        }
      } else {
        setVaultMeta(null);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !cryptoKey) {
      setItems([]);
      return;
    }

    setItemsLoading(true);
    let firstLoad = true;
    const unsub = subscribeVaultItems(
      user.uid,
      cryptoKey,
      (decryptedItems) => {
        setItems(decryptedItems);
        if (firstLoad) {
          setItemsLoading(false);
          firstLoad = false;
        }
      },
      (failedCount) => {
        setDecryptionIssues(failedCount);
      }
    );

    return () => unsub();
  }, [user, cryptoKey]);

  const handleLockVault = useCallback(() => {
    setCryptoKey(null);
    setItems([]);
    setSelectedId(null);
    setEditorOpen(false);
    setEditingItem(null);
  }, []);

  useEffect(() => {
    if (!cryptoKey || !vaultMeta || vaultMeta.autoLockMinutes <= 0) return;

    const timeoutMs = vaultMeta.autoLockMinutes * 60 * 1000;
    let timer = window.setTimeout(handleLockVault, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(handleLockVault, timeoutMs);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll'] as const;
    events.forEach((evt) =>
      window.addEventListener(evt, resetTimer, { passive: true })
    );

    return () => {
      window.clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [cryptoKey, vaultMeta, handleLockVault]);

  useEffect(() => {
    if (!cryptoKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cryptoKey]);

  const handleGoogleSignIn = async () => {
    if (!auth) {
      setAuthError(
        firebaseInitError ||
          'Firebase is not configured yet. Update firebase-applet-config.json first.'
      );
      return;
    }
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in failed.';
      if (msg.includes('auth/unauthorized-domain')) {
        setAuthError(
          `Domain "${window.location.hostname}" is not authorized in the configured Firebase project. Point firebase-applet-config.json to your own Firebase project and add "${window.location.hostname}" under Authentication → Settings → Authorized domains.`
        );
      } else {
        setAuthError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    handleLockVault();
    if (auth) {
      await signOut(auth);
    }
  };

  const handleCreateMasterPassword = async (password: string) => {
    if (!user) return;
    const { key, meta } = await createVaultMeta(user.uid, password);
    setVaultMeta(meta);
    setCryptoKey(key);
  };

  const handleUnlockVault = async (password: string): Promise<boolean> => {
    if (!vaultMeta) return false;
    const derived = await deriveMasterKey(
      password,
      vaultMeta.salt,
      vaultMeta.kdfIterations
    );
    const valid = await verifyMasterKey(
      derived,
      vaultMeta.verifier,
      vaultMeta.verifierIv
    );
    if (!valid) return false;
    setCryptoKey(derived);
    return true;
  };

  const handleCopy = useCallback(
    (value: string, label: string, keyId: string) => {
      void navigator.clipboard.writeText(value);
      setCopiedKey(keyId);
      setCopyToast(
        clipboardClearSeconds > 0
          ? `${label} copied · Clears in ${clipboardClearSeconds}s`
          : `${label} copied`
      );

      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === keyId ? null : prev));
      }, 1800);

      if (clearClipboardTimerRef.current) {
        window.clearTimeout(clearClipboardTimerRef.current);
      }

      if (clipboardClearSeconds > 0) {
        clearClipboardTimerRef.current = window.setTimeout(() => {
          void navigator.clipboard.writeText('');
          setCopyToast(null);
        }, clipboardClearSeconds * 1000);
      } else {
        clearClipboardTimerRef.current = window.setTimeout(() => {
          setCopyToast(null);
        }, 2500);
      }
    },
    [clipboardClearSeconds]
  );

  const counts = useMemo(() => {
    const logins = items.filter((i) => i.category === 'login');
    const passwordCounts = new Map<string, number>();
    for (const item of logins) {
      const p = item.payload.password;
      if (p) passwordCounts.set(p, (passwordCounts.get(p) || 0) + 1);
    }
    let auditIssues = 0;
    for (const item of logins) {
      const p = item.payload.password;
      if (!p) continue;
      const tier = evaluatePasswordStrength(p).tier;
      const isWeak = tier === 'weak' || tier === 'fair';
      const isReused = (passwordCounts.get(p) || 0) > 1;
      if (isWeak || isReused) auditIssues += 1;
    }

    return {
      all: items.length,
      favorites: items.filter((i) => i.favorite).length,
      login: logins.length,
      card: items.filter((i) => i.category === 'card').length,
      note: items.filter((i) => i.category === 'note').length,
      identity: items.filter((i) => i.category === 'identity').length,
      auditIssues,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (activeSection === 'favorites' && !item.favorite) return false;
      if (
        (activeSection === 'login' ||
          activeSection === 'card' ||
          activeSection === 'note' ||
          activeSection === 'identity') &&
        item.category !== activeSection
      ) {
        return false;
      }

      if (!q) return true;
      const haystacks = [
        item.payload.title,
        item.payload.username,
        item.payload.url,
        item.payload.cardholderName,
        item.payload.identityFullName,
        item.payload.identityEmail,
        item.payload.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystacks.includes(q);
    });

    if (sortBy === 'title') {
      return [...list].sort((a, b) =>
        a.payload.title.localeCompare(b.payload.title)
      );
    }
    return list;
  }, [items, activeSection, searchQuery, sortBy]);

  const selectedItem = useMemo(() => {
    if (filteredItems.length === 0) return null;
    return (
      filteredItems.find((item) => item.id === selectedId) || filteredItems[0]
    );
  }, [filteredItems, selectedId]);

  const isListSection =
    activeSection === 'all' ||
    activeSection === 'favorites' ||
    activeSection === 'login' ||
    activeSection === 'card' ||
    activeSection === 'note' ||
    activeSection === 'identity';

  const defaultModalCategory: VaultCategory =
    activeSection === 'card' ||
    activeSection === 'note' ||
    activeSection === 'identity'
      ? activeSection
      : 'login';

  const handleSaveItem = async (
    data: {
      category: VaultCategory;
      favorite: boolean;
      payload: DecryptedVaultPayload;
    },
    existingId?: string
  ) => {
    if (!user || !cryptoKey) return;
    const savedId = await saveVaultItem(user.uid, cryptoKey, data, existingId);
    setSelectedId(savedId);
  };

  const handleDeleteItem = async (item: VaultItem) => {
    if (!user) return;
    await deleteVaultItem(user.uid, item.id);
    if (selectedId === item.id) {
      setSelectedId(null);
      setMobileShowDetail(false);
    }
  };

  const handleToggleFavorite = async (item: VaultItem) => {
    if (!user) return;
    await toggleFavoriteItem(user.uid, item.id, !item.favorite);
  };

  const handleRotateMasterPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<boolean> => {
    if (!user || !vaultMeta) return false;
    const currentDerived = await deriveMasterKey(
      currentPassword,
      vaultMeta.salt,
      vaultMeta.kdfIterations
    );
    const valid = await verifyMasterKey(
      currentDerived,
      vaultMeta.verifier,
      vaultMeta.verifierIv
    );
    if (!valid) return false;

    const { newKey, newMeta } = await rotateMasterPassword(
      user.uid,
      newPassword,
      items,
      vaultMeta
    );
    setVaultMeta(newMeta);
    setCryptoKey(newKey);
    return true;
  };

  const handleResetVault = async () => {
    if (!user) return;
    await resetEntireVault(user.uid);
    handleLockVault();
    setVaultMeta(null);
  };

  if (!user || !vaultMeta || !cryptoKey) {
    return (
      <AuthGate
        user={user}
        authLoading={authLoading}
        metaLoading={metaLoading}
        vaultMeta={vaultMeta}
        authError={authError}
        firebaseReady={Boolean(auth) && !firebaseInitError}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onCreateMasterPassword={handleCreateMasterPassword}
        onUnlockVault={handleUnlockVault}
        onResetVault={handleResetVault}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const mobileTabs: Array<{
    id: NavSection;
    label: string;
    active: boolean;
    icon: typeof Layers;
    badge?: number;
  }> = [
    { id: 'all', label: 'Vault', active: isListSection, icon: Layers },
    {
      id: 'generator',
      label: 'Generate',
      active: activeSection === 'generator',
      icon: Sparkles,
    },
    {
      id: 'audit',
      label: 'Audit',
      active: activeSection === 'audit',
      icon: ShieldAlert,
      badge: counts.auditIssues > 0 ? counts.auditIssues : undefined,
    },
    {
      id: 'settings',
      label: 'Settings',
      active: activeSection === 'settings',
      icon: Settings,
    },
  ];

  return (
    <div className="h-dvh min-h-dvh flex bg-[#F8F7F4] dark:bg-[#111113] text-[#111113] dark:text-[#F8F7F4] overflow-hidden">
      <VaultSidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setMobileShowDetail(false);
        }}
        counts={counts}
        userEmail={user.email || ''}
        onLockVault={handleLockVault}
        onSignOut={handleSignOut}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar Contract (compact 56px on mobile, generous on desktop) */}
        <header className="h-14 md:h-auto px-4 md:px-6 md:py-5 border-b-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center border border-[#111113] dark:border-[#F8F7F4] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display text-xl sm:text-3xl font-semibold uppercase tracking-tight leading-none truncate">
              {getSectionTitle(activeSection)}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 md:flex-1 md:max-w-lg justify-end shrink-0">
            {isListSection && (
              <div className="hidden md:block relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#111113]/50 dark:text-[#F8F7F4]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search vault... (⌘K)"
                  className="w-full pl-9 pr-8 py-2 text-xs bg-[#EDEBE6] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] placeholder:text-[#111113]/45 dark:placeholder:text-[#F8F7F4]/45 focus:outline-none focus:border-[#E34A27]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setPrefillPassword('');
                setEditorOpen(true);
              }}
              className="min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3.5 md:px-4 py-2 md:py-2.5 text-[11px] font-bold uppercase tracking-widest bg-[#111113] text-[#F8F7F4] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Item
            </button>
          </div>
        </header>

        {decryptionIssues > 0 && (
          <div className="px-4 sm:px-6 py-2 bg-[#EDEBE6] dark:bg-[#18181B] border-b-2 border-[#E34A27] text-xs font-bold text-[#E34A27]">
            {decryptionIssues} vault record(s) could not be decrypted with the current key.
          </div>
        )}

        {/* Section Content */}
        <div className="flex-1 flex min-h-0">
          {isListSection ? (
            <>
              <div
                className={`w-full md:w-80 shrink-0 h-full ${
                  mobileShowDetail ? 'hidden md:block' : 'block'
                }`}
              >
                <ItemList
                  items={filteredItems}
                  loading={itemsLoading}
                  selectedId={selectedItem?.id || null}
                  onSelect={(id) => {
                    setSelectedId(id);
                    setMobileShowDetail(true);
                  }}
                  onQuickCopy={handleCopy}
                  copiedKey={copiedKey}
                  searchQuery={searchQuery}
                  onChangeSearch={setSearchQuery}
                  onClearSearch={() => setSearchQuery('')}
                  onCreateNew={() => {
                    setEditingItem(null);
                    setPrefillPassword('');
                    setEditorOpen(true);
                  }}
                  sortBy={sortBy}
                  onChangeSort={setSortBy}
                  activeSection={activeSection}
                  onSelectSection={(sec) => {
                    setActiveSection(sec);
                    setMobileShowDetail(false);
                  }}
                  counts={counts}
                />
              </div>
              <div
                className={`flex-1 flex min-w-0 h-full ${
                  mobileShowDetail ? 'flex' : 'hidden md:flex'
                }`}
              >
                <ItemDetail
                  item={selectedItem}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  onEdit={(item) => {
                    setEditingItem(item);
                    setPrefillPassword('');
                    setEditorOpen(true);
                  }}
                  onDelete={handleDeleteItem}
                  onToggleFavorite={handleToggleFavorite}
                  onBackMobile={() => setMobileShowDetail(false)}
                />
              </div>
            </>
          ) : activeSection === 'generator' ? (
            <GeneratorView
              onCopy={handleCopy}
              copiedKey={copiedKey}
              onSaveAsNewLogin={(pwd) => {
                setEditingItem(null);
                setPrefillPassword(pwd);
                setEditorOpen(true);
              }}
            />
          ) : activeSection === 'audit' ? (
            <SecurityAuditView
              items={items}
              onEditItem={(item) => {
                setEditingItem(item);
                setPrefillPassword('');
                setEditorOpen(true);
              }}
            />
          ) : (
            <SettingsView
              uid={user.uid}
              cryptoKey={cryptoKey}
              vaultMeta={vaultMeta}
              items={items}
              theme={theme}
              onToggleTheme={toggleTheme}
              fontPreset={fontPreset}
              onChangeFontPreset={setFontPreset}
              clipboardClearSeconds={clipboardClearSeconds}
              onChangeClipboardClear={setClipboardClearSeconds}
              onChangeAutoLock={async (minutes) => {
                await updateAutoLockSetting(user.uid, minutes);
                setVaultMeta((prev) =>
                  prev ? { ...prev, autoLockMinutes: minutes } : prev
                );
              }}
              onRotateMasterPassword={handleRotateMasterPassword}
              onImportItems={async (entries) => {
                if (!cryptoKey) return 0;
                return importVaultItemsBatch(user.uid, cryptoKey, entries);
              }}
              onReplaceItems={async (entries) => {
                if (!cryptoKey) return 0;
                return replaceVaultItemsBatch(user.uid, cryptoKey, entries);
              }}
              onResetVault={handleResetVault}
            />
          )}
        </div>

        {/* Mobile Bottom Thumb Navigation (56px compact bar, lg:hidden) */}
        <nav
          aria-label="Primary mobile navigation"
          className="lg:hidden h-14 border-t-2 border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#18181B] grid grid-cols-4 shrink-0"
        >
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveSection(tab.id);
                  setMobileShowDetail(false);
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                  tab.active
                    ? 'text-[#E34A27]'
                    : 'text-[#111113] dark:text-[#F8F7F4]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4" />
                  {tab.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-3 text-[9px] font-mono font-bold text-[#E34A27] tabular-nums">
                      [{tab.badge}]
                    </span>
                  )}
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Create / Edit Item Modal */}
      <ItemEditorModal
        open={editorOpen}
        editingItem={editingItem}
        defaultCategory={defaultModalCategory}
        initialPassword={prefillPassword}
        onClose={() => {
          setEditorOpen(false);
          setEditingItem(null);
          setPrefillPassword('');
        }}
        onSave={handleSaveItem}
      />

      {/* Clipboard Feedback Toast */}
      {copyToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 lg:bottom-5 right-4 lg:right-5 z-50 px-4 py-2.5 bg-[#111113] text-[#F8F7F4] dark:bg-[#F8F7F4] dark:text-[#111113] border-2 border-[#E34A27] text-xs font-bold uppercase tracking-wider tabular-nums"
        >
          {copyToast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VaultWorkspace />
    </ErrorBoundary>
  );
}
