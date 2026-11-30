import { redirect } from "next/navigation";
import { getProfile } from "@/lib/data";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Začínáme" };

export default async function OnboardingPage() {
  const profile = await getProfile();
  if (profile.onboarded_at) redirect("/");
  return (
    <main className="mx-auto max-w-md px-5 py-8">
      <h1 className="text-2xl font-bold">Vítej! 👋</h1>
      <p className="mb-6 text-muted">Tři rychlé údaje a můžeš začít. Všechno půjde později změnit.</p>
      <OnboardingForm />
    </main>
  );
}
