import {
  Check,
  Copy,
  CreditCard,
  FileText,
  Globe,
  Plus,
  Search,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { NavSection, VaultCategory, VaultItem } from '../types/vault';

interface ItemListProps {
  items: VaultItem[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onQuickCopy: (text: string, label: string, itemId: string) => void;
  copiedKey: string | null;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  onClearSearch: () => void;
  onCreateNew: () => void;
  sortBy: 'updated' | 'title';
  onChangeSort: (sort: 'updated' | 'title') => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  counts: {
    all: number;
    favorites: number;
    login: number;
    card: number;
    note: number;
    identity: number;
  };
}

function getCategoryIcon(category: VaultCategory) {
  switch (category) {
    case 'login':
      return Globe;
    case 'card':
      return CreditCard;
    case 'note':
      return FileText;
    case 'identity':
      return UserCheck;
  }
}

function getSubtitle(item: VaultItem): string {
  const { category, payload } = item;
  if (category === 'login') {
    return payload.username || payload.url || 'No username';
  }
  if (category === 'card') {
    const digits = (payload.cardNumber || '').replace(/\D/g, '');
    const last4 = digits.slice(-4);
    return last4 ? `Ending in ${last4}` : payload.cardholderName || 'Payment card';
  }
  if (category === 'identity') {
    return payload.identityEmail || payload.identityFullName || 'Identity record';
  }
  return payload.notes
    ? payload.notes.split('\n')[0].slice(0, 48)
    : 'Encrypted note';
}

function getDomainMonogram(item: VaultItem): string {
  const raw = item.payload.title?.trim();
  if (raw) return raw.charAt(0).toUpperCase();
  return 'K';
}

export function ItemList({
  items,
  loading,
  selectedId,
  onSelect,
  onQuickCopy,
  copiedKey,
  searchQuery,
  onChangeSearch,
  onClearSearch,
  onCreateNew,
  sortBy,
  onChangeSort,
  activeSection,
  onSelectSection,
  counts,
}: ItemListProps) {
  const mobileCategories: Array<{ id: NavSection; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'favorites', label: 'Favs', count: counts.favorites },
    { id: 'login', label: 'Logins', count: counts.login },
    { id: 'card', label: 'Cards', count: counts.card },
    { id: 'note', label: 'Notes', count: counts.note },
    { id: 'identity', label: 'IDs', count: counts.identity },
  ];

  return (
    <div className="flex flex-col h-full border-r border-[#111113]/15 dark:border-[#F8F7F4]/15 bg-[#F8F7F4] dark:bg-[#111113]">
      {/* Mobile Search + Quick Category Filter Strip */}
      <div className="md:hidden p-3 border-b border-[#111113]/15 dark:border-[#F8F7F4]/15 space-y-2.5 bg-[#EDEBE6]/50 dark:bg-[#18181B]/60">
        <div className="relative">
          <Search className="w-4 h-4 text-[#111113]/50 dark:text-[#F8F7F4]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search vault..."
            className="w-full min-h-[42px] pl-9 pr-9 py-2 text-base bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] placeholder:text-[#111113]/45 dark:placeholder:text-[#F8F7F4]/45 focus:outline-none focus:border-[#E34A27]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {mobileCategories.map((cat) => {
            const isActive = activeSection === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectSection(cat.id)}
                className={`min-h-[36px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#111113] text-[#F8F7F4] border-[#111113] dark:bg-[#F8F7F4] dark:text-[#111113] dark:border-[#F8F7F4]'
                    : 'bg-[#F8F7F4] dark:bg-[#111113] text-[#111113] dark:text-[#F8F7F4] border-[#111113]/30 dark:border-[#F8F7F4]/30'
                }`}
              >
                {cat.label} [{cat.count}]
              </button>
            );
          })}
        </div>
      </div>

      {/* List Toolbar */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#111113]/15 dark:border-[#F8F7F4]/15 flex items-center justify-between gap-2">
        <span className="text-xs font-bold tabular-nums text-[#111113]/70 dark:text-[#F8F7F4]/70">
          [{items.length}]
        </span>
        <select
          aria-label="Sort items"
          value={sortBy}
          onChange={(e) => onChangeSort(e.target.value as 'updated' | 'title')}
          className="min-h-[36px] md:min-h-0 text-[11px] font-bold uppercase tracking-wider bg-transparent text-[#111113] dark:text-[#F8F7F4] focus:outline-none cursor-pointer"
        >
          <option value="updated" className="bg-[#F8F7F4] dark:bg-[#111113]">
            Recent
          </option>
          <option value="title" className="bg-[#F8F7F4] dark:bg-[#111113]">
            A–Z
          </option>
        </select>
      </div>

      {/* Scrollable Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#111113]/10 dark:divide-[#F8F7F4]/10">
        {loading ? (
          <div className="p-5 space-y-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="flex items-center gap-3 py-1">
                <div className="w-10 h-10 bg-[#111113]/15 dark:bg-[#F8F7F4]/15 animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 bg-[#111113]/15 dark:bg-[#F8F7F4]/15 animate-pulse" />
                  <div className="h-3 w-44 bg-[#111113]/10 dark:bg-[#F8F7F4]/10 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-4 sm:p-6">
            <div className="border-2 border-dashed border-[#111113] dark:border-[#F8F7F4] px-5 py-12 text-center space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest">
                {searchQuery ? 'No matching entries' : 'Vault Empty'}
              </p>
              <p className="text-xs text-[#111113]/65 dark:text-[#F8F7F4]/65 leading-relaxed">
                {searchQuery
                  ? 'Try another search keyword, domain, or username.'
                  : 'Create your first encrypted login, card, identity, or note.'}
              </p>
              {searchQuery ? (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest bg-[#111113] text-[#F8F7F4] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Clear Search
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest bg-[#111113] text-[#F8F7F4] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add First Item
                </button>
              )}
            </div>
          </div>
        ) : (
          items.map((item) => {
            const Icon = getCategoryIcon(item.category);
            const isSelected = selectedId === item.id;
            const copyToken = `list-${item.id}`;
            const isCopied = copiedKey === copyToken;
            const quickSecret =
              item.category === 'login'
                ? item.payload.password
                : item.category === 'card'
                ? item.payload.cardNumber
                : undefined;

            return (
              <div
                key={item.id}
                onClick={() => onSelect(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.id);
                  }
                }}
                className={`group flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 min-h-[60px] cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#EDEBE6] dark:bg-[#18181B]'
                    : 'hover:bg-[#EDEBE6]/60 dark:hover:bg-[#18181B]/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 flex items-center justify-center shrink-0 font-display text-sm font-semibold border-2 ${
                      isSelected
                        ? 'bg-[#E34A27] text-[#F8F7F4] border-[#111113] dark:border-[#F8F7F4]'
                        : 'bg-[#F8F7F4] dark:bg-[#111113] text-[#111113] dark:text-[#F8F7F4] border-[#111113] dark:border-[#F8F7F4]'
                    }`}
                  >
                    {item.category === 'login' ? (
                      getDomainMonogram(item)
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-sm sm:text-xs font-bold truncate ${
                          isSelected ? 'text-[#E34A27]' : ''
                        }`}
                      >
                        {item.payload.title}
                      </span>
                      {item.favorite && (
                        <Star className="w-3 h-3 text-[#E34A27] fill-[#E34A27] shrink-0" />
                      )}
                    </div>
                    <div className="text-xs sm:text-[11px] text-[#111113]/60 dark:text-[#F8F7F4]/60 truncate mt-0.5">
                      {getSubtitle(item)}
                    </div>
                  </div>
                </div>

                {quickSecret && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickCopy(
                        quickSecret,
                        item.category === 'card' ? 'Card number' : 'Password',
                        copyToken
                      );
                    }}
                    title={
                      item.category === 'card'
                        ? 'Copy card number'
                        : 'Copy password'
                    }
                    aria-label={
                      item.category === 'card'
                        ? 'Copy card number'
                        : 'Copy password'
                    }
                    className={`min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 md:p-1.5 border transition-opacity shrink-0 cursor-pointer ${
                      isCopied
                        ? 'opacity-100 bg-[#111113] text-[#F8F7F4] border-[#111113] dark:bg-[#F8F7F4] dark:text-[#111113]'
                        : 'opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 bg-[#F8F7F4] dark:bg-[#111113] border-[#111113] dark:border-[#F8F7F4] hover:bg-[#E34A27] hover:text-[#F8F7F4] hover:border-[#E34A27]'
                    }`}
                  >
                    {isCopied ? (
                      <Check className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    ) : (
                      <Copy className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    )}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
