import { Suspense } from "react";
import { GuardianShell } from "@/components/guardian/guardian-shell";
import { GuardianLoading } from "@/components/guardian/guardian-shared";

export const instant = false;

export default function GuardianPortalLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="family-theme min-h-screen bg-canvas text-fg">
          <GuardianLoading />
        </div>
      }
    >
      <GuardianShell>{children}</GuardianShell>
    </Suspense>
  );
}
