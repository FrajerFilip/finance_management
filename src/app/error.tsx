"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-5 text-center">
      <div className="mb-2 text-4xl">⚠️</div>
      <h1 className="text-xl font-bold">Něco se pokazilo</h1>
      <p className="mt-1 text-sm text-muted">Zkus to prosím znovu. Pokud jsi delší dobu aplikaci nepoužíval/a, databáze se možná právě probouzí.</p>
      <button onClick={reset} className="btn-primary mt-6">
        Zkusit znovu
      </button>
    </main>
  );
}
