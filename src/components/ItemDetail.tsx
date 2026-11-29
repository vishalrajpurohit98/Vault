import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Star,
  Trash2,
} from 'lucide-react';
import { generateTOTP } from '../lib/crypto';
import { VaultItem } from '../types/vault';
import { StrengthMeter } from './StrengthMeter';

interface ItemDetailProps {
  item: VaultItem | null;
  copiedKey: string | null;
  onCopy: (value: string, label: string, keyId: string) => void;
  onEdit: (item: VaultItem) => void;
  onDelete: (item: VaultItem) => Promise<void>;
  onToggleFavorite: (item: VaultItem) => Promise<void>;
  onBackMobile?: () => void;
}

function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function renderColoredPassword(password: string) {
  return password.split('').map((ch, idx) => {
    let cls = 'text-[#111113] dark:text-[#F8F7F4]';
    if (/[0-9]/.test(ch)) {
      cls = 'text-blue-700 dark:text-sky-400';
    } else if (/[^a-zA-Z0-9]/.test(ch)) {
      cls = 'text-[#E34A27]';
    }
    return (
      <span key={idx} className={cls}>
        {ch}
      </span>
    );
  });
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function ItemDetail({
  item,
  copiedKey,
  onCopy,
  onEdit,
  onDelete,
  onToggleFavorite,
  onBackMobile,
}: ItemDetailProps) {
  const [revealPassword, setRevealPassword] = useState(false);
  const [revealCard, setRevealCard] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [totpState, setTotpState] = useState<{
    code: string;
    secondsRemaining: number;
  } | null>(null);

  useEffect(() => {
    setRevealPassword(false);
    setRevealCard(false);
    setConfirmDelete(false);
  }, [item?.id]);

  useEffect(() => {
    const secret = item?.payload.totpSecret;
    if (!secret) {
      setTotpState(null);
      return;
    }

    let active = true;
    const updateTotp = async () => {
      const res = await generateTOTP(secret);
      if (active) setTotpState(res);
    };

    void updateTotp();
    const timer = window.setInterval(() => {
      void updateTotp();
    }, 1000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [item?.id, item?.payload.totpSecret]);

  if (!item) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-10 text-center bg-black/[0.02] dark:bg-white/[0.02]">
        <div className="font-display text-6xl leading-none text-[#111113]/70 dark:text-[#F8F7F4]/70 mb-3">
          —
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.15em]">
          No Item Selected
        </p>
        <p className="text-xs text-[#111113]/60 dark:text-[#F8F7F4]/60 mt-2 max-w-xs leading-relaxed">
          Select an entry from the list to inspect or copy credentials locally.
        </p>
      </div>
    );
  }

  const { payload, category } = item;
  const safeUrl = getSafeExternalUrl(payload.url);

  const categoryLabels = {
    login: 'Login Credential',
    card: 'Payment Card',
    note: 'Secure Note',
    identity: 'Identity Record',
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(item);
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const renderCopyButton = (value: string, label: string, keyId: string) => {
    const isCopied = copiedKey === keyId;
    return (
      <button
        type="button"
        onClick={() => onCopy(value, label, keyId)}
        className={`min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isCopied
            ? 'bg-[#E34A27] border-[#E34A27] text-[#F8F7F4]'
            : 'bg-[#F8F7F4] dark:bg-[#111113] border-[#111113] dark:border-[#F8F7F4] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113]'
        }`}
      >
        {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        {isCopied ? 'Copied' : 'Copy'}
      </button>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-black/[0.02] dark:bg-white/[0.02] p-4 sm:p-6 lg:p-10">
      <div className="max-w-2xl mx-auto space-y-5 sm:space-y-6">
        {onBackMobile && (
          <button
            type="button"
            onClick={onBackMobile}
            className="md:hidden min-h-[44px] inline-flex items-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider border border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#18181B] hover:text-[#E34A27] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to list
          </button>
        )}

        {/* Item Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b-2 border-[#111113] dark:border-[#F8F7F4]">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#111113]/60 dark:text-[#F8F7F4]/60 mb-1.5">
              {categoryLabels[category]}
              {item.favorite && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#E34A27]">Favorite</span>
                </>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase tracking-tight break-words">
              {payload.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void onToggleFavorite(item)}
              aria-label={item.favorite ? 'Remove from favorites' : 'Add to favorites'}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2.5 sm:p-2 border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#EDEBE6] dark:hover:bg-[#18181B] transition-colors cursor-pointer"
            >
              <Star
                className={`w-4 h-4 ${
                  item.favorite
                    ? 'text-[#E34A27] fill-[#E34A27]'
                    : 'text-[#111113]/50 dark:text-[#F8F7F4]/50'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 sm:px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 sm:px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] text-[#E34A27] hover:bg-[#E34A27] hover:text-[#F8F7F4] hover:border-[#E34A27] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>

        {/* Inline Delete Confirmation */}
        {confirmDelete && (
          <div className="p-4 border-2 border-dashed border-[#E34A27] bg-[#F8F7F4] dark:bg-[#111113] flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs">
              Permanently delete <span className="font-bold">{payload.title}</span> from your vault?
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[40px] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border border-[#111113] dark:border-[#F8F7F4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[40px] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F8F7F4] bg-[#E34A27] disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        )}

        {/* Primary Fields Container */}
        <div className="bg-[#F8F7F4] dark:bg-[#18181B] border-2 border-[#111113] dark:border-[#F8F7F4] divide-y divide-[#111113]/15 dark:divide-[#F8F7F4]/15">
          {category === 'login' && (
            <>
              {payload.username && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Username or email
                    </div>
                    <div className="text-sm font-bold break-all">
                      {payload.username}
                    </div>
                  </div>
                  {renderCopyButton(
                    payload.username,
                    'Username',
                    `detail-user-${item.id}`
                  )}
                </div>
              )}

              {payload.password && (
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                        Password
                      </div>
                      <div className="font-mono text-sm break-all select-all">
                        {revealPassword ? (
                          renderColoredPassword(payload.password)
                        ) : (
                          <span className="tracking-wider">
                            {'•'.repeat(Math.min(20, payload.password.length))}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRevealPassword((prev) => !prev)}
                        aria-label={revealPassword ? 'Hide password' : 'Reveal password'}
                        className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 md:p-1.5 border border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#111113] cursor-pointer"
                      >
                        {revealPassword ? (
                          <EyeOff className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        ) : (
                          <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        )}
                      </button>
                      {renderCopyButton(
                        payload.password,
                        'Password',
                        `detail-pass-${item.id}`
                      )}
                    </div>
                  </div>
                  <StrengthMeter password={payload.password} />
                </div>
              )}

              {totpState && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Two-Factor Code (TOTP)
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-2xl font-bold tracking-widest tabular-nums">
                        {totpState.code.slice(0, 3)} {totpState.code.slice(3)}
                      </span>
                      <span className="text-xs font-mono font-bold tabular-nums text-[#E34A27]">
                        [{totpState.secondsRemaining}s]
                      </span>
                    </div>
                  </div>
                  {renderCopyButton(
                    totpState.code,
                    '2FA code',
                    `detail-totp-${item.id}`
                  )}
                </div>
              )}

              {safeUrl && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Website URL
                    </div>
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E34A27] hover:underline break-all"
                    >
                      <span>{safeUrl}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                  {renderCopyButton(safeUrl, 'Website URL', `detail-url-${item.id}`)}
                </div>
              )}
            </>
          )}

          {category === 'card' && (
            <>
              {payload.cardholderName && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Cardholder name
                    </div>
                    <div className="text-sm font-bold break-words">
                      {payload.cardholderName}
                    </div>
                  </div>
                  {renderCopyButton(
                    payload.cardholderName,
                    'Cardholder name',
                    `detail-ch-${item.id}`
                  )}
                </div>
              )}

              {payload.cardNumber && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Card number
                    </div>
                    <div className="font-mono text-sm font-bold tabular-nums break-all">
                      {revealCard
                        ? payload.cardNumber
                        : `•••• •••• •••• ${payload.cardNumber.replace(/\D/g, '').slice(-4) || '••••'}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setRevealCard((prev) => !prev)}
                      aria-label={revealCard ? 'Hide card details' : 'Reveal card details'}
                      className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 md:p-1.5 border border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#111113] cursor-pointer"
                    >
                      {revealCard ? (
                        <EyeOff className="w-4 h-4 md:w-3.5 md:h-3.5" />
                      ) : (
                        <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
                      )}
                    </button>
                    {renderCopyButton(
                      payload.cardNumber,
                      'Card number',
                      `detail-cn-${item.id}`
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#111113]/15 dark:divide-[#F8F7F4]/15">
                <div className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Expiration
                    </div>
                    <div className="font-mono text-sm tabular-nums">
                      {payload.cardExpiry || '—'}
                    </div>
                  </div>
                  {payload.cardExpiry &&
                    renderCopyButton(
                      payload.cardExpiry,
                      'Expiration date',
                      `detail-exp-${item.id}`
                    )}
                </div>
                <div className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      CVV
                    </div>
                    <div className="font-mono text-sm tabular-nums">
                      {revealCard ? payload.cardCvv || '—' : '•••'}
                    </div>
                  </div>
                  {payload.cardCvv &&
                    renderCopyButton(
                      payload.cardCvv,
                      'CVV',
                      `detail-cvv-${item.id}`
                    )}
                </div>
              </div>

              {payload.username && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Username or login ID
                    </div>
                    <div className="text-sm font-bold break-all">
                      {payload.username}
                    </div>
                  </div>
                  {renderCopyButton(
                    payload.username,
                    'Username',
                    `detail-card-user-${item.id}`
                  )}
                </div>
              )}

              {payload.password && (
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                        Portal password
                      </div>
                      <div className="font-mono text-sm break-all select-all">
                        {revealPassword ? (
                          renderColoredPassword(payload.password)
                        ) : (
                          <span className="tracking-wider">
                            {'•'.repeat(Math.min(20, payload.password.length))}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRevealPassword((prev) => !prev)}
                        aria-label={revealPassword ? 'Hide password' : 'Reveal password'}
                        className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 md:p-1.5 border border-[#111113] dark:border-[#F8F7F4] bg-[#EDEBE6] dark:bg-[#111113] cursor-pointer"
                      >
                        {revealPassword ? (
                          <EyeOff className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        ) : (
                          <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        )}
                      </button>
                      {renderCopyButton(
                        payload.password,
                        'Password',
                        `detail-card-pass-${item.id}`
                      )}
                    </div>
                  </div>
                  <StrengthMeter password={payload.password} />
                </div>
              )}

              {safeUrl && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Website URL
                    </div>
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E34A27] hover:underline break-all"
                    >
                      <span>{safeUrl}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                  {renderCopyButton(safeUrl, 'Website URL', `detail-card-url-${item.id}`)}
                </div>
              )}
            </>
          )}

          {category === 'identity' && (
            <>
              {payload.identityFullName && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Full name
                    </div>
                    <div className="text-sm font-bold break-words">
                      {payload.identityFullName}
                    </div>
                  </div>
                  {renderCopyButton(
                    payload.identityFullName,
                    'Full name',
                    `detail-idname-${item.id}`
                  )}
                </div>
              )}
              {payload.identityEmail && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Email address
                    </div>
                    <div className="text-sm break-all">{payload.identityEmail}</div>
                  </div>
                  {renderCopyButton(
                    payload.identityEmail,
                    'Email',
                    `detail-idemail-${item.id}`
                  )}
                </div>
              )}
              {payload.identityPhone && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Phone number
                    </div>
                    <div className="font-mono text-sm tabular-nums break-all">
                      {payload.identityPhone}
                    </div>
                  </div>
                  {renderCopyButton(
                    payload.identityPhone,
                    'Phone',
                    `detail-idphone-${item.id}`
                  )}
                </div>
              )}
              {payload.identityAddress && (
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55 mb-1">
                      Street address
                    </div>
                    <div className="text-sm whitespace-pre-line break-words">
                      {payload.identityAddress}
                    </div>
                  </div>
                  {renderCopyButton(
                    payload.identityAddress,
                    'Address',
                    `detail-idaddr-${item.id}`
                  )}
                </div>
              )}
            </>
          )}

          {payload.notes && (
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#111113]/55 dark:text-[#F8F7F4]/55">
                  Notes
                </span>
                {renderCopyButton(
                  payload.notes,
                  'Notes',
                  `detail-notes-${item.id}`
                )}
              </div>
              <pre className="text-xs whitespace-pre-wrap break-words font-mono leading-relaxed">
                {payload.notes}
              </pre>
            </div>
          )}
        </div>

        {/* Unboxed Metadata Footer */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#111113]/60 dark:text-[#F8F7F4]/60 tabular-nums uppercase tracking-wider">
          <span>Updated {formatDateTime(item.updatedAt)}</span>
          <span aria-hidden="true">·</span>
          <span>Created {formatDateTime(item.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}
