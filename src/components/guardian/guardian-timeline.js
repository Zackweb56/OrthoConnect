"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Clock, MessageSquareText, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorBanner, apiRequest, formatDate, formatDateTime } from "@/components/owner/shared";
import {
  ChildSelector,
  GuardianEmptyState,
  GuardianInfoAlert,
  GuardianLoading,
} from "@/components/guardian/guardian-shared";

const sessionKinds = {
  ASSESSMENT: "Bilan",
  THERAPY: "Rééducation",
  CONSULTATION: "Consultation",
  OTHER: "Autre",
};

const sessionStatusLabels = {
  IN_PROGRESS: { label: "En cours", variant: "info" },
  COMPLETED: { label: "Terminée", variant: "success" },
  INTERRUPTED: { label: "Interrompue", variant: "warning" },
};

export function GuardianTimeline() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPatientId = searchParams.get("patientId") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const url = requestedPatientId
      ? `/api/guardian/timeline?patientId=${encodeURIComponent(requestedPatientId)}`
      : "/api/guardian/timeline";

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
    router.replace(`/guardian/timeline?patientId=${encodeURIComponent(childId)}`);
  }

  if (loading && !data) {
    return <GuardianLoading label="Chargement du suivi…" />;
  }

  if (error) {
    return <ErrorBanner message={error} />;
  }

  const { patients = [], activePatient, sessions = [] } = data || {};

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-fg">Suivi des séances</h1>
        {activePatient && (
          <p className="text-sm text-muted">
            Historique des séances et observations partagées pour{" "}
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
        Seules les notes cliniques que votre orthophoniste a choisi de partager avec vous sont affichées ci-dessous.
      </GuardianInfoAlert>

      {sessions.length === 0 ? (
        <GuardianEmptyState
          Icon={CalendarDays}
          title="Aucune séance enregistrée"
          subtitle="L’historique des séances et les notes du praticien apparaîtront ici."
        />
      ) : (
        <div className="relative space-y-4 before:absolute before:inset-y-4 before:start-5 before:w-0.5 before:bg-line/70">
          {sessions.map((session) => {
            const st = sessionStatusLabels[session.status] ?? {
              label: session.status,
              variant: "secondary",
            };
            const visibleNotes = session.sessionNotes || [];

            return (
              <div key={session.id} className="relative ps-12">
                <span
                  aria-hidden="true"
                  className="absolute start-2.5 top-5 flex size-5 items-center justify-center rounded-full border-2 border-primary bg-surface shadow-xs"
                >
                  <span className="size-2 rounded-full bg-primary" />
                </span>

                <Card className="rounded-3xl border-line bg-surface shadow-xs">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-fg">
                          Séance du {formatDate(session.startedAt)}
                        </p>
                        <p className="flex items-center gap-2 text-xs text-muted">
                          <span>{formatDateTime(session.startedAt)}</span>
                          {session.durationMinutes != null && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3" aria-hidden="true" />
                              {session.durationMinutes} min
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">
                          {sessionKinds[session.kind] || session.kind}
                        </Badge>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </div>
                    </div>

                    {visibleNotes.length > 0 ? (
                      <div className="space-y-2.5">
                        {visibleNotes.map((note) => (
                          <div
                            key={note.id}
                            className="rounded-2xl border border-primary/15 bg-surface-soft/50 p-3.5 text-sm"
                          >
                            <p className="font-semibold text-primary">
                              Séance du {formatDate(session.startedAt)}. Note du
                              praticien :
                            </p>
                            <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-fg">
                              {note.content}
                            </p>
                            {note.author?.name && (
                              <p className="mt-2 flex items-center gap-1 text-xs text-muted">
                                <UserRound className="size-3" aria-hidden="true" />
                                {note.author.name}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-2xl bg-surface-soft/30 px-3 py-2.5 text-xs text-muted">
                        <MessageSquareText className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Aucune note partagée pour cette séance.</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
