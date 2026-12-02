import { beforeEach, describe, expect, it, vi } from "vitest";

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}

beforeEach(() => {
  vi.stubGlobal("localStorage", new MemoryStorage());
  vi.stubGlobal("sessionStorage", new MemoryStorage());
  vi.useRealTimers();
});

const lock = () => import("./lock");

describe("lock", () => {
  it("no PIN → never locked", async () => {
    const l = await lock();
    expect(l.shouldLock()).toBe(false);
  });

  it("stores only a salted hash and verifies", async () => {
    const l = await lock();
    await l.setPin("1234");
    const raw = localStorage.getItem("finance:lock")!;
    expect(raw).not.toContain("1234");
    expect(l.getLockConfig()!.length).toBe(4);
    expect(await l.verifyPin("0000")).toBe(false);
    expect(await l.verifyPin("1234")).toBe(true);
  });

  it("rejects invalid PINs", async () => {
    const l = await lock();
    await expect(l.setPin("12")).rejects.toThrow();
    await expect(l.setPin("12ab")).rejects.toThrow();
  });

  it("locks on new session and after timeout in background", async () => {
    const l = await lock();
    await l.setPin("123456", 5);
    expect(l.shouldLock()).toBe(false); // právě nastaveno = odemčeno
    l.markHidden();
    const hiddenAt = Date.now();
    expect(l.shouldLock(hiddenAt + 4 * 60_000)).toBe(false);
    expect(l.shouldLock(hiddenAt + 5 * 60_000)).toBe(true);
    sessionStorage.clear(); // nové spuštění aplikace
    expect(l.shouldLock()).toBe(true);
    await l.verifyPin("123456");
    expect(l.shouldLock()).toBe(false);
  });

  it("cooldown after 5 wrong attempts", async () => {
    const l = await lock();
    await l.setPin("1234");
    for (let i = 0; i < l.MAX_ATTEMPTS; i++) expect(await l.verifyPin("9999")).toBe(false);
    expect(l.cooldownLeft()).toBeGreaterThan(0);
    expect(await l.verifyPin("1234")).toBe(false); // i správný PIN během čekání
  });

  it("remove lock", async () => {
    const l = await lock();
    await l.setPin("1234");
    l.removeLock();
    sessionStorage.clear();
    expect(l.shouldLock()).toBe(false);
  });
});
