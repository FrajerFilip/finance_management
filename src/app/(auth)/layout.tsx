export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-2xl font-black text-brand-fg">Kč</div>
        <h1 className="text-2xl font-bold">Finance</h1>
        <p className="text-sm text-muted">Přehled o tom, kam odcházejí peníze</p>
      </div>
      {children}
    </main>
  );
}
