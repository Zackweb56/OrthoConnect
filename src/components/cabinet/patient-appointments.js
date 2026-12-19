"use client";

import { useEffect, useState } from "react";
import {
  CalendarClock,
  Check,
  Clock,
  FileText,
  Link2,
  Phone,
  Plus,
  Stethoscope,
  Unlink,
  StickyNote,
  Tag,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ErrorBanner,
  LoadingState,
  Modal,
  apiRequest,
  formatDateTime,
  notifyToast,
} from "@/components/owner/shared";
import { SessionDetail } from "@/components/cabinet/appointments";
import { PatientInfoAlert } from "@/components/cabinet/patient-info-alert";

const types = {
  INITIAL_CONSULTATION: "Consultation initiale",
  ASSESSMENT_SESSION: "Évaluation",
  THERAPY_SESSION: "Séance de thérapie",
  FOLLOW_UP: "Suivi",
  OTHER: "Autre",
};
const statuses = {
  SCHEDULED: "À venir",
  CONFIRMED: "Confirmé",
  CHECKED_IN: "En cours",
  COMPLETED: "Terminé",
  NO_SHOW: "Absent",
  CANCELLED: "Annulé",
  RESCHEDULED: "Reporté",
};
const appointmentTypeDescriptions = {
  INITIAL_CONSULTATION:
    "Premier rendez-vous destiné à comprendre la demande et à définir les premières étapes de prise en charge.",
  ASSESSMENT_SESSION:
    "Rendez-vous consacré à l’évaluation des besoins, aux tests et aux observations cliniques.",
  THERAPY_SESSION:
    "Séance de prise en charge prévue dans le cadre du suivi thérapeutique.",
  FOLLOW_UP:
    "Rendez-vous de suivi pour faire le point sur l’évolution et ajuster l’accompagnement.",
  OTHER:
    "Rendez-vous dont le motif ne correspond pas aux catégories proposées.",
};
const appointmentStatusDescriptions = {
  SCHEDULED: "Rendez-vous planifié, en attente de confirmation.",
  CONFIRMED: "Rendez-vous confirmé avec le patient ou son tuteur.",
  CHECKED_IN: "Le patient est arrivé à la clinique pour ce rendez-vous.",
  COMPLETED: "Le rendez-vous a eu lieu et a été marqué comme terminé.",
  NO_SHOW: "Le patient ne s’est pas présenté au rendez-vous.",
  CANCELLED: "Le rendez-vous a été annulé.",
  RESCHEDULED: "Ce rendez-vous a été reporté ou remplacé par un autre créneau.",
};
const statusVariants = {
  SCHEDULED: "info",
  CONFIRMED: "success",
  CHECKED_IN: "info",
  COMPLETED: "success",
  NO_SHOW: "coral",
  CANCELLED: "coral",
  RESCHEDULED: "steel",
};
const kinds = {
  ASSESSMENT: "Évaluation",
  THERAPY: "Thérapie",
  CONSULTATION: "Consultation",
  OTHER: "Autre",
};
const sessionStatuses = {
  IN_PROGRESS: "En cours",
  COMPLETED: "Terminée",
  INTERRUPTED: "Interrompue",
};
const sessionStatusDescriptions = {
  IN_PROGRESS:
    "La séance est en cours. Sa durée continue d’être calculée depuis l’heure de démarrage.",
  COMPLETED:
    "La séance est terminée. La durée affichée correspond au temps enregistré.",
  INTERRUPTED: "La séance a été interrompue avant sa fin prévue.",
};

const sourceMeta = {
  PHONE: { label: "Téléphone", icon: Phone },
  REFERRAL: { label: "Référence", icon: FileText },
};

const tileTones = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-fg",
  danger: "bg-danger/15 text-danger",
  info: "bg-info/10 text-fg",
  coral: "bg-coral-soft text-fg",
  steel: "bg-steel-soft text-fg",
  teal: "bg-teal-soft text-fg",
  muted: "bg-surface-soft text-muted",
};

