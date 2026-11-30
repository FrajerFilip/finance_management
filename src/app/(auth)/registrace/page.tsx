import { AuthForm } from "../auth-form";

export const metadata = { title: "Registrace" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ smazano?: string }> }) {
  const { smazano } = await searchParams;
  return <AuthForm mode="register" notice={smazano ? "Tvůj účet a všechna data byla smazána." : undefined} />;
}
