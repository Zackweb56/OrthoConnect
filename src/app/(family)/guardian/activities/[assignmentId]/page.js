import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getGuardianSession } from "@/lib/guardian-auth";
import { ActivityViewer } from "@/components/guardian/activity-viewer";

export const instant = false;

export default async function GuardianActivityViewerPage({ params }) {
  await connection();
  const session = await getGuardianSession();
  if (!session) {
    redirect("/family-login");
  }

  const { assignmentId } = await params;

  return <ActivityViewer assignmentId={assignmentId} />;
}
