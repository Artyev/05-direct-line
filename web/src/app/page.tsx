// Root: no profile → onboarding, otherwise → experience (Jobs arrives in a later task).
// The profile read is dynamic, so it runs inside <Suspense> (Cache Components).
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getProfile } from "@/lib/profile";

async function RedirectByProfile() {
  const profile = await getProfile();
  redirect(profile ? "/experience" : "/onboarding");
  return null;
}

export default function Home() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-500">Opening Direct Line…</p>}>
      <RedirectByProfile />
    </Suspense>
  );
}
