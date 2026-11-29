export type VaultCategory = 'login' | 'card' | 'note' | 'identity';

export type NavSection =
  | 'all'
  | 'favorites'
  | 'login'
  | 'card'
  | 'note'
  | 'identity'
  | 'generator'
  | 'audit'
  | 'settings';

export interface DecryptedVaultPayload {
  title: string;
  username?: string;
  password?: string;
  url?: string;
  totpSecret?: string;
  cardholderName?: string;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  identityFullName?: string;
  identityEmail?: string;
  identityPhone?: string;
  identityAddress?: string;
  notes?: string;
  passwordUpdatedAt?: number;
}

export interface VaultItem {
  id: string;
  uid: string;
  category: VaultCategory;
  favorite: boolean;
  payload: DecryptedVaultPayload;
  createdAt: Date;
  updatedAt: Date;
}

export interface VaultMetaDoc {
  uid: string;
  salt: string;
  verifier: string;
  verifierIv: string;
  kdfIterations: number;
  autoLockMinutes: number;
  createdAt: Date;
  updatedAt: Date;
}

// Validation boundaries synchronized with firebase-blueprint.json & firestore.rules
export const VAULT_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LENGTH: 128,
  MAX_CIPHERTEXT_LENGTH: 32768,
  MIN_CIPHERTEXT_LENGTH: 16,
  MIN_IV_LENGTH: 12,
  MAX_IV_LENGTH: 64,
  DEFAULT_KDF_ITERATIONS: 310000,
  MIN_KDF_ITERATIONS: 100000,
  MAX_KDF_ITERATIONS: 2000000,
  DEFAULT_AUTO_LOCK_MINUTES: 15,
  ALLOWED_CATEGORIES: ['login', 'card', 'note', 'identity'] as const,
} as const;
