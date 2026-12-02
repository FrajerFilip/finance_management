export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <h1 className="text-[28px] font-medium tracking-[-0.01em]">
          Finance<span className="text-brand">.</span>
        </h1>
        <p className="mt-1 text-sm text-muted">Kniha příjmů a výdajů v kapse</p>
      </div>
      {children}
    </main>
  );
}
