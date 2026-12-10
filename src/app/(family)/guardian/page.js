import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getGuardianSession } from "@/lib/guardian-auth";

export const instant = false;

export default async function GuardianIndexPage() {
  await connection();
  const session = await getGuardianSession();
  if (session) {
    redirect("/guardian/dashboard");
  }
  redirect("/family-login");
}
