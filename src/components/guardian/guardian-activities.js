"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  FileText,
  Gamepad2,
  Image as ImageIcon,
  Library,
  List,
  Play,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorBanner, apiRequest, formatDate, formatDateTime } from "@/components/owner/shared";
import {
  ChildSelector,
  GuardianEmptyState,
  GuardianInfoAlert,
  GuardianLoading,
} from "@/components/guardian/guardian-shared";

const statusMeta = {
  ASSIGNED: { label: "À faire", variant: "warning" },
  COMPLETED: { label: "Terminée", variant: "success" },
  EXPIRED: { label: "Expirée", variant: "danger" },
  CANCELLED: { label: "Annulée", variant: "secondary" },
};

const attemptLabels = {
  SUCCESS: "Très bien",
  PARTIAL_SUCCESS: "Moyen",
  FAILED: "Difficile",
};

const layoutIcons = {
  GUIDED_EXERCISE: Play,
  FLASHCARDS: List,
  INTERACTIVE_GAME: Gamepad2,
  DAILY_ROUTINE: ImageIcon,
  PRINTABLE_WORKSHEET: FileText,
};

export function GuardianActivities() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPatientId = searchParams.get("patientId") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    let active = true;
    const url = requestedPatientId
      ? `/api/guardian/activities?patientId=${encodeURIComponent(requestedPatientId)}`
      : "/api/guardian/activities";

    apiRequest(url)
      .then((res) => {
        if (active) {
          setData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestedPatientId]);

  function handleSelectChild(childId) {
    setLoading(true);
    router.replace(`/guardian/activities?patientId=${encodeURIComponent(childId)}`);
  }

  if (loading && !data) {
    return <GuardianLoading label="Chargement des activités…" />;
  }

  if (error) {
    return <ErrorBanner message={error} />;
  }

  const { patients = [], activePatient, assignments = [] } = data || {};
  const patientQuery = activePatient
    ? `?patientId=${encodeURIComponent(activePatient.id)}`
    : "";

  const filtered = assignments.filter((a) =>
    filter === "ALL" ? true : a.status === filter,
  );

  const filterOptions = [
    { id: "ALL", label: `Toutes (${assignments.length})` },
    {
      id: "ASSIGNED",
      label: `À faire (${assignments.filter((a) => a.status === "ASSIGNED").length})`,
    },
    {
      id: "COMPLETED",
      label: `Terminées (${assignments.filter((a) => a.status === "COMPLETED").length})`,
    },
    {
      id: "EXPIRED",
      label: `Expirées (${assignments.filter((a) => a.status === "EXPIRED").length})`,
    },
  ];

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-fg">Activités à la maison</h1>
        {activePatient && (
          <p className="text-sm text-muted">
            Exercices et jeux assignés pour{" "}
            <strong className="text-fg">{activePatient.firstName}</strong>.
          </p>
        )}
      </div>

      <ChildSelector
        patients={patients}
        activePatientId={activePatient?.id}
        onSelect={handleSelectChild}
      />

      <GuardianInfoAlert>
        Appuyez sur une activité pour consulter les consignes, jouer ou télécharger la fiche, puis valider votre essai.
      </GuardianInfoAlert>

      {/* Filtres rapides */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filterOptions.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setFilter(opt.id)}
            className={`min-h-10 shrink-0 rounded-full px-4 text-xs font-bold transition-colors ${
              filter === opt.id
                ? "bg-primary text-primary-fg shadow-xs"
                : "border border-line bg-surface text-muted hover:bg-surface-soft hover:text-fg"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <GuardianEmptyState
          Icon={Library}
          title="Aucune activité trouvée"
          subtitle="Il n’y a aucune activité dans cette catégorie pour le moment."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((assignment) => {
            const meta = statusMeta[assignment.status] ?? {
              label: assignment.status,
              variant: "secondary",
            };
            const Icon =
              layoutIcons[assignment.activity?.layoutType] ?? Library;
            const lastAttempt = assignment.attempts?.[0];

            return (
              <Link
                key={assignment.id}
                href={`/guardian/activities/${encodeURIComponent(assignment.id)}${patientQuery}`}
                className="block"
              >
                <Card className="rounded-3xl border-line bg-surface transition-all hover:border-primary hover:shadow-sm active:scale-[0.99]">
                  <CardContent className="flex items-start gap-3.5 p-4">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        {assignment.dueDate && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <CalendarDays className="size-3.5" aria-hidden="true" />
                            {formatDate(assignment.dueDate)}
                          </span>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-fg">
                        {assignment.activity?.title_fr || assignment.activityKey}
                      </h2>
                      {assignment.activity?.domainLabel && (
                        <p className="text-xs text-muted">
                          {assignment.activity.domainLabel} ·{" "}
                          {assignment.activity.skillLabel}
                        </p>
                      )}
                      {assignment.specificNotes && (
                        <p className="text-xs text-muted italic">
                          Note du praticien : {assignment.specificNotes}
                        </p>
                      )}
                      {lastAttempt && (
                        <div className="flex items-center gap-1.5 pt-1 text-xs font-medium text-primary">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          <span>
                            Dernier essai :{" "}
                            {attemptLabels[lastAttempt.status] ||
                              lastAttempt.status}{" "}
                            ({formatDateTime(lastAttempt.completedAt)})
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
