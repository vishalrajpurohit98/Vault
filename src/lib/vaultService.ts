import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createVerifier,
  decryptJSON,
  deriveMasterKey,
  encryptJSON,
  generateSalt,
} from './crypto';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DecryptedVaultPayload,
  VAULT_CONSTRAINTS,
  VaultCategory,
  VaultItem,
  VaultMetaDoc,
} from '../types/vault';

function requireDb(): Firestore {
  if (!db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  return new Date();
}

export async function fetchVaultMeta(uid: string): Promise<VaultMetaDoc | null> {
  const path = `users/${uid}/vaultMeta/config`;
  try {
    const snap = await getDocFromServer(doc(requireDb(), 'users', uid, 'vaultMeta', 'config'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid),
      salt: String(data.salt),
      verifier: String(data.verifier),
      verifierIv: String(data.verifierIv),
      kdfIterations: Number(data.kdfIterations),
      autoLockMinutes: Number(data.autoLockMinutes),
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createVaultMeta(
  uid: string,
  masterPassword: string,
  autoLockMinutes: number = VAULT_CONSTRAINTS.DEFAULT_AUTO_LOCK_MINUTES
): Promise<{ key: CryptoKey; meta: VaultMetaDoc }> {
  const path = `users/${uid}/vaultMeta/config`;
  const salt = generateSalt();
  const iterations = VAULT_CONSTRAINTS.DEFAULT_KDF_ITERATIONS;
  const key = await deriveMasterKey(masterPassword, salt, iterations);
  const { verifier, verifierIv } = await createVerifier(key);

  const clampedLock = Math.max(0, Math.min(1440, Math.round(autoLockMinutes)));

  try {
    const writePromise = setDoc(doc(requireDb(), 'users', uid, 'vaultMeta', 'config'), {
      uid,
      salt,
      verifier,
      verifierIv,
      kdfIterations: iterations,
      autoLockMinutes: clampedLock,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const timeoutPromise = new Promise<never>((_, reject) => {
      window.setTimeout(() => {
        reject(
          new Error(
            'Timed out connecting to Firestore. Verify Firestore Database is created, firestore.rules are published, and firestoreDatabaseId in firebase-applet-config.json is set to "(default)".'
          )
        );
      }, 12000);
    });
    await Promise.race([writePromise, timeoutPromise]);
    const now = new Date();
    return {
      key,
      meta: {
        uid,
        salt,
        verifier,
        verifierIv,
        kdfIterations: iterations,
        autoLockMinutes: clampedLock,
        createdAt: now,
        updatedAt: now,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAutoLockSetting(
  uid: string,
  autoLockMinutes: number
): Promise<void> {
  const path = `users/${uid}/vaultMeta/config`;
  const clampedLock = Math.max(0, Math.min(1440, Math.round(autoLockMinutes)));
  try {
    await updateDoc(doc(requireDb(), 'users', uid, 'vaultMeta', 'config'), {
      autoLockMinutes: clampedLock,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeVaultItems(
  uid: string,
  key: CryptoKey,
  onData: (items: VaultItem[]) => void,
  onDecryptionIssue?: (count: number) => void
): () => void {
  const path = `users/${uid}/items`;
  const q = query(collection(requireDb(), 'users', uid, 'items'), where('uid', '==', uid));

  return onSnapshot(
    q,
    async (snapshot) => {
      let failedCount = 0;
      const decrypted = await Promise.all(
        snapshot.docs.map(async (docSnap) => {
          const data = docSnap.data();
          try {
            const payload = await decryptJSON<DecryptedVaultPayload>(
              key,
              String(data.iv),
              String(data.ciphertext)
            );
            return {
              id: docSnap.id,
              uid: String(data.uid),
              category: data.category as VaultCategory,
              favorite: Boolean(data.favorite),
              payload,
              createdAt: toDate(data.createdAt),
              updatedAt: toDate(data.updatedAt),
            } satisfies VaultItem;
          } catch {
            failedCount += 1;
            return null;
          }
        })
      );

      if (onDecryptionIssue) {
        onDecryptionIssue(failedCount);
      }

      const validItems = decrypted
        .filter((item): item is VaultItem => item !== null)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

      onData(validItems);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

function validateAndSanitizePayload(payload: DecryptedVaultPayload): DecryptedVaultPayload {
  return {
    ...payload,
    title: payload.title.trim().slice(0, 140),
    username: payload.username?.trim().slice(0, 256) || undefined,
    password: payload.password?.slice(0, 512) || undefined,
    url: payload.url?.trim().slice(0, 512) || undefined,
    totpSecret: payload.totpSecret?.trim().slice(0, 128) || undefined,
    cardholderName: payload.cardholderName?.trim().slice(0, 140) || undefined,
    cardNumber: payload.cardNumber?.trim().slice(0, 32) || undefined,
    cardExpiry: payload.cardExpiry?.trim().slice(0, 16) || undefined,
    cardCvv: payload.cardCvv?.trim().slice(0, 8) || undefined,
    identityFullName: payload.identityFullName?.trim().slice(0, 140) || undefined,
    identityEmail: payload.identityEmail?.trim().slice(0, 256) || undefined,
    identityPhone: payload.identityPhone?.trim().slice(0, 64) || undefined,
    identityAddress: payload.identityAddress?.trim().slice(0, 512) || undefined,
    notes: payload.notes?.slice(0, 8192) || undefined,
  };
}

export async function saveVaultItem(
  uid: string,
  key: CryptoKey,
  input: {
    category: VaultCategory;
    favorite: boolean;
    payload: DecryptedVaultPayload;
  },
  existingId?: string
): Promise<string> {
  const itemId = existingId || crypto.randomUUID();
  if (!VAULT_CONSTRAINTS.ID_PATTERN.test(itemId)) {
    throw new Error('Invalid vault item identifier.');
  }

  const sanitized = validateAndSanitizePayload(input.payload);
  const { iv, ciphertext } = await encryptJSON(key, sanitized);

  if (ciphertext.length > VAULT_CONSTRAINTS.MAX_CIPHERTEXT_LENGTH) {
    throw new Error('Encrypted entry exceeds the maximum 32KB storage limit.');
  }

  const path = `users/${uid}/items/${itemId}`;
  const docRef = doc(requireDb(), 'users', uid, 'items', itemId);

  try {
    if (existingId) {
      await updateDoc(docRef, {
        category: input.category,
        favorite: input.favorite,
        iv,
        ciphertext,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        uid,
        category: input.category,
        favorite: input.favorite,
        iv,
        ciphertext,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return itemId;
  } catch (error) {
    handleFirestoreError(
      error,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function importVaultItemsBatch(
  uid: string,
  key: CryptoKey,
  entries: Array<{
    category: VaultCategory;
    favorite: boolean;
    payload: DecryptedVaultPayload;
  }>
): Promise<number> {
  const CHUNK_SIZE = 400;
  let imported = 0;

  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const chunk = entries.slice(i, i + CHUNK_SIZE);
    const firestore = requireDb();
    const batch = writeBatch(firestore);
    for (const entry of chunk) {
      const itemId = crypto.randomUUID();
      const sanitized = validateAndSanitizePayload(entry.payload);
      const { iv, ciphertext } = await encryptJSON(key, sanitized);
      if (ciphertext.length > VAULT_CONSTRAINTS.MAX_CIPHERTEXT_LENGTH) {
        continue;
      }
      batch.set(doc(firestore, 'users', uid, 'items', itemId), {
        uid,
        category: entry.category,
        favorite: entry.favorite,
        iv,
        ciphertext,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      imported += 1;
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/items`);
    }
  }

  return imported;
}

export async function replaceVaultItemsBatch(
  uid: string,
  key: CryptoKey,
  entries: Array<{
    category: VaultCategory;
    favorite: boolean;
    payload: DecryptedVaultPayload;
  }>
): Promise<number> {
  try {
    const firestore = requireDb();
    const q = query(collection(firestore, 'users', uid, 'items'), where('uid', '==', uid));
    const snap = await getDocs(q);
    const CHUNK_SIZE = 400;
    for (let i = 0; i < snap.docs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(firestore);
      for (const docSnap of snap.docs.slice(i, i + CHUNK_SIZE)) {
        batch.delete(docSnap.ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/items`);
  }

  return importVaultItemsBatch(uid, key, entries);
}

export async function toggleFavoriteItem(
  uid: string,
  itemId: string,
  favorite: boolean
): Promise<void> {
  const path = `users/${uid}/items/${itemId}`;
  try {
    await updateDoc(doc(requireDb(), 'users', uid, 'items', itemId), {
      favorite,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVaultItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/items/${itemId}`;
  try {
    await deleteDoc(doc(requireDb(), 'users', uid, 'items', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function rotateMasterPassword(
  uid: string,
  newMasterPassword: string,
  currentItems: VaultItem[],
  currentMeta: VaultMetaDoc
): Promise<{ newKey: CryptoKey; newMeta: VaultMetaDoc }> {
  const newSalt = generateSalt();
  const iterations = VAULT_CONSTRAINTS.DEFAULT_KDF_ITERATIONS;
  const newKey = await deriveMasterKey(newMasterPassword, newSalt, iterations);
  const { verifier, verifierIv } = await createVerifier(newKey);

  const encryptedPayloads = await Promise.all(
    currentItems.map(async (item) => {
      const { iv, ciphertext } = await encryptJSON(newKey, item.payload);
      return { item, iv, ciphertext };
    })
  );

  // Commit vaultMeta update + item re-encryptions in batches
  const firestore = requireDb();
  const batch = writeBatch(firestore);
  batch.update(doc(firestore, 'users', uid, 'vaultMeta', 'config'), {
    salt: newSalt,
    verifier,
    verifierIv,
    kdfIterations: iterations,
    updatedAt: serverTimestamp(),
  });

  const firstChunk = encryptedPayloads.slice(0, 400);
  for (const entry of firstChunk) {
    batch.update(doc(firestore, 'users', uid, 'items', entry.item.id), {
      category: entry.item.category,
      favorite: entry.item.favorite,
      iv: entry.iv,
      ciphertext: entry.ciphertext,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    for (let i = 400; i < encryptedPayloads.length; i += 400) {
      const extraBatch = writeBatch(firestore);
      for (const entry of encryptedPayloads.slice(i, i + 400)) {
        extraBatch.update(doc(firestore, 'users', uid, 'items', entry.item.id), {
          category: entry.item.category,
          favorite: entry.item.favorite,
          iv: entry.iv,
          ciphertext: entry.ciphertext,
          updatedAt: serverTimestamp(),
        });
      }
      await extraBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/vaultMeta/config`);
  }

  return {
    newKey,
    newMeta: {
      ...currentMeta,
      salt: newSalt,
      verifier,
      verifierIv,
      kdfIterations: iterations,
      updatedAt: new Date(),
    },
  };
}

export async function resetEntireVault(uid: string): Promise<void> {
  try {
    const firestore = requireDb();
    const q = query(collection(firestore, 'users', uid, 'items'), where('uid', '==', uid));
    const snap = await getDocs(q);
    const CHUNK_SIZE = 400;
    for (let i = 0; i < snap.docs.length; i += CHUNK_SIZE) {
      const batch = writeBatch(firestore);
      for (const docSnap of snap.docs.slice(i, i + CHUNK_SIZE)) {
        batch.delete(docSnap.ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(firestore, 'users', uid, 'vaultMeta', 'config'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/vaultMeta/config`);
  }
}
