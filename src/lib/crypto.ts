const VERIFIER_PLAINTEXT = 'KEYSTONE_VAULT_VERIFIER_V1';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToBase64(bytes);
}

export async function deriveMasterKey(
  masterPassword: string,
  saltBase64: string,
  iterations: number
): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(masterPassword),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const saltBytes = base64ToBytes(saltBase64);

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(saltBytes),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptJSON<T>(
  key: CryptoKey,
  data: T
): Promise<{ iv: string; ciphertext: string }> {
  const ivBytes = new Uint8Array(12);
  crypto.getRandomValues(ivBytes);
  const plaintext = textEncoder.encode(JSON.stringify(data));
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(ivBytes) },
    key,
    plaintext
  );
  return {
    iv: bytesToBase64(ivBytes),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
  };
}

export async function decryptJSON<T>(
  key: CryptoKey,
  ivBase64: string,
  ciphertextBase64: string
): Promise<T> {
  const ivBytes = base64ToBytes(ivBase64);
  const cipherBytes = base64ToBytes(ciphertextBase64);
  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(ivBytes) },
    key,
    toArrayBuffer(cipherBytes)
  );
  const decoded = textDecoder.decode(decryptedBuffer);
  return JSON.parse(decoded) as T;
}

export async function createVerifier(
  key: CryptoKey
): Promise<{ verifier: string; verifierIv: string }> {
  const { iv, ciphertext } = await encryptJSON(key, {
    token: VERIFIER_PLAINTEXT,
  });
  return {
    verifier: ciphertext,
    verifierIv: iv,
  };
}

export async function verifyMasterKey(
  key: CryptoKey,
  verifier: string,
  verifierIv: string
): Promise<boolean> {
  try {
    const result = await decryptJSON<{ token?: string }>(
      key,
      verifierIv,
      verifier
    );
    return result.token === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}

export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const UPPER_CLEAR = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const LOWER_CLEAR = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '0123456789';
const DIGITS_CLEAR = '23456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';

function randomInt(max: number): number {
  const limit = Math.floor(0xffffffff / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % max;
    }
  }
}

