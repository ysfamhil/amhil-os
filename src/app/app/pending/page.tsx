import { redirect } from "next/navigation";
import { Clock, ShieldOff } from "lucide-react";
import { getSessionProfile } from "@/lib/auth";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthDetail, authSecondary } from "@/components/auth/auth-ui";

export default async function PendingPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/app/login");

  if (session.profile?.status === "approved") redirect("/app/dashboard");

  const suspended = session.profile?.status === "suspended";

  return (
    <AuthShell
      title={suspended ? "Account suspended" : "Awaiting approval"}
      icon={suspended ? <ShieldOff size={20} /> : <Clock size={20} />}
      tone={suspended ? "red" : "amber"}
      description={
        suspended
          ? "Your access to AMHIL OS has been suspended. If you think this is a mistake, reach out to the owner."
          : "Your email is confirmed, thanks for signing up. An admin still needs to approve your account before you can get in."
      }
    >
      <div className="flex flex-col gap-4">
        {session.email && <AuthDetail label="Signed in as">{session.email}</AuthDetail>}
        {!suspended && <p className="text-[13.5px] text-t4">You&apos;ll be able to sign in as soon as that happens. There&apos;s nothing else to do for now.</p>}
        <SignOutButton className={authSecondary} />
      </div>
    </AuthShell>
  );
}
