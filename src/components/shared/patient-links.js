"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";

export function PatientLink({
  patientId,
  firstName,
  lastName,
  patientCode,
  showCode = true,
}) {
  const pathname = usePathname();
  const clinicSlug = pathname?.split("/").filter(Boolean)[0];
  const href = clinicSlug
    ? `/${encodeURIComponent(clinicSlug)}/patients/${patientId}`
    : `/patients/${patientId}`;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Link
        href={href}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        {firstName} {lastName}
      </Link>
      {showCode && patientCode && (
        <Badge variant="outline" className="font-mono">
          {patientCode}
        </Badge>
      )}
    </span>
  );
}

export function GuardianLink({ patientId, firstName, lastName }) {
  const pathname = usePathname();
  const clinicSlug = pathname?.split("/").filter(Boolean)[0];
  const href = clinicSlug
    ? `/${encodeURIComponent(clinicSlug)}/patients/${patientId}?tab=guardian`
    : `/patients/${patientId}?tab=guardian`;
  return (
    <Link
      href={href}
      className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline"
    >
      {firstName} {lastName}
    </Link>
  );
}
