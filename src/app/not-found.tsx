import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-5 text-center">
      <div className="mb-2 text-4xl">🤷</div>
      <h1 className="text-xl font-bold">Stránka nenalezena</h1>
      <Link href="/" className="btn-primary mt-6">
        Zpět na přehled
      </Link>
    </main>
  );
}
