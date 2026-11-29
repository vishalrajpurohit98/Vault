/**
 * Security Rules Verification Specification (Dirty Dozen Adversarial Suite)
 * Run against Firebase Local Emulator Suite (@firebase/rules-unit-testing) when testing locally.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '01. Unauthenticated read on vault item',
    auth: null,
    path: 'users/userA/items/item1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02. Cross-user read on another user vault item',
    auth: { uid: 'userB', email_verified: true },
    path: 'users/userA/items/item1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03. Cross-user list query on another user items collection',
    auth: { uid: 'userB', email_verified: true },
    path: 'users/userA/items',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04. Identity spoofing (uid mismatch on create)',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/items/item1',
    operation: 'create',
    payload: {
      uid: 'userB',
      category: 'login',
      favorite: false,
      iv: 'MTIzNDU2Nzg5MDEy',
      ciphertext: 'YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXo=',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05. Unverified email account attempt to write',
    auth: { uid: 'userA', email_verified: false },
    path: 'users/userA/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06. Shadow field injection (isAdmin: true)',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/items/item1',
    operation: 'create',
    payload: {
      uid: 'userA',
      category: 'login',
      favorite: false,
      iv: 'MTIzNDU2Nzg5MDEy',
      ciphertext: 'YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXo=',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07. Denial-of-wallet oversized ciphertext (> 32768 chars)',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08. Document ID poisoning (invalid characters)',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/items/invalid$id!',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09. Client-spoofed createdAt timestamp',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Immutable createdAt mutation on update',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/items/item1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Invalid category enum injection',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/items/item1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Invalid vaultMeta document ID or weak KDF iterations',
    auth: { uid: 'userA', email_verified: true },
    path: 'users/userA/vaultMeta/other',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
] as const;
