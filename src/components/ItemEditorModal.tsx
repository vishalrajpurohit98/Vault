import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, RefreshCw, Star, Wand2, X } from 'lucide-react';
import { generatePassword } from '../lib/crypto';
import { DecryptedVaultPayload, VaultCategory, VaultItem } from '../types/vault';
import { StrengthMeter } from './StrengthMeter';

interface ItemEditorModalProps {
  open: boolean;
  editingItem: VaultItem | null;
  defaultCategory?: VaultCategory;
  initialPassword?: string;
  onClose: () => void;
  onSave: (
    data: {
      category: VaultCategory;
      favorite: boolean;
      payload: DecryptedVaultPayload;
    },
    existingId?: string
  ) => Promise<void>;
}

export function ItemEditorModal({
  open,
  editingItem,
  defaultCategory = 'login',
  initialPassword = '',
  onClose,
  onSave,
}: ItemEditorModalProps) {
  const [category, setCategory] = useState<VaultCategory>(defaultCategory);
  const [favorite, setFavorite] = useState(false);
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [identityFullName, setIdentityFullName] = useState('');
  const [identityEmail, setIdentityEmail] = useState('');
  const [identityPhone, setIdentityPhone] = useState('');
  const [identityAddress, setIdentityAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [showSecret, setShowSecret] = useState(false);
  const [showInlineGen, setShowInlineGen] = useState(false);
  const [genLength, setGenLength] = useState(20);
  const [genSymbols, setGenSymbols] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowSecret(false);
    setShowInlineGen(false);

    if (editingItem) {
      setCategory(editingItem.category);
      setFavorite(editingItem.favorite);
      setTitle(editingItem.payload.title || '');
      setUsername(editingItem.payload.username || '');
      setPassword(editingItem.payload.password || '');
      setUrl(editingItem.payload.url || '');
      setTotpSecret(editingItem.payload.totpSecret || '');
      setCardholderName(editingItem.payload.cardholderName || '');
      setCardNumber(editingItem.payload.cardNumber || '');
      setCardExpiry(editingItem.payload.cardExpiry || '');
      setCardCvv(editingItem.payload.cardCvv || '');
      setIdentityFullName(editingItem.payload.identityFullName || '');
      setIdentityEmail(editingItem.payload.identityEmail || '');
      setIdentityPhone(editingItem.payload.identityPhone || '');
      setIdentityAddress(editingItem.payload.identityAddress || '');
      setNotes(editingItem.payload.notes || '');
    } else {
      setCategory(defaultCategory);
      setFavorite(false);
      setTitle('');
      setUsername('');
      setPassword(initialPassword);
      setUrl('');
      setTotpSecret('');
      setCardholderName('');
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
      setIdentityFullName('');
      setIdentityEmail('');
      setIdentityPhone('');
      setIdentityAddress('');
      setNotes('');
    }
  }, [open, editingItem, defaultCategory, initialPassword]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleGenerateInline = () => {
    const generated = generatePassword({
      length: genLength,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: genSymbols,
      excludeAmbiguous: false,
    });
    setPassword(generated);
    setShowSecret(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Please enter a title for this item.');
      return;
    }

    const passwordChanged =
      !editingItem || editingItem.payload.password !== password;

    const payload: DecryptedVaultPayload = {
      title: title.trim(),
      username: category === 'login' ? username.trim() || undefined : undefined,
      password: category === 'login' ? password || undefined : undefined,
      url: category === 'login' ? url.trim() || undefined : undefined,
      totpSecret: category === 'login' ? totpSecret.trim() || undefined : undefined,
      cardholderName:
        category === 'card' ? cardholderName.trim() || undefined : undefined,
      cardNumber: category === 'card' ? cardNumber.trim() || undefined : undefined,
      cardExpiry: category === 'card' ? cardExpiry.trim() || undefined : undefined,
      cardCvv: category === 'card' ? cardCvv.trim() || undefined : undefined,
      identityFullName:
        category === 'identity' ? identityFullName.trim() || undefined : undefined,
      identityEmail:
        category === 'identity' ? identityEmail.trim() || undefined : undefined,
      identityPhone:
        category === 'identity' ? identityPhone.trim() || undefined : undefined,
      identityAddress:
        category === 'identity' ? identityAddress.trim() || undefined : undefined,
      notes: notes || undefined,
      passwordUpdatedAt:
        category === 'login' && password
          ? passwordChanged
            ? Date.now()
            : editingItem?.payload.passwordUpdatedAt ||
              editingItem?.updatedAt.getTime() ||
              Date.now()
          : undefined,
    };

    setSaving(true);
    try {
      await onSave(
        { category, favorite, payload },
        editingItem ? editingItem.id : undefined
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save vault item.');
    } finally {
      setSaving(false);
    }
  };

  const categories: Array<{ id: VaultCategory; label: string }> = [
    { id: 'login', label: 'Login' },
    { id: 'card', label: 'Card' },
    { id: 'note', label: 'Note' },
    { id: 'identity', label: 'Identity' },
  ];

  const inputCls =
    'w-full px-3.5 py-2.5 sm:py-2 text-base sm:text-xs bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] focus:outline-none focus:border-[#E34A27]';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#111113]/75">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-editor-title"
        className="w-full h-dvh sm:h-auto sm:max-h-[90vh] sm:max-w-xl flex flex-col bg-[#EDEBE6] dark:bg-[#18181B] border-0 sm:border-2 border-[#111113] dark:border-[#F8F7F4] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b-2 border-[#111113] dark:border-[#F8F7F4] flex items-center justify-between gap-4 shrink-0">
          <h2
            id="item-editor-title"
            className="font-display text-xl sm:text-2xl font-semibold uppercase tracking-tight"
          >
            {editingItem ? 'Edit Vault Item' : 'New Vault Item'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFavorite((prev) => !prev)}
              aria-label={favorite ? 'Remove favorite' : 'Mark as favorite'}
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 sm:p-1.5 border border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] cursor-pointer"
            >
              <Star
                className={`w-4 h-4 ${
                  favorite
                    ? 'text-[#E34A27] fill-[#E34A27]'
                    : 'text-[#111113]/50 dark:text-[#F8F7F4]/50'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 sm:p-1.5 border border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#E34A27] hover:text-[#F8F7F4] hover:border-[#E34A27] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Category Segmented Control */}
          <div className="grid grid-cols-4 border-2 border-[#111113] dark:border-[#F8F7F4] divide-x-2 divide-[#111113] dark:divide-[#F8F7F4]">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`min-h-[42px] sm:min-h-0 py-2 text-[11px] font-bold uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat.id
                    ? 'bg-[#111113] text-[#F8F7F4] dark:bg-[#F8F7F4] dark:text-[#111113]'
                    : 'bg-[#F8F7F4] dark:bg-[#111113] text-[#111113] dark:text-[#F8F7F4] hover:text-[#E34A27]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="item-title"
              className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
            >
              Title *
            </label>
            <input
              id="item-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === 'login'
                  ? 'e.g., GitHub, AWS Console'
                  : category === 'card'
                  ? 'e.g., Sapphire Reserve'
                  : category === 'identity'
                  ? 'e.g., Personal Profile'
                  : 'e.g., Server Recovery Keys'
              }
              className={inputCls}
            />
          </div>

          {category === 'login' && (
            <>
              <div>
                <label
                  htmlFor="item-username"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Username or email
                </label>
                <input
                  id="item-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="name@example.com"
                  className={inputCls}
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="item-password"
                    className="block text-[11px] font-bold uppercase tracking-wider"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowInlineGen((prev) => !prev)}
                    className="min-h-[32px] inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#E34A27] hover:underline cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" />
                    {showInlineGen ? 'Hide generator' : 'Generate password'}
                  </button>
                </div>

                <div className="relative">
                  <input
                    id="item-password"
                    type={showSecret ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter or generate a password"
                    className={`${inputCls} pr-11 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((prev) => !prev)}
                    aria-label={showSecret ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    {showSecret ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {password && <StrengthMeter password={password} />}

                {showInlineGen && (
                  <div className="p-3.5 bg-[#F8F7F4] dark:bg-[#111113] border border-[#111113] dark:border-[#F8F7F4] space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <label className="text-xs tabular-nums">
                        Length: <span className="font-bold">{genLength}</span>
                      </label>
                      <input
                        type="range"
                        min={10}
                        max={40}
                        value={genLength}
                        onChange={(e) => setGenLength(Number(e.target.value))}
                        className="w-40 accent-[#E34A27] cursor-pointer"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={genSymbols}
                          onChange={(e) => setGenSymbols(e.target.checked)}
                          className="accent-[#E34A27]"
                        />
                        Include symbols
                      </label>
                      <button
                        type="button"
                        onClick={handleGenerateInline}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Generate & Apply
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="item-url"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Website URL
                </label>
                <input
                  id="item-url"
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com"
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor="item-totp"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Authenticator key (TOTP Base32, optional)
                </label>
                <input
                  id="item-totp"
                  type="text"
                  value={totpSecret}
                  onChange={(e) => setTotpSecret(e.target.value)}
                  placeholder="JBSWY3DPEHPK3PXP"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </>
          )}

          {category === 'card' && (
            <>
              <div>
                <label
                  htmlFor="card-holder"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Cardholder name
                </label>
                <input
                  id="card-holder"
                  type="text"
                  value={cardholderName}
                  onChange={(e) => setCardholderName(e.target.value)}
                  placeholder="Full name on card"
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor="card-number"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Card number
                </label>
                <input
                  id="card-number"
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="4532 •••• •••• ••••"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="card-expiry"
                    className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                  >
                    Expiration (MM/YY)
                  </label>
                  <input
                    id="card-expiry"
                    type="text"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="08/29"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="card-cvv"
                    className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                  >
                    CVV
                  </label>
                  <input
                    id="card-cvv"
                    type="password"
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value)}
                    placeholder="123"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
            </>
          )}

          {category === 'identity' && (
            <>
              <div>
                <label
                  htmlFor="id-fullname"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="id-fullname"
                  type="text"
                  value={identityFullName}
                  onChange={(e) => setIdentityFullName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="id-email"
                    className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="id-email"
                    type="email"
                    value={identityEmail}
                    onChange={(e) => setIdentityEmail(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label
                    htmlFor="id-phone"
                    className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                  >
                    Phone number
                  </label>
                  <input
                    id="id-phone"
                    type="text"
                    value={identityPhone}
                    onChange={(e) => setIdentityPhone(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="id-address"
                  className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
                >
                  Address
                </label>
                <textarea
                  id="id-address"
                  rows={2}
                  value={identityAddress}
                  onChange={(e) => setIdentityAddress(e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="item-notes"
              className="block text-[11px] font-bold uppercase tracking-wider mb-1.5"
            >
              {category === 'note' ? 'Encrypted note content' : 'Notes (optional)'}
            </label>
            <textarea
              id="item-notes"
              rows={category === 'note' ? 6 : 3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recovery codes, account details, or private notes..."
              className={inputCls}
            />
          </div>

          {error && <p className="text-xs font-bold text-[#E34A27]">{error}</p>}

          {/* Footer Actions */}
          <div className="pt-4 border-t-2 border-[#111113] dark:border-[#F8F7F4] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-[11px] font-bold uppercase tracking-widest bg-[#F8F7F4] dark:bg-[#111113] border-2 border-[#111113] dark:border-[#F8F7F4] hover:bg-[#111113] hover:text-[#F8F7F4] dark:hover:bg-[#F8F7F4] dark:hover:text-[#111113] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] sm:min-h-0 px-5 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? 'Encrypting...' : 'Save Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