const appointmentTones = {
  SCHEDULED: "primary",
  CONFIRMED: "primary",
  CHECKED_IN: "info",
  COMPLETED: "success",
  NO_SHOW: "coral",
  CANCELLED: "coral",
  RESCHEDULED: "steel",
};

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTile(value) {
  const date = toDate(value);
  if (!date) return { day: "–", month: "" };
  return {
    day: String(date.getDate()),
    month: date
      .toLocaleDateString("fr-FR", { month: "short" })
      .replace(".", ""),
  };
}

function formatLongDate(value) {
  const date = toDate(value);
  if (!date) return "Date indisponible";
  const text = date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatClock(date) {
  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTimeRange(startValue, durationMinutes) {
  const start = toDate(startValue);
  if (!start) return "";
  if (!durationMinutes) return formatClock(start);
  const end = new Date(start.getTime() + Number(durationMinutes) * 60000);
  return `${formatClock(start)} – ${formatClock(end)}`;
}

function DateTile({
  value,
  tone = "primary",
  title = "Date de la séance ou du rendez-vous",
}) {
  const { day, month } = formatTile(value);
  return (
    <span
      aria-hidden="true"
      title={`${title} : ${formatLongDate(value)}`}
      className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none sm:size-14 ${tileTones[tone]}`}
    >
      <span className="text-lg font-bold tabular-nums sm:text-xl">{day}</span>
      <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide sm:text-[11px]">
        {month}
      </span>
    </span>
  );
}

function MetaItem({ icon: Icon, children, title, className = "" }) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0 text-muted" />
      {children}
    </span>
  );
}

export function PatientAppointmentTabs({
  activeTab,
  clinicSlug,
  patientId,
  patient,
  permissions,
  appointments,
  sessions,
  appointmentsLoading,
  sessionsLoading,
  appointmentsError,
  sessionsError,
  onRefreshAppointments,
  onRefreshSessions,
}) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const [create, setCreate] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);

  const orderedSessions = [...sessions].sort((a, b) => {
    const activeA = a.status === "IN_PROGRESS";
    const activeB = b.status === "IN_PROGRESS";
    if (activeA !== activeB) return activeA ? -1 : 1;
    return (
      new Date(b.endedAt ?? b.startedAt) - new Date(a.endedAt ?? a.startedAt)
    );
  });

  async function cancel(id) {
    try {
      await apiRequest(`${base}/appointments/${id}/cancel`, {
        method: "POST",
        body: "{}",
      });
      notifyToast("Le rendez-vous a été annulé.");
      onRefreshAppointments();
    } catch (error) {
      notifyToast(error.message, "error");
    }
  }

  async function noShow(id) {
    try {
      await apiRequest(`${base}/appointments/${id}/no-show`, {
        method: "POST",
        body: "{}",
      });
      notifyToast("Le rendez-vous a été marqué comme absent.");
      onRefreshAppointments();
    } catch (error) {
      notifyToast(error.message, "error");
    }
  }

  async function confirm(id) {
    try {
      await apiRequest(`${base}/appointments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CONFIRMED" }),
      });
      notifyToast("Le rendez-vous a été confirmé.");
      onRefreshAppointments();
    } catch (error) {
      notifyToast(error.message, "error");
    }
  }

  async function checkIn(id) {
    try {
      await apiRequest(`${base}/appointments/${id}/check-in`, {
        method: "POST",
      });
      notifyToast("Le patient est arrivé.");
      onRefreshAppointments();
    } catch (error) {
      notifyToast(error.message, "error");
    }
  }

  const isAppointments = activeTab === "appointments";
  const currentLoadError = isAppointments ? appointmentsError : sessionsError;
  const isLoading = isAppointments ? appointmentsLoading : sessionsLoading;
  const count = isAppointments ? appointments.length : sessions.length;
  const isEmpty = count === 0;

  return (
    <>
      <div className="space-y-5">
        <PatientInfoAlert>
          {isAppointments
            ? "Consultez les rendez-vous passés et à venir. Les rendez-vous à venir peuvent être confirmés ou mis à jour selon vos autorisations."
            : "Consultez l’historique des prises en charge, y compris les séances sans réservation, ainsi que leur durée et leurs notes."}
        </PatientInfoAlert>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                {isAppointments ? (
                  <CalendarClock
                    aria-hidden="true"
                    className="size-5 shrink-0 text-primary"
                  />
                ) : (
                  <Stethoscope
                    aria-hidden="true"
                    className="size-5 shrink-0 text-primary"
                  />
                )}
                {isAppointments ? "Rendez-vous" : "Séances"} ({count})
              </CardTitle>
              <p
                className="mt-1 text-xs text-muted"
                title={
                  isAppointments
                    ? "Nombre total de rendez-vous enregistrés pour ce patient, passés et à venir."
                    : "Nombre total de séances de prise en charge enregistrées pour ce patient."
                }
              >
                {isAppointments
                  ? "Réservations passées et à venir pour ce patient."
                  : "Historique des prises en charge, y compris les séances sans réservation."}
              </p>
            </div>
            {isAppointments && permissions.canCreateAppointments && (
              <Button
                type="button"
                className="min-h-11 w-full sm:w-auto"
                onClick={() => setCreate(true)}
                title="Créer un nouveau créneau de rendez-vous pour ce patient."
              >
                <Plus aria-hidden="true" />
                Nouveau rendez-vous
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3" aria-busy={isLoading}>
            {currentLoadError && <ErrorBanner message={currentLoadError} />}
            {isLoading ? (
              <LoadingState
                label={
                  isAppointments
                    ? "Chargement des rendez-vous…"
                    : "Chargement des séances…"
                }
              />
            ) : currentLoadError ? null : isEmpty ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
                {isAppointments ? (
                  <CalendarClock
                    aria-hidden="true"
                    className="mb-3 size-10 text-muted"
                  />
                ) : (
                  <Stethoscope
                    aria-hidden="true"
                    className="mb-3 size-10 text-muted"
                  />
                )}
                <h3 className="font-semibold text-fg">
                  {isAppointments
                    ? "Aucun rendez-vous enregistré"
                    : "Aucune séance enregistrée"}
                </h3>
                <p className="mt-1 max-w-md text-sm text-muted">
                  {isAppointments
                    ? "Les rendez-vous de ce patient apparaîtront ici une fois planifiés."
                    : "Les séances de suivi apparaîtront ici dès qu’une prise en charge sera démarrée."}
                </p>
                {isAppointments && permissions.canCreateAppointments && (
                  <Button
                    type="button"
                    className="mt-4"
                    onClick={() => setCreate(true)}
                  >
                    <Plus aria-hidden="true" />
                    Planifier un rendez-vous
                  </Button>
                )}
              </div>
            ) : isAppointments ? (
              <div className="space-y-2.5">
                {appointments.map((appointment) => {
                  const source = sourceMeta[appointment.source] ?? {
                    label: appointment.source,
                    icon: CalendarClock,
                  };
                  const timeRange = formatTimeRange(
                    appointment.startAt,
                    appointment.durationMinutes,
                  );
                  return (
                    <article
                      key={appointment.id}
                      className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 transition-all hover:border-line-strong hover:shadow-sm sm:p-4 lg:flex-row lg:items-center lg:gap-4"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                        <DateTile
                          value={appointment.startAt}
                          tone={appointmentTones[appointment.status] ?? "muted"}
                          title="Date du rendez-vous"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                            <h3
                              className="min-w-0 truncate font-semibold text-fg"
                              title={
                                appointmentTypeDescriptions[appointment.type] ||
                                "Type de rendez-vous enregistré pour ce créneau."
                              }
                            >
                              {types[appointment.type] ?? "Autre"}
                            </h3>
                            <Badge
                              title={
                                appointmentStatusDescriptions[
                                  appointment.status
                                ] || "État actuel de ce rendez-vous."
                              }
                              variant={
                                statusVariants[appointment.status] ??
                                "secondary"
                              }
                            >
                              {statuses[appointment.status] ??
                                appointment.status}
                            </Badge>
                          </div>
                          <p
                            className="truncate text-sm text-muted"
                            title="Date complète à laquelle le rendez-vous est prévu ou a eu lieu."
                          >
                            {formatLongDate(appointment.startAt)}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
                            {timeRange && (
                              <MetaItem
                                icon={Clock}
                                title="Heure de début et de fin prévues du rendez-vous."
                              >
                                {timeRange}
                              </MetaItem>
                            )}
                            <MetaItem
                              icon={CalendarClock}
                              title="Durée prévue du rendez-vous."
                            >
                              {appointment.durationMinutes} min
                            </MetaItem>
                            <MetaItem
                              icon={source.icon}
                              title="Canal utilisé pour prendre le rendez-vous."
                            >
                              {source.label}
                            </MetaItem>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 lg:shrink-0 lg:justify-end lg:border-0 lg:pt-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-10 lg:min-h-9"
                          onClick={() => setSelectedAppointment(appointment)}
                          title="Afficher le motif, le statut et les informations complètes du rendez-vous."
                        >
                          Détails
                        </Button>
                        {appointment.status === "SCHEDULED" &&
                          permissions.canUpdateAppointments && (
                            <Button
                              type="button"
                              size="sm"
                              variant="success"
                              className="min-h-10 lg:min-h-9"
                              onClick={() => confirm(appointment.id)}
                              title="Confirmer que le patient ou son tuteur a validé ce rendez-vous."
                            >
                              <Check aria-hidden="true" />
                              Confirmer
                            </Button>
                          )}
                        {appointment.status === "CONFIRMED" &&
                          permissions.canCheckInAppointments && (
                            <Button
                              type="button"
                              size="sm"
                              className="min-h-10 lg:min-h-9"
                              onClick={() => checkIn(appointment.id)}
                              title="Indiquer que le patient est arrivé à la clinique."
                            >
                              <Check aria-hidden="true" />
                              Patient arrivé
                            </Button>
                          )}
                        {appointment.status === "CONFIRMED" &&
                          permissions.canMarkNoShowAppointments && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="min-h-10 lg:min-h-9"
                              onClick={() => noShow(appointment.id)}
                              title="Indiquer que le patient ne s’est pas présenté."
                            >
                              Absent
                            </Button>
                          )}
                        {["SCHEDULED", "CONFIRMED"].includes(
                          appointment.status,
                        ) &&
                          permissions.canCancelAppointments && (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              className="min-h-10 lg:min-h-9"
                              onClick={() => cancel(appointment.id)}
                              title="Annuler ce rendez-vous."
                            >
                              Annuler
                            </Button>
                          )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {orderedSessions.map((session) => {
                  const inProgress = session.status === "IN_PROGRESS";
                  const notesCount = session._count?.sessionNotes ?? 0;
                  const startDate = toDate(session.startedAt);
                  return (
                    <article
                      key={session.id}
                      className={`flex flex-col gap-3 rounded-xl border p-3.5 transition-all hover:shadow-sm sm:p-4 lg:flex-row lg:items-center lg:gap-4 ${
                        inProgress
                          ? "border-teal/35 bg-teal-soft"
                          : "border-line bg-surface hover:border-line-strong"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                        <DateTile
                          value={session.startedAt}
                          title="Date de démarrage de la séance"
                          tone={
                            inProgress
                              ? "warning"
                              : session.status === "COMPLETED"
                                ? "success"
                                : "muted"
                          }
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                            <h3
                              className="min-w-0 truncate font-semibold text-fg"
                              title={
                                session.kind
                                  ? `Type de prise en charge : ${kinds[session.kind] ?? session.kind}.`
                                  : "Type de prise en charge de la séance."
                              }
                            >
                              {kinds[session.kind] ?? "Autre"}
                            </h3>
                            <Badge
                              title={
                                sessionStatusDescriptions[session.status] ||
                                "État actuel de cette séance."
                              }
                              variant={
                                inProgress
                                  ? "teal"
                                  : session.status === "COMPLETED"
                                    ? "success"
                                    : "secondary"
                              }
                            >
                              {sessionStatuses[session.status] ??
                                session.status}
                            </Badge>
                          </div>
                          <p
                            className="truncate text-sm text-muted"
                            title="Date et heure auxquelles la séance a commencé."
                          >
                            {formatLongDate(session.startedAt)}
                            {startDate ? ` · ${formatClock(startDate)}` : ""}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
                            <MetaItem
                              icon={Clock}
                              title={
                                inProgress
                                  ? "Temps écoulé depuis le début de la séance."
                                  : "Durée de la séance enregistrée par le praticien."
                              }
                            >
                              {inProgress ? (
                                <LiveSessionDuration
                                  startedAt={session.startedAt}
                                />
                              ) : session.durationMinutes != null ? (
                                `${session.durationMinutes} min`
                              ) : (
                                "Durée indisponible"
                              )}
                            </MetaItem>
                            <MetaItem
                              icon={FileText}
                              title="Nombre de notes de séance enregistrées. Ouvrez le détail pour les consulter."
                            >
                              {notesCount} note{notesCount === 1 ? "" : "s"}
                            </MetaItem>
                            <MetaItem
                              icon={session.appointment ? Link2 : Unlink}
                              title={
                                session.appointment
                                  ? "Cette séance est rattachée à un rendez-vous planifié."
                                  : "Cette séance a été créée sans rendez-vous planifié."
                              }
                            >
                              {session.appointment
                                ? "Liée à un rendez-vous"
                                : "Sans rendez-vous"}
                            </MetaItem>
                          </div>
                        </div>
                      </div>
                      {permissions.canViewSessions && (
                        <div className="flex border-t border-line pt-3 lg:shrink-0 lg:justify-end lg:border-0 lg:pt-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="min-h-10 w-full sm:w-auto lg:min-h-9"
                            onClick={() => setSelectedSession(session)}
                            title="Ouvrir les notes et les informations complètes de la séance."
                          >
                            Détail de la séance
                          </Button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {create && (
        <CreateAppointmentModal
          base={base}
          patient={patient}
          onClose={() => setCreate(false)}
          onCreated={() => {
            setCreate(false);
            onRefreshAppointments();
          }}
        />
      )}
      {selectedAppointment &&
        (() => {
          const a = selectedAppointment;
          const source = sourceMeta[a.source] ?? {
            label: a.source,
            icon: CalendarClock,
          };
          const timeRange = formatTimeRange(a.startAt, a.durationMinutes);
          const closeModal = () => setSelectedAppointment(null);
          const run = async (action) => {
            await action(a.id);
            closeModal();
          };

          const canConfirm =
            a.status === "SCHEDULED" && permissions.canUpdateAppointments;
          const canCheckIn =
            a.status === "CONFIRMED" && permissions.canCheckInAppointments;
          const canNoShow =
            a.status === "CONFIRMED" && permissions.canMarkNoShowAppointments;
          const canCancel =
            ["SCHEDULED", "CONFIRMED"].includes(a.status) &&
            permissions.canCancelAppointments;

          return (
            <Modal title="Détail du rendez-vous" onClose={closeModal}>
              <div className="space-y-4">
                {/* Summary */}
                <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-soft p-3.5 sm:items-center sm:gap-4 sm:p-4">
                  <DateTile
                    value={a.startAt}
                    tone={appointmentTones[a.status] ?? "muted"}
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Badge variant={statusVariants[a.status] ?? "secondary"}>
                      {statuses[a.status] ?? a.status}
                    </Badge>
                    <p className="break-words font-semibold leading-snug text-fg">
                      {formatLongDate(a.startAt)}
                    </p>
                    {timeRange && (
                      <p className="inline-flex items-center gap-1.5 text-sm text-muted">
                        <Clock
                          aria-hidden="true"
                          className="size-3.5 shrink-0"
                        />
                        {timeRange}
                      </p>
                    )}
                  </div>
                </div>

                {/* Details */}
                <div className="grid gap-2.5 min-[420px]:grid-cols-2">
                  <AppointmentInfo icon={Tag} label="Motif">
                    {types[a.type] ?? "Autre"}
                  </AppointmentInfo>
                  <AppointmentInfo icon={Timer} label="Durée prévue">
                    {a.durationMinutes} minutes
                  </AppointmentInfo>
                  <AppointmentInfo icon={source.icon} label="Réservation">
                    {source.label}
                  </AppointmentInfo>
                  <AppointmentInfo icon={CalendarClock} label="Statut">
                    {statuses[a.status] ?? a.status}
                  </AppointmentInfo>
                </div>

                {/* Notes */}
                <div className="rounded-xl border border-line p-3.5 sm:p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                    <StickyNote
                      aria-hidden="true"
                      className="size-4 text-primary"
                    />
                    Notes
                  </p>
                  {a.notes ? (
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-fg">
                      {a.notes}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm italic text-muted">
                      Aucune note pour ce rendez-vous.
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                    onClick={closeModal}
                  >
                    Fermer
                  </Button>
                  {canCancel && (
                    <Button
                      type="button"
                      variant="destructive"
                      className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                      onClick={() => run(cancel)}
                    >
                      Annuler le rendez-vous
                    </Button>
                  )}
                  {canNoShow && (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                      onClick={() => run(noShow)}
                    >
                      Absent
                    </Button>
                  )}
                  {canCheckIn && (
                    <Button
                      type="button"
                      className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                      onClick={() => run(checkIn)}
                    >
                      <Check aria-hidden="true" />
                      Patient arrivé
                    </Button>
                  )}
                  {canConfirm && (
                    <Button
                      type="button"
                      variant="success"
                      className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                      onClick={() => run(confirm)}
                    >
                      <Check aria-hidden="true" />
                      Confirmer
                    </Button>
                  )}
                </div>
              </div>
            </Modal>
          );
        })()}
      {selectedSession && (
        <SessionDetail
          key={selectedSession.id}
          base={base}
          sessionId={selectedSession.id}
          initialSession={selectedSession}
          permissions={permissions}
          onClose={() => {
            setSelectedSession(null);
            onRefreshSessions();
          }}
        />
      )}
    </>
  );
}

function AppointmentInfo({ icon: Icon, label, children }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-surface-soft p-3.5">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
        {Icon && (
          <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
        )}
        {label}
      </p>
      <div className="mt-1.5 whitespace-pre-wrap break-words text-sm font-medium text-fg">
        {children}
      </div>
    </div>
  );
}

function LiveSessionDuration({ startedAt }) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (now === null) return "Durée en cours";
  const seconds = Math.max(
    0,
    Math.floor((now - new Date(startedAt).getTime()) / 1000),
  );
  return `En cours · ${Math.floor(seconds / 60)} min`;
}

function CreateAppointmentModal({ base, patient, onClose, onCreated }) {
  const [startAt, setStartAt] = useState("");
  const [duration, setDuration] = useState("30");
  const [type, setType] = useState("OTHER");
  const [source, setSource] = useState("PHONE");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await apiRequest(`${base}/appointments`, {
        method: "POST",
        body: JSON.stringify({
          patientId: patient.id,
          startAt: new Date(startAt).toISOString(),
          durationMinutes: Number(duration),
          type,
          source,
          notes: notes || null,
        }),
      });
      notifyToast("Le rendez-vous a été créé.");
      onCreated();
    } catch (e) {
      notifyToast(e.message, "error");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal title="Nouveau rendez-vous" onClose={onClose}>
      <form className="space-y-3" onSubmit={submit}>
        <p className="text-sm font-medium">
          {patient.firstName} {patient.lastName} — {patient.patientCode}
        </p>
        <label className="block space-y-1 text-sm">
          Date et heure
          <Input
            type="datetime-local"
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
            required
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            Durée (minutes)
            <Input
              type="number"
              inputMode="numeric"
              min="5"
              max="240"
              step="1"
              required
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            />
            <span className="block text-xs text-muted">
              Entre 5 et 240 minutes.
            </span>
          </label>
          <label className="text-sm">
            Type
            <select
              className="h-10 w-full rounded-lg border border-line bg-surface px-3"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              {Object.entries(types).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          Source
          <select
            className="h-10 w-full rounded-lg border border-line bg-surface px-3"
            value={source}
            onChange={(event) => setSource(event.target.value)}
          >
            <option value="PHONE">Téléphone</option>
            <option value="REFERRAL">Référence</option>
          </select>
        </label>
        <label className="block text-sm">
          Notes
          <textarea
            className="min-h-20 w-full rounded-lg border border-line bg-surface p-3"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <Check aria-hidden="true" />
            {saving ? "Enregistrement…" : "Créer le rendez-vous"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
