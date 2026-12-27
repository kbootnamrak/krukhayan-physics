import { createClient } from "@/lib/supabase/server";
import VisitTotal from "@/components/VisitTotal";
import DashboardHeader from "./DashboardHeader";
import DeviceBeacon from "./DeviceBeacon";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle()
    : { data: null };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <DashboardHeader displayName={user ? (profile?.full_name ?? user.email ?? "") : null} />
      {user && <DeviceBeacon />}
      <main className="flex-1">{children}</main>
      <VisitTotal className="px-4 py-4 text-center" />
    </div>
  );
}
