const STORAGE_KEY = 'massacare_admin_passcode_v1';
const HASH_SALT = 'massacare-tz-admin-lock-v1';
const DEFAULT_PASSCODE = '123456';

interface StoredLocalHash {
  hash: string;
  updatedAt: number;
}

function fallbackHash(input: string): string {
  // Deterministic non-crypto fallback only for environments without Web Crypto
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

async function computeHash(password: string): Promise<string> {
  const salted = `${HASH_SALT}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back safely below
  }
  return fallbackHash(salted);
}

function readStoredHash(): StoredLocalHash | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocalHash>;
    if (typeof parsed.hash === 'string' && parsed.hash.length >= 16) {
      return {
        hash: parsed.hash,
        updatedAt: Number(parsed.updatedAt || Date.now()),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyLocalAdminPasscode(password: string): Promise<boolean> {
  const candidate = password.trim();
  if (!candidate) return false;
  const candidateHash = await computeHash(candidate);
  const stored = readStoredHash();
  const expectedHash = stored ? stored.hash : await computeHash(DEFAULT_PASSCODE);
  if (candidateHash === expectedHash) return true;
  // Handle case where stored hash used fallback or Web Crypto toggled
  if (stored && stored.hash.startsWith('fb_')) {
    return fallbackHash(`${HASH_SALT}:${candidate}`) === stored.hash;
  }
  return false;
}

export async function changeLocalAdminPasscode(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const validCurrent = await verifyLocalAdminPasscode(currentPassword);
  if (!validCurrent) {
    return { ok: false, error: 'Password ya sasa si sahihi.' };
  }
  const cleanNew = newPassword.trim();
  if (cleanNew.length < 6) {
    return {
      ok: false,
      error: 'Password mpya lazima iwe na angalau herufi au tarakimu 6.',
    };
  }
  try {
    const hash = await computeHash(cleanNew);
    const record: StoredLocalHash = { hash, updatedAt: Date.now() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Imeshindikana kuhifadhi password mpya kwenye kifaa hiki.',
    };
  }
}

export function isCustomLocalAdminPasscodeSet(): boolean {
  return readStoredHash() !== null;
}

export function createLocalAdminSessionToken(): string {
  const rand = Math.random().toString(36).slice(2, 12);
  return `local_admin_${Date.now()}_${rand}`;
}
