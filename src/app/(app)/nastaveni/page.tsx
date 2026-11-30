import { PageHeader } from "@/components/header";
import { getProfile, getSession } from "@/lib/data";
import { signOut } from "@/actions/auth";
import { ProfileForm, ThemeSwitch, PrivacySwitch, DeleteAccount } from "./settings-client";

export const metadata = { title: "Nastavení" };

export default async function SettingsPage() {
  const [profile, { user }] = await Promise.all([getProfile(), getSession()]);
  return (
    <>
      <PageHeader title="Nastavení" back="/vice" />
      <div className="space-y-4">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Měna a měsíční plán</h2>
          <ProfileForm profile={profile} />
        </section>
        <section className="card space-y-4 p-4">
          <h2 className="font-semibold">Vzhled a soukromí</h2>
          <ThemeSwitch />
          <PrivacySwitch />
        </section>
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Účet</h2>
          <p className="text-sm text-muted">Přihlášen jako {user.email}</p>
          <form action={signOut}>
            <button className="btn-ghost w-full">Odhlásit se</button>
          </form>
          <DeleteAccount />
        </section>
      </div>
    </>
  );
}
