/**
 * Zámek aplikace (PIN / biometrie) – platí pro toto zařízení.
 * PIN se ukládá jen jako PBKDF2-SHA256 otisk se solí. Biometrie používá WebAuthn
 * (platformní ověřovač: otisk prstu, Face ID, Windows Hello) – bez serveru slouží
 * jako místní „brána“, stejně jako PIN. Data samotná zámek nešifruje (viz DECISIONS.md).
 */

const KEY = "finance:lock";
const UNLOCK_KEY = "finance:unlocked-at";
const HIDDEN_KEY = "finance:hidden-at";
const FAIL_KEY = "finance:lock-fails";
const ITERATIONS = 150_000;
export const MAX_ATTEMPTS = 5;
export const COOLDOWN_MS = 30_000;

export interface LockConfig {
  salt: string;
  hash: string;
  length: number;
  iterations: number;
  /** Po kolika minutách na pozadí se aplikace zamkne (0 = hned). */
  timeoutMin: number;
  credentialId?: string;
}

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf instanceof Uint8Array ? buf : new Uint8Array(buf)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

function read<T>(storage: Storage | undefined, key: string): T | null {
  try {
    const v = storage?.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function write(storage: Storage | undefined, key: string, value: unknown) {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, JSON.stringify(value));
  } catch {}
}
const local = () => (typeof localStorage === "undefined" ? undefined : localStorage);
const session = () => (typeof sessionStorage === "undefined" ? undefined : sessionStorage);

export function getLockConfig(): LockConfig | null {
  return read<LockConfig>(local(), KEY);
}

export function isPinValid(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return b64(bits);
}

export async function setPin(pin: string, timeoutMin = getLockConfig()?.timeoutMin ?? 1): Promise<void> {
  if (!isPinValid(pin)) throw new Error("PIN musí mít 4–8 číslic.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prev = getLockConfig();
  write(local(), KEY, { salt: b64(salt), hash: await derive(pin, salt, ITERATIONS), length: pin.length, iterations: ITERATIONS, timeoutMin, credentialId: prev?.credentialId } satisfies LockConfig);
  markUnlocked();
}

export function updateLockConfig(patch: Partial<Pick<LockConfig, "timeoutMin" | "credentialId">>) {
  const c = getLockConfig();
  if (c) write(local(), KEY, { ...c, ...patch });
}

export function removeLock() {
  write(local(), KEY, null);
  write(local(), FAIL_KEY, null);
}

/** Zbývající čekání po opakovaném zadání špatného PINu (ms). */
export function cooldownLeft(): number {
  const f = read<{ count: number; until: number }>(local(), FAIL_KEY);
  return f && f.until > Date.now() ? f.until - Date.now() : 0;
}

export async function verifyPin(pin: string): Promise<boolean> {
  const c = getLockConfig();
  if (!c || cooldownLeft() > 0) return false;
  const ok = (await derive(pin, unb64(c.salt), c.iterations)) === c.hash;
  const f = read<{ count: number; until: number }>(local(), FAIL_KEY) ?? { count: 0, until: 0 };
  if (ok) {
    write(local(), FAIL_KEY, null);
    markUnlocked();
  } else {
    const count = f.count + 1;
    write(local(), FAIL_KEY, count >= MAX_ATTEMPTS ? { count: 0, until: Date.now() + COOLDOWN_MS } : { count, until: 0 });
  }
  return ok;
}

export function markUnlocked() {
  write(session(), UNLOCK_KEY, Date.now());
  write(session(), HIDDEN_KEY, null);
}

export function markHidden() {
  write(session(), HIDDEN_KEY, Date.now());
}

/** Má se teď zobrazit zámek? (nastavený PIN a v této relaci neodemčeno / dlouho na pozadí) */
export function shouldLock(now = Date.now()): boolean {
  const c = getLockConfig();
  if (!c) return false;
  if (!read<number>(session(), UNLOCK_KEY)) return true;
  const hiddenAt = read<number>(session(), HIDDEN_KEY);
  return hiddenAt !== null && now - hiddenAt >= c.timeoutMin * 60_000;
}

export function lockNow() {
  write(session(), UNLOCK_KEY, null);
}

// ---------- Biometrie (WebAuthn) ----------
export async function biometricAvailable(): Promise<boolean> {
  try {
    return typeof PublicKeyCredential !== "undefined" && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

export async function enableBiometric(): Promise<void> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Finance", id: location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "finance", displayName: "Finance" },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error("Biometrii se nepodařilo nastavit.");
  updateLockConfig({ credentialId: b64(cred.rawId) });
}

export async function unlockWithBiometric(): Promise<boolean> {
  const c = getLockConfig();
  if (!c?.credentialId) return false;
  try {
    const res = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: unb64(c.credentialId) as BufferSource }],
        userVerification: "required",
        timeout: 60_000,
      },
    });
    if (!res) return false;
    markUnlocked();
    return true;
  } catch {
    return false;
  }
}
