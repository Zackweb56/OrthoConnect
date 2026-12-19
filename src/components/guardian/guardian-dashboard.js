"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Gamepad2,
  Play,
  Sparkles,
  Ticket,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ErrorBanner,
  apiRequest,
  formatDate,
  formatDateTime,
} from "@/components/owner/shared";
import {
  ChildSelector,
  GuardianEmptyState,
  GuardianInfoAlert,
  GuardianLoading,
} from "@/components/guardian/guardian-shared";

const appointmentTypes = {
  INITIAL_CONSULTATION: "Consultation initiale",
  ASSESSMENT_SESSION: "Séance de bilan",
  THERAPY_SESSION: "Séance de rééducation",
  FOLLOW_UP: "Suivi",
  OTHER: "Autre",
};

const appointmentStatuses = {
  SCHEDULED: { label: "Planifié", variant: "info" },
  CONFIRMED: { label: "Confirmé", variant: "success" },
  CHECKED_IN: { label: "En salle d'attente", variant: "warning" },
};

const layoutLabels = {
  GUIDED_EXERCISE: "Exercice guidé",
  FLASHCARDS: "Cartes illustrées",
  INTERACTIVE_GAME: "Jeu interactif",
  DAILY_ROUTINE: "Routine quotidienne",
  PRINTABLE_WORKSHEET: "Fiche PDF",
};

function formatOrdinalFr(position) {
  return position === 1 ? "1ère" : `${position}ème`;
}

export function GuardianDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPatientId = searchParams.get("patientId") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const url = requestedPatientId
      ? `/api/guardian/dashboard?patientId=${encodeURIComponent(requestedPatientId)}`
      : "/api/guardian/dashboard";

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
    router.replace(
      `/guardian/dashboard?patientId=${encodeURIComponent(childId)}`,
    );
  }

  if (loading && !data) {
    return <GuardianLoading />;
  }

  if (error) {
    return <ErrorBanner message={error} />;
  }

  const {
    guardian,
    clinic,
    patients = [],
    activePatient,
    waitingTicket,
    nextAppointment,
    pendingAssignments = [],
  } = data || {};

  const patientQuery = activePatient
    ? `?patientId=${encodeURIComponent(activePatient.id)}`
    : "";

  return (
    <section className="space-y-5">
      {/* Salutation chaleureuse */}
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          {clinic?.name || "Cabinet d'orthophonie"}
        </p>
        <h1 className="text-2xl font-bold text-fg">
          Bonjour {guardian?.firstName} 👋
        </h1>
        {activePatient && (
          <p className="text-sm text-muted">
            Voici le suivi de{" "}
            <strong className="text-fg">
              {activePatient.firstName} {activePatient.lastName}
            </strong>
            .
          </p>
        )}
      </div>

      <ChildSelector
        patients={patients}
        activePatientId={activePatient?.id}
        onSelect={handleSelectChild}
      />

      <GuardianInfoAlert>
        Retrouvez ici votre ticket en salle d’attente, le prochain rendez-vous
        et les exercices à faire à la maison.
      </GuardianInfoAlert>

      {/* Ticket numérique (Salle d'attente) */}
      {waitingTicket && activePatient && (
        <div
          role="status"
          className="relative overflow-hidden rounded-3xl border-2 border-info/40 bg-info/10 p-4 shadow-sm"
        >
          <div className="flex items-center gap-3.5">
            <div className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-info/10 text-warning">
              <Ticket className="size-6" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute -end-1 -top-1 flex size-3.5"
              >
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-info opacity-75" />
                <span className="relative inline-flex size-3.5 rounded-full border-2 border-surface bg-info" />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-info/10 px-2.5 py-0.5 text-xs font-bold text-fg animate-pulse">
                  En salle d’attente
                </span>
                <span className="text-xs text-muted">
                  Arrivée : {formatDateTime(waitingTicket.arrivedAt)}
                </span>
              </div>
              <p className="mt-1.5 text-base font-bold text-fg">
                {activePatient.firstName} est en salle d&apos;attente. Position
                :{" "}
                <span className="text-fg">
                  {formatOrdinalFr(waitingTicket.position)}
                </span>
                .
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Prochain rendez-vous */}
      <Card className="rounded-3xl border-line bg-surface shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarDays className="size-5" aria-hidden="true" />
            </span>
            Prochain rendez-vous
          </CardTitle>
        </CardHeader>
        <CardContent>
          {nextAppointment ? (
            <div className="space-y-3 rounded-2xl border border-line/70 bg-surface-soft/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-bold text-fg">
                  {formatDateTime(nextAppointment.startAt)}
                </span>
                <Badge
                  variant={
                    appointmentStatuses[nextAppointment.status]?.variant ||
                    "info"
                  }
                >
                  {appointmentStatuses[nextAppointment.status]?.label ||
                    nextAppointment.status}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                <span className="font-medium text-fg">
                  {appointmentTypes[nextAppointment.type] ||
                    nextAppointment.type}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" aria-hidden="true" />
                  {nextAppointment.durationMinutes} min
                </span>
              </div>
            </div>
          ) : (
            <GuardianEmptyState
              Icon={CalendarDays}
              title="Aucun rendez-vous prévu"
              subtitle="Votre prochain rendez-vous apparaîtra ici dès qu’il sera planifié par le cabinet."
            />
          )}
        </CardContent>
      </Card>

      {/* Activités à faire à la maison */}
      <Card className="rounded-3xl border-line bg-surface shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-plum-soft text-fg">
              <Gamepad2 className="size-5" aria-hidden="true" />
            </span>
            Activités à faire ({pendingAssignments.length})
          </CardTitle>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="rounded-full text-primary"
          >
            <Link href={`/guardian/activities${patientQuery}`}>
              Tout voir
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {pendingAssignments.length === 0 ? (
            <GuardianEmptyState
              Icon={Sparkles}
              title="Aucune activité en attente"
              subtitle="Bravo ! Tous les exercices assignés ont été complétés ou aucun exercice n’est en cours."
            />
          ) : (
            <div className="space-y-3">
              {pendingAssignments.map((assignment) => (
                <Link
                  key={assignment.id}
                  href={`/guardian/activities/${encodeURIComponent(assignment.id)}${patientQuery}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 transition-all hover:border-primary hover:bg-surface-soft/40 active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="primary">
                        {layoutLabels[assignment.activity?.layoutType] ||
                          "Activité"}
                      </Badge>
                      {assignment.dueDate && (
                        <Badge
                          variant={
                            new Date(assignment.dueDate) < new Date()
                              ? "danger"
                              : "warning"
                          }
                        >
                          Pour le {formatDate(assignment.dueDate)}
                        </Badge>
                      )}
                    </div>
                    <h3 className="truncate text-base font-bold text-fg group-hover:text-primary">
                      {assignment.activity?.title_fr || assignment.activityKey}
                    </h3>
                    {assignment.activity?.skillLabel && (
                      <p className="truncate text-xs text-muted">
                        {assignment.activity.domainLabel} ·{" "}
                        {assignment.activity.skillLabel}
                      </p>
                    )}
                    {assignment.specificNotes && (
                      <p className="line-clamp-2 text-xs text-muted italic">
                        « {assignment.specificNotes} »
                      </p>
                    )}
                  </div>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-fg shadow-xs transition-transform group-hover:scale-105">
                    <Play className="size-5 fill-current" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
