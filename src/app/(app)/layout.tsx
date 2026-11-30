import { redirect } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { getProfile, materializeRecurring } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile.onboarded_at) redirect("/onboarding");
  await materializeRecurring();
  return (
    <>
      <main className="mx-auto max-w-xl px-4 pb-28 pt-[env(safe-area-inset-top)]">{children}</main>
      <BottomNav />
    </>
  );
}