export function generatePassword(options: PasswordGeneratorOptions): string {
  const pools: string[] = [];
  if (options.uppercase) {
    pools.push(options.excludeAmbiguous ? UPPER_CLEAR : UPPER);
  }
  if (options.lowercase) {
    pools.push(options.excludeAmbiguous ? LOWER_CLEAR : LOWER);
  }
  if (options.numbers) {
    pools.push(options.excludeAmbiguous ? DIGITS_CLEAR : DIGITS);
  }
  if (options.symbols) {
    pools.push(SYMBOLS);
  }

  if (pools.length === 0) {
    pools.push(LOWER, DIGITS);
  }

  const combined = pools.join('');
  const length = Math.max(8, Math.min(64, options.length));
  const chars: string[] = [];

  // Guarantee at least one character from each active pool
  for (const pool of pools) {
    if (chars.length < length) {
      chars.push(pool[randomInt(pool.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[randomInt(combined.length)]);
  }

  // Fisher-Yates unbiased shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

const WORD_LIST = [
  'acorn', 'anchor', 'apricot', 'arch', 'arrow', 'aspen', 'atlas', 'aurora',
  'autumn', 'badger', 'bamboo', 'beacon', 'breeze', 'bridge', 'bronze', 'brook',
  'canyon', 'carbon', 'cascade', 'cedar', 'cinder', 'cipher', 'citadel', 'clover',
  'cobalt', 'comet', 'compass', 'copper', 'coral', 'crater', 'crest', 'crimson',
  'crystal', 'cypress', 'dawn', 'delta', 'desert', 'diamond', 'dolphin', 'drift',
  'dusk', 'eagle', 'eclipse', 'ember', 'emerald', 'enigma', 'equinox', 'evergreen',
  'falcon', 'fern', 'fjord', 'flint', 'forest', 'fortress', 'fossil', 'fountain',
  'frost', 'galaxy', 'garnet', 'gazelle', 'glacier', 'granite', 'gravel', 'harbor',
  'harvest', 'haven', 'hawk', 'hazel', 'hearth', 'helium', 'heron', 'horizon',
  'indigo', 'island', 'ivory', 'jade', 'jasper', 'juniper', 'kestrel', 'keystone',
  'lagoon', 'lantern', 'larch', 'laurel', 'legend', 'lichen', 'linden', 'lotus',
  'lunar', 'lynx', 'magnet', 'maple', 'marble', 'meadow', 'mercury', 'meridian',
  'meteor', 'mica', 'mirage', 'monarch', 'monolith', 'moonbeam', 'moss', 'mountain',
  'nebula', 'nectar', 'nimbus', 'north', 'oak', 'oasis', 'obsidian', 'ocean',
  'olive', 'onyx', 'opal', 'orbit', 'orchid', 'osprey', 'otter', 'outpost',
  'paladin', 'panther', 'paradox', 'pebble', 'pelican', 'pendulum', 'pepper', 'peregrine',
  'petal', 'phantom', 'phoenix', 'pioneer', 'planet', 'platinum', 'plume', 'polar',
  'poplar', 'prism', 'pulsar', 'python', 'quartz', 'quiver', 'radium', 'raindrop',
  'raptor', 'raven', 'redwood', 'reef', 'ridge', 'ripple', 'river', 'robin',
  'rocket', 'rosemary', 'ruby', 'saffron', 'sage', 'salmon', 'sapphire', 'saturn',
  'scarlet', 'schooner', 'sequoia', 'shadow', 'shelter', 'shimmer', 'sierra', 'signal',
  'silver', 'skyline', 'slate', 'solstice', 'sonar', 'sparrow', 'spectra', 'spruce',
  'starlight', 'stealth', 'steel', 'summit', 'sundial', 'sunrise', 'sunset', 'swift',
  'sycamore', 'talon', 'tangerine', 'tempest', 'terrace', 'thistle', 'thunder', 'timber',
  'titanium', 'topaz', 'torrent', 'trail', 'trident', 'tundra', 'turf', 'turquoise',
  'twilight', 'umbra', 'valley', 'vanguard', 'velvet', 'venture', 'verge', 'vertex',
  'vessel', 'violet', 'voyager', 'walnut', 'warden', 'waterfall', 'whisper', 'willow',
  'windward', 'winter', 'wren', 'zenith', 'zephyr', 'zircon',
];

export interface PassphraseOptions {
  wordCount: number;
  separator: '-' | '.' | '_' | ' ';
  capitalize: boolean;
  includeNumber: boolean;
}

export function generatePassphrase(options: PassphraseOptions): string {
  const count = Math.max(3, Math.min(8, options.wordCount));
  const words: string[] = [];
  for (let i = 0; i < count; i++) {
    let word = WORD_LIST[randomInt(WORD_LIST.length)];
    if (options.capitalize) {
      word = word.charAt(0).toUpperCase() + word.slice(1);
    }
    words.push(word);
  }
  if (options.includeNumber) {
    const numIndex = randomInt(words.length);
    words[numIndex] = `${words[numIndex]}${randomInt(90) + 10}`;
  }
  return words.join(options.separator);
}

export type StrengthTier = 'weak' | 'fair' | 'strong' | 'excellent';

export interface PasswordStrengthResult {
  entropyBits: number;
  tier: StrengthTier;
  label: string;
  crackTimeLabel: string;
  suggestions: string[];
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      entropyBits: 0,
      tier: 'weak',
      label: 'Empty',
      crackTimeLabel: 'Instant',
      suggestions: ['Enter a password'],
    };
  }

  let poolSize = 0;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigits = /[0-9]/.test(password);
  const hasSymbols = /[^a-zA-Z0-9]/.test(password);

  if (hasLower) poolSize += 26;
  if (hasUpper) poolSize += 26;
  if (hasDigits) poolSize += 10;
  if (hasSymbols) poolSize += 32;

  const uniqueChars = new Set(password).size;
  const effectiveLength =
    password.length * (0.4 + 0.6 * (uniqueChars / Math.max(1, password.length)));

  // Detect simple sequential or repeated patterns
  const hasRepeat = /(.)\1{2,}/.test(password);
  const penalty = hasRepeat ? 10 : 0;

  const rawEntropy = poolSize > 0 ? effectiveLength * Math.log2(poolSize) : 0;
  const entropyBits = Math.max(0, Math.round(rawEntropy - penalty));

  const suggestions: string[] = [];
  if (password.length < 14) suggestions.push('Use 14 or more characters');
  if (!hasUpper) suggestions.push('Add uppercase letters');
  if (!hasLower) suggestions.push('Add lowercase letters');
  if (!hasDigits) suggestions.push('Add numbers');
  if (!hasSymbols) suggestions.push('Add special symbols');
  if (hasRepeat) suggestions.push('Avoid repeated characters');

  let tier: StrengthTier = 'weak';
  let label = 'Weak';
  if (entropyBits >= 85) {
    tier = 'excellent';
    label = 'Excellent';
  } else if (entropyBits >= 62) {
    tier = 'strong';
    label = 'Strong';
  } else if (entropyBits >= 40) {
    tier = 'fair';
    label = 'Fair';
  }

  // Approximate offline cracking estimate at 10^10 guesses/sec
  const guesses = Math.pow(2, Math.min(entropyBits, 128));
  const seconds = guesses / 1e10;
  let crackTimeLabel = 'Less than 1 second';
  if (seconds > 3.15e12) crackTimeLabel = 'Centuries+';
  else if (seconds > 3.15e7) crackTimeLabel = `${Math.round(seconds / 3.15e7)} years`;
  else if (seconds > 86400) crackTimeLabel = `${Math.round(seconds / 86400)} days`;
  else if (seconds > 3600) crackTimeLabel = `${Math.round(seconds / 3600)} hours`;
  else if (seconds > 60) crackTimeLabel = `${Math.round(seconds / 60)} minutes`;
  else if (seconds >= 1) crackTimeLabel = `${Math.round(seconds)} seconds`;

  return {
    entropyBits,
    tier,
    label,
    crackTimeLabel,
    suggestions,
  };
}

// RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30-second interval)
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodeBase32(input: string): Uint8Array | null {
  const clean = input.toUpperCase().replace(/[\s=-]/g, '');
  if (!clean || clean.length < 8) return null;

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(output);
}

export async function generateTOTP(
  secretBase32: string,
  nowMs = Date.now()
): Promise<{ code: string; secondsRemaining: number } | null> {
  const secretBytes = decodeBase32(secretBase32);
  if (!secretBytes || secretBytes.length === 0) return null;

  const epochSeconds = Math.floor(nowMs / 1000);
  const counter = Math.floor(epochSeconds / 30);
  const secondsRemaining = 30 - (epochSeconds % 30);

  const counterBytes = new Uint8Array(8);
  let tmp = counter;
  for (let i = 7; i >= 0; i--) {
    counterBytes[i] = tmp & 0xff;
    tmp = Math.floor(tmp / 256);
  }

  try {
    const hmacKey = await crypto.subtle.importKey(
      'raw',
      toArrayBuffer(secretBytes),
      { name: 'HMAC', hash: 'SHA-1' },
      false,
      ['sign']
    );
    const sig = new Uint8Array(
      await crypto.subtle.sign('HMAC', hmacKey, toArrayBuffer(counterBytes))
    );
    const offset = sig[sig.length - 1] & 0x0f;
    const binary =
      ((sig[offset] & 0x7f) << 24) |
      ((sig[offset + 1] & 0xff) << 16) |
      ((sig[offset + 2] & 0xff) << 8) |
      (sig[offset + 3] & 0xff);
    const code = String(binary % 1000000).padStart(6, '0');
    return { code, secondsRemaining };
  } catch {
    return null;
  }
}
