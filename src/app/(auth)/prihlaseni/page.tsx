import { AuthForm } from "../auth-form";

export const metadata = { title: "Přihlášení" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ chyba?: string }> }) {
  const { chyba } = await searchParams;
  return <AuthForm mode="login" notice={chyba ? "Odkaz je neplatný nebo vypršel. Zkus se přihlásit." : undefined} />;
}
