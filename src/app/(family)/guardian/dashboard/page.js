import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getGuardianSession } from "@/lib/guardian-auth";
import { GuardianDashboard } from "@/components/guardian/guardian-dashboard";

export const instant = false;

export default async function GuardianDashboardPage() {
  await connection();
  const session = await getGuardianSession();
  if (!session) {
    redirect("/family-login");
  }

  return <GuardianDashboard />;
}
