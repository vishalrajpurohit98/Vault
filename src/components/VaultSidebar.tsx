import { Lock, LogOut, X } from 'lucide-react';
import { NavSection } from '../types/vault';

interface VaultSidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  counts: {
    all: number;
    favorites: number;
    login: number;
    card: number;
    note: number;
    identity: number;
    auditIssues: number;
  };
  userEmail: string;
  onLockVault: () => void;
  onSignOut: () => Promise<void>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function VaultSidebar({
  activeSection,
  onSelectSection,
  counts,
  userEmail,
  onLockVault,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: VaultSidebarProps) {
  const navItems: Array<{
    id: NavSection;
    index: string;
    label: string;
    count?: number;
    alert?: boolean;
  }> = [
    { id: 'all', index: '01.', label: 'All Items', count: counts.all },
    { id: 'favorites', index: '02.', label: 'Favorites', count: counts.favorites },
    { id: 'login', index: '03.', label: 'Logins', count: counts.login },
    { id: 'card', index: '04.', label: 'Cards', count: counts.card },
    { id: 'note', index: '05.', label: 'Notes', count: counts.note },
    { id: 'identity', index: '06.', label: 'Identities', count: counts.identity },
    { id: 'generator', index: '07.', label: 'Generator' },
    {
      id: 'audit',
      index: '08.',
      label: 'Audit',
      count: counts.auditIssues > 0 ? counts.auditIssues : undefined,
      alert: counts.auditIssues > 0,
    },
    { id: 'settings', index: '09.', label: 'Settings' },
  ];

  const handleSelect = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full w-60 bg-[#EDEBE6] dark:bg-[#18181B] border-r-2 border-[#111113] dark:border-[#F8F7F4]">
      {/* Brand Header */}
      <div className="px-6 py-6 border-b-2 border-[#111113] dark:border-[#F8F7F4] flex items-center justify-between">
        <span className="font-display text-2xl font-semibold tracking-tight uppercase text-[#111113] dark:text-[#F8F7F4] whitespace-nowrap shrink-0">
          Keystone Vault
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1 text-[#111113] dark:text-[#F8F7F4] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Numbered Navigation */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <nav className="flex flex-col gap-4">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between gap-3 text-left uppercase text-[11px] font-bold tracking-[0.15em] transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'text-[#E34A27]'
                    : 'text-[#111113] dark:text-[#F8F7F4] hover:text-[#E34A27]'
                }`}
              >
                <span className="truncate">
                  <span className="mr-2 tabular-nums">{item.index}</span>
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`tabular-nums shrink-0 ${
                      item.alert
                        ? 'text-[#E34A27]'
                        : isActive
                        ? 'text-[#E34A27]'
                        : 'text-[#111113]/60 dark:text-[#F8F7F4]/60'
                    }`}
                  >
                    [{item.count}]
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Session Controls */}
      <div className="p-6 border-t-2 border-[#111113] dark:border-[#F8F7F4] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] text-[#111113]/65 dark:text-[#F8F7F4]/65 truncate"
            title={userEmail}
          >
            {userEmail}
          </span>
          <button
            type="button"
            onClick={() => void onSignOut()}
            title="Sign out"
            aria-label="Sign out"
            className="p-1 text-[#111113]/65 hover:text-[#E34A27] dark:text-[#F8F7F4]/65 dark:hover:text-[#E34A27] shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onLockVault}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest bg-[#111113] text-[#F8F7F4] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          Lock Vault
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#111113]/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
