"use client";

import { PageHeader } from "@/components/header";
import { Skeleton } from "@/components/app-shell";
import { BackupPanel } from "@/components/backup";
import { LockSettings } from "./lock-settings";
import { BusinessToggle, WastefulPicker } from "./feature-settings";
import { useQuery } from "@/lib/store";
import { CLOUD_ENABLED } from "@/lib/supabase/client";
import { AccountSection, CloudMigration, DeleteAccount, PrivacySwitch, ProfileForm, ThemeSwitch } from "./settings-client";

export default function SettingsPage() {
  const { data } = useQuery(async (r) => ({ profile: await r.getProfile(), categories: await r.listCategories() }), []);
  if (!data) return <Skeleton />;
  const { profile, categories } = data;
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
        <section className="card space-y-4 p-4">
          <h2 className="font-semibold">Funkce</h2>
          <BusinessToggle profile={profile} />
          <WastefulPicker profile={profile} categories={categories} />
        </section>
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Zámek aplikace</h2>
          <LockSettings />
        </section>
        <section className="card p-4" id="zaloha">
          <h2 className="mb-3 font-semibold">Záloha a export</h2>
          <BackupPanel />
        </section>
        {CLOUD_ENABLED && <CloudMigration />}
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">{CLOUD_ENABLED ? "Účet" : "Úložiště"}</h2>
          <AccountSection />
          <DeleteAccount />
        </section>
      </div>
    </>
  );
}
