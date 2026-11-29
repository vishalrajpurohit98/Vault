# Security Specification — Keystone Vault

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `/users/{userId}/vaultMeta/{metaId}` and `/users/{userId}/items/{itemId}` belongs exclusively to `userId == request.auth.uid`, with `request.auth.token.email_verified == true`.
2. **No Unauthenticated or Cross-User Access**: Unauthenticated requests and authenticated users attempting to read, list, write, or delete another user's vault metadata or items are unconditionally denied.
3. **Single Config Document**: `vaultMeta` only permits reads/writes at `metaId == "config"` and explicitly denies `list` queries.
4. **Zero-Shadow-Field & Size Enforcement**: Every create and update is validated by `isValidVaultMeta` or `isValidVaultItem` with strict `hasAll` + `hasOnly` key allowlists and bounded `.size()` checks on every string.
5. **Temporal & Identity Immutability**: `uid` and `createdAt` cannot be modified after creation, and `createdAt`/`updatedAt` must equal `request.time`.
6. **Secure List Queries**: `allow list` on `/users/{userId}/items` evaluates `resource.data.uid == request.auth.uid`, forcing clients to scope queries to their own UID.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/users/userA/items/item1` with `auth = null`.
2. **Cross-User Vault Item Read**: `userB` attempts `get` on `/users/userA/items/item1`.
3. **Cross-User Vault List**: `userB` attempts `list` on `/users/userA/items`.
4. **UID Spoofing on Create**: `userA` creates `/users/userA/items/item1` with `uid: "userB"`.
5. **Unverified Email Write**: User with `email_verified: false` creates `/users/userA/items/item1`.
6. **Shadow / Ghost Field Injection**: `userA` creates `/users/userA/items/item1` with an extra `isAdmin: true` field.
7. **Oversized Ciphertext (Denial of Wallet)**: `userA` creates `/users/userA/items/item1` with `ciphertext` length > 32768.
8. **Invalid Document ID Poisoning**: `userA` creates `/users/userA/items/bad$id!` failing `^[a-zA-Z0-9_\-]+$`.
9. **Client-Spoofed Timestamp**: `userA` creates `/users/userA/items/item1` with `createdAt` != `request.time`.
10. **Immutable UID / createdAt Mutation**: `userA` updates `/users/userA/items/item1` attempting to modify `createdAt` or `uid`.
11. **Invalid Category Enum**: `userA` creates `/users/userA/items/item1` with `category: "admin_secret"`.
12. **Weak KDF Iterations / Arbitrary Meta ID**: `userA` creates `/users/userA/vaultMeta/other` or sets `kdfIterations: 100`.
