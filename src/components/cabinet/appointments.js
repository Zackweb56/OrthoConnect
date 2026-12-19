"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Pusher from "pusher-js";
import {
  TriangleAlert,
  Ban,
  Hourglass,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock3,
  Info,
  Loader2,
  MessageCircle,
  Pencil,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  UserRound,
  UserX,
  Stethoscope,
  XCircle,
  Coins,
  CreditCard,
  Package,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { Card, CardContent } from "@/components/ui/card";
import { RequiredLabel } from "@/components/shared/form-fields";
import {
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  Modal,
  apiRequest,
  formatDate,
  formatDateTime,
  notifyToast,
} from "@/components/owner/shared";
import { PatientLink, GuardianLink } from "@/components/shared/patient-links";
import {
  GuardianCreateFields,
  PatientFormModal,
  PatientIdentityFields,
} from "@/components/cabinet/patient-create-fields";
import Image from "next/image";

const appointmentTypes = {
  INITIAL_CONSULTATION: "Consultation initiale",
  ASSESSMENT_SESSION: "Évaluation",
  THERAPY_SESSION: "Séance de thérapie",
  FOLLOW_UP: "Suivi",
  OTHER: "Autre",
};
const appointmentStatuses = {
  SCHEDULED: { label: "À venir", variant: "info" },
  CONFIRMED: { label: "Confirmé", variant: "primary" },
  CHECKED_IN: { label: "Salle d'attente", variant: "warning" },
  COMPLETED: { label: "Terminé", variant: "success" },
  NO_SHOW: { label: "Absent", variant: "danger" },
  CANCELLED: { label: "Annulé", variant: "danger" },
  RESCHEDULED: { label: "Reporté", variant: "secondary" },
};
const appointmentStatusHints = {
  SCHEDULED:
    "Le rendez-vous est planifié et attend la confirmation du patient.",
  CONFIRMED: "Le rendez-vous a été confirmé.",
  CHECKED_IN: "Le patient est arrivé et se trouve dans la salle d’attente.",
  COMPLETED: "Le rendez-vous et la prise en charge sont terminés.",
  NO_SHOW: "Le patient ne s’est pas présenté.",
  CANCELLED: "Le rendez-vous a été annulé.",
  RESCHEDULED: "Le rendez-vous a été reporté.",
};
const sessionKinds = {
  ASSESSMENT: "Évaluation",
  THERAPY: "Thérapie",
  CONSULTATION: "Consultation",
  OTHER: "Autre",
};
const sessionStatuses = {
  IN_PROGRESS: { label: "En cours", variant: "warning" },
  COMPLETED: { label: "Terminée", variant: "success" },
  INTERRUPTED: { label: "Interrompue", variant: "danger" },
};
const sources = {
  PHONE: "Téléphone",
  WALK_IN: "Sans rendez-vous",
  PORTAL: "Portail",
  REFERRAL: "Référence",
  OTHER: "Autre",
};

function emptyQuickPatientForm() {
  return {
    firstName: "",
    lastName: "",
    gender: "",
    birthDate: "",
    birthDateApprox: false,
    notes: "",
    guardian: {
      firstName: "",
      lastName: "",
      phonePrimary: "",
      phoneSecondary: "",
      relationship: "",
      email: "",
      address: "",
      notes: "",
    },
  };
}

function toLocalDateInput(date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

function formatTime(value) {
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

function LiveElapsed({ startedAt, label = "Durée" }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const elapsedSeconds = Math.max(
    0,
    Math.floor((now - new Date(startedAt).getTime()) / 1000),
  );
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  return (
    <Tooltip
      content={
        label === "Attente"
          ? "Temps écoulé depuis l’arrivée du patient."
          : "Temps écoulé depuis le début de la séance."
      }
      side="top"
    >
      <span tabIndex={0} className="font-mono text-sm font-semibold text-info">
        {label} : {String(minutes).padStart(2, "0")}:
        {String(seconds).padStart(2, "0")}
      </span>
    </Tooltip>
  );
}

function WaitingElapsed({ startedAt }) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const elapsedSeconds =
    now == null
      ? 0
      : Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const urgency =
    minutes >= 30
      ? "bg-danger/10 text-danger"
      : minutes >= 15
        ? "bg-warning/10 text-warning"
        : "bg-info/10 text-info";
  const elapsed =
    minutes >= 60
      ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}`
      : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  return (
    <Tooltip
      content="Temps écoulé depuis l’arrivée : moins de 15 min, attente normale ; dès 15 min, à surveiller ; dès 30 min, priorité élevée."
      side="top"
    >
      <span
        tabIndex={0}
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${urgency}`}
      >
        <Hourglass aria-hidden="true" className="size-4" />
        <span className="font-mono text-sm font-semibold">
          {now == null ? "--:--" : elapsed}
        </span>
      </span>
    </Tooltip>
  );
}

function frenchDay(dateValue) {
  const [year, month, dayOfMonth] = String(dateValue)
    .slice(0, 10)
    .split("-")
    .map(Number);
  const date = new Date(year, month - 1, dayOfMonth);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((day - today) / 86_400_000);
  const prefix =
    diff === 0
      ? "Aujourd’hui"
      : diff === 1
        ? "Demain"
        : diff === -1
          ? "Hier"
          : "";
  const label = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
  return `${prefix ? `${prefix} — ` : ""}${label}`;
}

export function AppointmentsAgenda({
  clinicSlug,
  clinicId,
  isClinicAdmin,
  initialIsReadyForNext,
  permissions,
}) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const [rangeMode, setRangeMode] = useState("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [search, setSearch] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [waitingEntries, setWaitingEntries] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadedQueryKey, setLoadedQueryKey] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientMatches, setPatientMatches] = useState([]);
  const [isSearchingPatient, setIsSearchingPatient] = useState(false);
  const [patientLookupError, setPatientLookupError] = useState("");
  const [showCreatePatient, setShowCreatePatient] = useState(false);
  const [appointmentForm, setAppointmentForm] = useState({
    startAt: toLocalDateInput(new Date()),
    durationMinutes: 30,
    type: "OTHER",
    source: "PHONE",
    notes: "",
  });
  const [newPatientForm, setNewPatientForm] = useState(emptyQuickPatientForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [isCreatingPatient, setIsCreatingPatient] = useState(false);
  const [createPatientError, setCreatePatientError] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [isWaitingListLoading, setIsWaitingListLoading] = useState(false);
  const [isReadyForNext, setIsReadyForNext] = useState(initialIsReadyForNext);
  const [isReadySubmitting, setIsReadySubmitting] = useState(false);
  const waitingListRef = useRef(null);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return undefined;

    const pusher = new Pusher(key, {
      cluster,
      forceTLS: true,
      enabledTransports: ["xhr_streaming", "xhr_polling"],
    });
    const channelName = `clinic-${clinicId}`;
    const channel = pusher.subscribe(channelName);
    channel.bind("session_completed", () => {
      setIsReadyForNext(false);
      setRefresh((value) => value + 1);
    });
    channel.bind("session_started", () => {
      setIsReadyForNext(false);
      setRefresh((value) => value + 1);
    });
    channel.bind("specialist_ready", () => {
      setIsReadyForNext(true);
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.disconnect();
    };
  }, [
    clinicId,
    isClinicAdmin,
    permissions.canUpdateAppointments,
    permissions.canViewWaitingList,
  ]);

  const range = useMemo(() => {
    const now = new Date();
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    let to = new Date(from);
    if (rangeMode === "today") {
      to.setDate(to.getDate() + 1);
      to.setMilliseconds(to.getMilliseconds() - 1);
    }
    if (rangeMode === "week") {
      const daysSinceMonday = (from.getDay() + 6) % 7;
      from.setDate(from.getDate() - daysSinceMonday);
      to = new Date(from);
      to.setDate(to.getDate() + 7);
      to.setMilliseconds(to.getMilliseconds() - 1);
    }
    if (rangeMode === "custom") {
      if (!customFrom || !customTo || customTo < customFrom) return null;
      from.setTime(new Date(`${customFrom}T00:00:00`).getTime());
      to = new Date(`${customTo}T23:59:59.999`);
    }
    return { from, to };
  }, [rangeMode, customFrom, customTo]);
  const queryKey = useMemo(
    () =>
      range
        ? JSON.stringify({
            from: range.from.getTime(),
            to: range.to.getTime(),
            status,
            type,
            search,
            page,
            refresh,
          })
        : "",
    [range, status, type, search, page, refresh],
  );
  const isRequestLoading = Boolean(
    range && (isLoading || loadedQueryKey !== queryKey),
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setRefresh((value) => value + 1);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!range) return undefined;
    let active = true;
    const appointmentQuery = new URLSearchParams({
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      status,
      type,
      search,
      page: String(page),
      pageSize: "100",
    });
    const sessionQuery = new URLSearchParams({
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      page: "1",
      pageSize: "100",
    });
    const activeSessionQuery = new URLSearchParams({
      status: "IN_PROGRESS",
      pageSize: "100",
    });
    Promise.all([
      apiRequest(`${base}/appointments?${appointmentQuery}`),
      apiRequest(`${base}/sessions?${sessionQuery}`),
      apiRequest(`${base}/sessions?${activeSessionQuery}`),
      permissions.canViewWaitingList
        ? apiRequest(`${base}/waiting-list?status=WAITING`)
        : Promise.resolve({ entries: [] }),
    ])
      .then(
        ([appointmentData, sessionData, activeSessionData, waitingData]) => {
          if (!active) return;
          setAppointments(appointmentData.appointments);
          setSessions(sessionData.sessions);
          setActiveSessions(activeSessionData.sessions);
          if (activeSessionData.sessions.length > 0) setIsReadyForNext(false);
          setWaitingEntries(waitingData.entries);
          setTotal(appointmentData.total);
          setError("");
        },
      )
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
          setLoadedQueryKey(queryKey);
        }
      });
    return () => {
      active = false;
    };
  }, [
    base,
    range,
    queryKey,
    status,
    type,
    search,
    page,
    refresh,
    permissions.canViewWaitingList,
  ]);

  useEffect(() => {
    if (
      !dialog ||
      !["create", "waiting"].includes(dialog.mode) ||
      patientSearch.trim().length < 2
    ) {
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams({
        search: patientSearch.trim(),
        pageSize: "10",
      });
      apiRequest(`${base}/patients?${query}`)
        .then(({ patients }) => {
          if (active) {
            setPatientMatches(patients);
            setPatientLookupError("");
          }
        })
        .catch((error) => {
          if (active) {
            setPatientMatches([]);
            setPatientLookupError(error.message);
          }
        })
        .finally(() => {
          if (active) setIsSearchingPatient(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [base, dialog, patientSearch]);

  function reload() {
    setRefresh((value) => value + 1);
  }

  async function reloadWaitingList() {
    setIsWaitingListLoading(true);
    try {
      const { entries } = await apiRequest(
        `${base}/waiting-list?status=WAITING`,
      );
      setWaitingEntries(entries);
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setIsWaitingListLoading(false);
    }
  }

  function openCreate() {
    setIsSearchingPatient(false);
    setSelectedPatient(null);
    setPatientSearch("");
    setPatientMatches([]);
    setShowCreatePatient(false);
    setAppointmentForm({
      startAt: toLocalDateInput(new Date()),
      durationMinutes: 30,
      type: "OTHER",
      source: "PHONE",
      notes: "",
    });
    setNewPatientForm(emptyQuickPatientForm());
    setCreatePatientError("");
    setFieldErrors({});
    setDialog({ mode: "create" });
  }

  async function createNewPatient() {
    const payload = {
      guardian: {
        ...newPatientForm.guardian,
        phoneSecondary: newPatientForm.guardian.phoneSecondary || null,
        email: newPatientForm.guardian.email || "",
        address: newPatientForm.guardian.address || null,
        notes: newPatientForm.guardian.notes || null,
      },
      firstName: newPatientForm.firstName,
      lastName: newPatientForm.lastName,
      gender: newPatientForm.gender || null,
      birthDate: newPatientForm.birthDate || null,
      birthDateApprox: newPatientForm.birthDateApprox,
      notes: newPatientForm.notes || null,
    };
    const { patient } = await apiRequest(`${base}/patients`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setSelectedPatient(patient);
    setShowCreatePatient(false);
    setNewPatientForm(emptyQuickPatientForm());
  }

  async function submitQuickPatient(event) {
    event.preventDefault();
    setIsCreatingPatient(true);
    setCreatePatientError("");
    try {
      await createNewPatient();
      setPatientSearch("");
    } catch (requestError) {
      setCreatePatientError(requestError.message);
    } finally {
      setIsCreatingPatient(false);
    }
  }

  async function submitAppointment(event) {
    event.preventDefault();
    if (!selectedPatient) {
      setFieldErrors({ patientId: ["Sélectionnez un patient."] });
      return;
    }
    setIsSaving(true);
    setFieldErrors({});
    try {
      await apiRequest(`${base}/appointments`, {
        method: "POST",
        body: JSON.stringify({
          patientId: selectedPatient.id,
          startAt: new Date(appointmentForm.startAt).toISOString(),
          durationMinutes: Number(appointmentForm.durationMinutes),
          type: appointmentForm.type,
          source: appointmentForm.source,
          notes: appointmentForm.notes || null,
        }),
      });
      notifyToast("Le rendez-vous a été créé.");
      setDialog(null);
      reload();
    } catch (requestError) {
      setFieldErrors(requestError.fieldErrors ?? {});
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  function openWaitingModal(preservePatient = false) {
    setIsSearchingPatient(false);
    if (!preservePatient) {
      setSelectedPatient(null);
      setPatientSearch("");
      setPatientMatches([]);
      setShowCreatePatient(false);
      setNewPatientForm(emptyQuickPatientForm());
      setCreatePatientError("");
    }
    setFieldErrors({});
    setDialog({ mode: "waiting", notes: "" });
  }

  async function saveWaitingEntry(event) {
    event?.preventDefault();
    if (!selectedPatient) {
      setFieldErrors({ patientId: ["Sélectionnez un patient."] });
      return;
    }
    setIsSaving(true);
    setFieldErrors({});
    try {
      await apiRequest(`${base}/waiting-list`, {
        method: "POST",
        body: JSON.stringify({
          patientId: selectedPatient.id,
          notes: dialog.notes || null,
        }),
      });
      notifyToast("Le patient a été ajouté à la salle d'attente.");
      setDialog(null);
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
      setFieldErrors(requestError.fieldErrors ?? {});
    } finally {
      setIsSaving(false);
    }
  }

  async function callWaitingEntry(entry) {
    setPendingAction({ kind: "call", id: entry.id });
    try {
      await apiRequest(`${base}/waiting-list/${entry.id}/call`, {
        method: "POST",
        body: JSON.stringify({ kind: "CONSULTATION", billable: true }),
      });
      notifyToast("Le patient a été appelé.");
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setPendingAction(null);
    }
  }

  function requestCallWaitingEntry(entry) {
    const firstWaitingEntry = [...waitingEntries].sort(
      (a, b) => new Date(a.arrivedAt) - new Date(b.arrivedAt),
    )[0];
    if (firstWaitingEntry && firstWaitingEntry.id !== entry.id) {
      setDialog({ mode: "call-out-of-order", entry, firstWaitingEntry });
      return;
    }
    callWaitingEntry(entry);
  }

  async function cancelWaitingEntry(entry) {
    setPendingAction({ kind: "cancel-waiting", id: entry.id });
    try {
      await apiRequest(`${base}/waiting-list/${entry.id}/cancel`, {
        method: "POST",
      });
      notifyToast("Le patient a été retiré de la salle d'attente.");
      setDialog(null);
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setPendingAction(null);
    }
  }

  async function actionAppointment(action, appointment, reason) {
    setIsSaving(true);
    setPendingAction({ kind: action, id: appointment.id });
    try {
      if (action === "checkin")
        await apiRequest(`${base}/appointments/${appointment.id}/check-in`, {
          method: "POST",
        });
      if (action === "confirm")
        await apiRequest(`${base}/appointments/${appointment.id}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "CONFIRMED" }),
        });
      if (action === "noshow")
        await apiRequest(`${base}/appointments/${appointment.id}/no-show`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        });
      if (action === "cancel")
        await apiRequest(`${base}/appointments/${appointment.id}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason }),
        });
      notifyToast(
        action === "checkin"
          ? "Le patient est arrivé."
          : action === "confirm"
            ? "Le rendez-vous a été confirmé."
            : action === "noshow"
              ? "Le rendez-vous a été marqué comme absent."
              : "Le rendez-vous a été annulé.",
      );
      setDialog(null);
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
      setPendingAction(null);
    }
  }

  async function completeSession(sessionId) {
    setPendingAction({ kind: "complete-session", id: sessionId });
    try {
      await apiRequest(`${base}/sessions/${sessionId}/complete`, {
        method: "POST",
      });
      notifyToast("La séance a été terminée.");
      setDialog(null);
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setPendingAction(null);
    }
  }

  async function markReadyForNext() {
    setIsReadySubmitting(true);
    try {
      await apiRequest(`${base}/status/ready`, { method: "POST" });
      setIsReadyForNext(true);
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setIsReadySubmitting(false);
    }
  }

  const grouped = useMemo(() => {
    const entries = [
      ...appointments.map((appointment) => ({
        kind: "appointment",
        sortAt: appointment.startAt,
        value: appointment,
      })),
      ...(page === 1
        ? sessions
            .filter((session) => !session.appointmentId)
            .map((session) => ({
              kind: "session",
              sortAt: session.startedAt,
              value: session,
            }))
        : []),
    ].sort((a, b) => new Date(a.sortAt) - new Date(b.sortAt));
    return entries.reduce((groups, entry) => {
      const date = new Date(entry.sortAt);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      (groups[key] ??= []).push(entry);
      return groups;
    }, {});
  }, [appointments, sessions, page]);
  const sortedWaitingEntries = useMemo(
    () =>
      [...waitingEntries].sort(
        (a, b) => new Date(a.arrivedAt) - new Date(b.arrivedAt),
      ),
    [waitingEntries],
  );

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold sm:text-2xl">Rendez-vous</h2>
          <p className="mt-1 text-sm text-muted">
            Gérez les rendez-vous et les séances de votre cabinet.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <Button type="button" variant="outline" onClick={reload}>
            <RefreshCw
              className={isRequestLoading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            Actualiser
          </Button>
          {permissions.canCreateAppointments && (
            <Button type="button" onClick={openCreate}>
              <CalendarPlus aria-hidden="true" />
              Nouveau rendez-vous
            </Button>
          )}
        </div>
      </header>
      <ErrorBanner message={error} />
      {!isReadyForNext &&
        activeSessions.length === 0 &&
        isClinicAdmin &&
        permissions.canCompleteSessions && (
          <Card className="border-info/30 bg-info/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="font-semibold">Prêt pour le prochain patient ?</p>
              <Button
                type="button"
                variant="info"
                disabled={isReadySubmitting}
                onClick={markReadyForNext}
              >
                {isReadySubmitting ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Check aria-hidden="true" />
                )}
                {isReadySubmitting ? "Envoi…" : "Je suis prêt"}
              </Button>
            </CardContent>
          </Card>
        )}
      {activeSessions.length === 1 && (
        <Card className="overflow-hidden border-warning/40 shadow-sm">
          <CardContent className="space-y-4">
            {/* Header */}
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="relative flex size-3" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-warning/50 motion-reduce:animate-none" />
                <span className="relative inline-flex size-3 rounded-full bg-warning" />
              </span>
              <h3 className="text-base font-semibold sm:text-lg">
                Séance en cours
              </h3>
              <Badge
                variant="warning"
                title="La séance a commencé et n’est pas encore terminée."
              >
                En cours
              </Badge>
            </div>

            {/* Panel */}
            <div className="flex flex-col gap-4 rounded-xl bg-info/10 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:gap-6">
              <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
                <SessionIllustration />

                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="break-words text-base font-semibold sm:text-lg">
                      <PatientLink
                        patientId={activeSessions[0].patientId}
                        firstName={activeSessions[0].patient.firstName}
                        lastName={activeSessions[0].patient.lastName}
                        patientCode={activeSessions[0].patient.patientCode}
                      />
                    </p>
                    <p className="mt-0.5 truncate text-sm text-muted">
                      <span className="font-medium text-fg/70">Tuteur · </span>
                      <GuardianLink
                        patientId={activeSessions[0].patientId}
                        firstName={activeSessions[0].patient.guardian.firstName}
                        lastName={activeSessions[0].patient.guardian.lastName}
                      />
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 shadow-sm">
                      <Clock3 aria-hidden="true" className="size-4 text-info" />
                      <LiveElapsed startedAt={activeSessions[0].startedAt} />
                    </span>
                    <Badge
                      variant="outline"
                      title="Type de prise en charge en cours."
                    >
                      {sessionKinds[activeSessions[0].kind]}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="grid gap-2 min-[420px]:grid-cols-2 lg:flex lg:shrink-0 lg:flex-col lg:min-w-48">
                {permissions.canViewSessions && (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 w-full bg-surface"
                    onClick={() =>
                      setDialog({
                        mode: "session",
                        sessionId: activeSessions[0].id,
                        initialSession: activeSessions[0],
                      })
                    }
                  >
                    <Info aria-hidden="true" />
                    Détails de la séance
                  </Button>
                )}
                {permissions.canCompleteSessions && (
                  <Button
                    type="button"
                    variant="success"
                    className="min-h-11 w-full"
                    disabled={
                      pendingAction?.kind === "complete-session" &&
                      pendingAction.id === activeSessions[0].id
                    }
                    onClick={() => completeSession(activeSessions[0].id)}
                  >
                    {pendingAction?.kind === "complete-session" &&
                    pendingAction.id === activeSessions[0].id ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 aria-hidden="true" />
                    )}
                    {pendingAction?.kind === "complete-session" &&
                    pendingAction.id === activeSessions[0].id
                      ? "Terminaison…"
                      : "Terminer la séance"}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      {(permissions.canViewWaitingList ||
        permissions.canCreateWaitingList ||
        (isClinicAdmin && permissions.canUpdateAppointments)) && (
        <Card
          ref={waitingListRef}
          id="waiting-list"
          className="scroll-mt-24 overflow-visible rounded-2xl shadow-sm"
        >
          <CardContent className="space-y-4">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
                >
                  <Users className="size-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold sm:text-lg">
                      Salle d&apos;attente
                    </h3>
                    {permissions.canViewWaitingList && (
                      <Badge
                        variant="outline"
                        className={
                          waitingEntries.length > 0
                            ? "border-primary/25 bg-primary/10 text-primary"
                            : ""
                        }
                        title="Nombre de patients actuellement en attente d’être appelés."
                      >
                        {waitingEntries.length} en attente
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    Patients arrivés, classés par ordre d’arrivée.
                  </p>
                </div>
              </div>

              <div className="grid gap-2 min-[420px]:grid-cols-2 sm:flex sm:shrink-0 sm:items-center">
                {permissions.canViewWaitingList && (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                    onClick={reloadWaitingList}
                    disabled={isWaitingListLoading}
                  >
                    <RefreshCw
                      className={isWaitingListLoading ? "animate-spin" : ""}
                      aria-hidden="true"
                    />
                    Actualiser
                  </Button>
                )}
                {permissions.canCreateWaitingList && (
                  <Button
                    type="button"
                    className="min-h-11 w-full sm:min-h-10 sm:w-auto"
                    onClick={openWaitingModal}
                  >
                    <UserRound aria-hidden="true" />
                    <span className="sm:hidden">Enregistrer un patient</span>
                    <span className="hidden sm:inline">
                      Enregistrer un patient en salle d&apos;attente
                    </span>
                  </Button>
                )}
              </div>
            </div>

            {/* Info: calm, neutral */}
            {permissions.canCallWaitingList && activeSessions.length > 0 && (
              <div
                role="status"
                className="flex items-center gap-3 rounded-xl border border-line bg-surface-soft px-3.5 py-3 text-sm text-fg"
              >
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-warning/10 text-warning"
                >
                  <TriangleAlert className="size-4" />
                </span>
                <p className="min-w-0">
                  Terminez la séance en cours avant d&apos;appeler le patient
                  suivant.
                </p>
              </div>
            )}

            {/* Empty state */}
            {permissions.canViewWaitingList && waitingEntries.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-10 text-center">
                <Users aria-hidden="true" className="mb-3 size-10 text-muted" />
                <h4 className="font-semibold text-fg">
                  {permissions.canCreateWaitingList
                    ? "Salle d’attente vide"
                    : "Aucun patient en attente"}
                </h4>
                <p className="mt-1 max-w-md text-sm text-muted">
                  Les patients enregistrés à leur arrivée apparaîtront ici.
                </p>
                {permissions.canCreateWaitingList && (
                  <Button
                    type="button"
                    className="mt-4"
                    onClick={openWaitingModal}
                  >
                    <UserRound aria-hidden="true" />
                    Enregistrer un patient
                  </Button>
                )}
              </div>
            )}

            {/* List */}
            {permissions.canViewWaitingList &&
              sortedWaitingEntries.length > 0 && (
                <ol className="max-h-[420px] space-y-2.5 overflow-y-auto pe-1">
                  {sortedWaitingEntries.map((entry, index) => {
                    const isNext = index === 0;
                    const callDisabled =
                      activeSessions.length > 0 ||
                      (!isClinicAdmin && !isReadyForNext) ||
                      pendingAction?.kind === "call";
                    return (
                      <li
                        key={entry.id}
                        className={`flex flex-col gap-3 rounded-xl border p-3.5 transition-colors sm:p-4 lg:flex-row lg:items-center lg:gap-5 ${
                          isNext
                            ? "border-primary/25 bg-primary/5"
                            : "border-line bg-surface hover:border-line-strong"
                        }`}
                      >
                        {/* Identity */}
                        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                          <Tooltip
                            content={`Ordre d’arrivée : ${index + 1}`}
                            side="right"
                          >
                            <span
                              tabIndex={0}
                              className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold sm:size-11 ${
                                isNext
                                  ? "bg-primary text-primary-fg"
                                  : "bg-surface-soft text-muted"
                              }`}
                            >
                              {index + 1}
                            </span>
                          </Tooltip>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <p className="min-w-0 break-words font-semibold">
                                <PatientLink
                                  patientId={entry.patientId}
                                  firstName={entry.patient.firstName}
                                  lastName={entry.patient.lastName}
                                  patientCode={entry.patient.patientCode}
                                />
                              </p>
                              {isNext && (
                                <Badge
                                  variant="outline"
                                  className="border-primary/30 bg-primary/10 text-primary"
                                  title="Premier patient arrivé, prochain à appeler."
                                >
                                  Prochain
                                </Badge>
                              )}
                              {entry.appointment && (
                                <Badge
                                  variant="outline"
                                  title="Le patient a aussi un rendez-vous à cette heure."
                                >
                                  RDV {formatTime(entry.appointment.startAt)}
                                </Badge>
                              )}
                            </div>
                            <p className="truncate text-sm text-muted">
                              <span className="font-medium text-fg/70">
                                Tuteur ·{" "}
                              </span>
                              <GuardianLink
                                patientId={entry.patientId}
                                firstName={entry.patient.guardian.firstName}
                                lastName={entry.patient.guardian.lastName}
                              />
                            </p>
                          </div>
                        </div>

                        {/* Times */}
                        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                          <Tooltip
                            content="Heure d’arrivée dans la salle d’attente."
                            side="bottom"
                          >
                            <span
                              tabIndex={0}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-surface-soft px-2.5 py-1.5 font-mono text-sm font-semibold text-fg"
                            >
                              <Clock3
                                aria-hidden="true"
                                className="size-4 text-muted"
                              />
                              {formatTime(entry.arrivedAt)}
                            </span>
                          </Tooltip>
                          <WaitingElapsed startedAt={entry.arrivedAt} />
                        </div>

                        {/* Actions */}
                        {(permissions.canCallWaitingList ||
                          permissions.canCancelWaitingList) && (
                          <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 sm:flex sm:items-center sm:justify-end lg:shrink-0 lg:border-0 lg:pt-0">
                            {permissions.canCallWaitingList && (
                              <Button
                                className="min-h-11 w-full sm:w-auto lg:min-h-10"
                                type="button"
                                size="sm"
                                variant={callDisabled ? "outline" : "default"}
                                disabled={callDisabled}
                                title={
                                  activeSessions.length > 0
                                    ? "Terminez la séance en cours avant d'appeler le patient suivant."
                                    : !isClinicAdmin && !isReadyForNext
                                      ? "Le praticien n'est pas encore prêt."
                                      : "Appeler ce patient pour qu’il entre en consultation avec le praticien."
                                }
                                onClick={() => requestCallWaitingEntry(entry)}
                              >
                                {pendingAction?.kind === "call" &&
                                pendingAction.id === entry.id ? (
                                  <Loader2
                                    className="animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Megaphone aria-hidden="true" />
                                )}
                                {pendingAction?.kind === "call" &&
                                pendingAction.id === entry.id
                                  ? "Appel…"
                                  : "Appeler"}
                              </Button>
                            )}
                            {permissions.canCancelWaitingList && (
                              <Button
                                className="min-h-11 w-full border-danger/30 text-danger hover:bg-danger/10 hover:text-danger sm:w-auto lg:min-h-10"
                                type="button"
                                size="sm"
                                variant="outline"
                                title="Retirer ce patient de la salle d’attente."
                                disabled={
                                  pendingAction?.kind === "cancel-waiting" &&
                                  pendingAction.id === entry.id
                                }
                                onClick={() =>
                                  setDialog({ mode: "cancel-waiting", entry })
                                }
                              >
                                <XCircle aria-hidden="true" />
                                Annuler
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
          </CardContent>
        </Card>
      )}
      {activeSessions.length > 1 && (
        <Alert variant="warning">
          <h3 className="font-semibold">
            Plusieurs séances sont marquées « en cours »
          </h3>
          <p className="mt-1 text-sm text-muted">
            Le cabinet ne peut démarrer qu’une séance à la fois. Vérifiez ces
            dossiers et terminez les séances déjà achevées.
          </p>
          <ul className="mt-3 space-y-2">
            {activeSessions.map((session) => (
              <li
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/20 bg-surface px-3 py-2 text-sm"
              >
                <span className="min-w-0">
                  <span className="font-medium">
                    {session.patient.firstName} {session.patient.lastName}
                  </span>
                  <span className="ms-2 text-muted">
                    Depuis {formatDateTime(session.startedAt)}
                  </span>
                </span>
                {permissions.canViewSessions && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDialog({
                        mode: "session",
                        sessionId: session.id,
                        initialSession: session,
                      })
                    }
                  >
                    Ouvrir la séance
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      <div className="space-y-3">
        {/* <div className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-surface-soft p-1">
          {[["today","Aujourd’hui"],["week","Cette semaine"],["custom","Plage personnalisée"]].map(([id,label]) => (
            <Tooltip key={id} content={id === "today" ? "Afficher les rendez-vous d’aujourd’hui." : id === "week" ? "Afficher les rendez-vous de cette semaine." : "Choisir une période précise."} side="bottom"><button type="button" aria-pressed={rangeMode === id} onClick={() => {setRangeMode(id);setPage(1);}} className={`min-h-11 min-w-0 rounded-lg px-1.5 py-2 text-center text-xs font-semibold leading-tight transition-colors sm:px-3 sm:text-sm ${rangeMode === id ? "bg-primary text-primary-fg shadow-sm" : "text-muted/80 hover:bg-surface hover:text-fg"}`}>{label}</button></Tooltip>
          ))}
        </div> */}
        <div
          role="group"
          aria-label="Période affichée"
          className="grid grid-cols-3 gap-1 divide-x divide-line rounded-xl border border-line bg-surface-soft p-1"
        >
          {[
            ["today", "Aujourd’hui", "Aujourd’hui"],
            ["week", "Cette semaine", "Semaine"],
            ["custom", "Plage personnalisée", "Personnalisée"],
          ].map(([id, label, shortLabel]) => {
            const isActive = rangeMode === id;
            return (
              <Tooltip
                key={id}
                className="w-full"
                content={
                  id === "today"
                    ? "Afficher les rendez-vous d’aujourd’hui."
                    : id === "week"
                      ? "Afficher les rendez-vous de cette semaine."
                      : "Choisir une période précise."
                }
                side="bottom"
              >
                <button
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setRangeMode(id);
                    setPage(1);
                  }}
                  className={`min-h-11 w-full min-w-0 justify-center rounded-lg px-2 py-2 text-center text-xs font-semibold leading-tight transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:px-4 sm:text-sm ${
                    isActive
                      ? "bg-primary text-primary-fg shadow-sm"
                      : "text-muted/70 hover:bg-surface hover:text-fg"
                  }`}
                >
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{label}</span>
                </button>
              </Tooltip>
            );
          })}
        </div>
        {rangeMode === "custom" && (
          <div className="grid gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-2">
            <Field label="Du">
              <Input
                type="date"
                value={customFrom}
                onChange={(event) => {
                  setCustomFrom(event.target.value);
                  setPage(1);
                }}
              />
            </Field>
            <Field label="Au">
              <Input
                type="date"
                value={customTo}
                onChange={(event) => {
                  setCustomTo(event.target.value);
                  setPage(1);
                }}
              />
            </Field>
            {customFrom && customTo && customTo < customFrom && (
              <p className="text-sm text-danger sm:col-span-2">
                La date de fin doit être égale ou postérieure à la date de
                début.
              </p>
            )}
            {(!customFrom || !customTo) && (
              <p className="text-sm text-muted sm:col-span-2">
                Choisissez les deux dates pour afficher les rendez-vous de cette
                période.
              </p>
            )}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Statut">
            <select
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">Tous les statuts</option>
              <option value="SCHEDULED">À venir</option>
              <option value="CONFIRMED">Confirmés</option>
              <option value="CHECKED_IN">Salle d&apos;attente</option>
              <option value="COMPLETED">Terminés</option>
              <option value="NO_SHOW">Absents</option>
              <option value="CANCELLED">Annulés</option>
            </select>
          </Field>
          <Field label="Type">
            <select
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">Tous les types</option>
              {Object.entries(appointmentTypes).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Rechercher un patient">
            <div className="relative">
              <Search
                className="absolute start-3 top-3.5 size-4 text-muted"
                aria-hidden="true"
              />
              <Input
                className="w-full ps-9"
                placeholder="Nom, code ou téléphone"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
          </Field>
        </div>
      </div>

      {rangeMode === "custom" && !range ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted">
            Sélectionnez une date de début et une date de fin valides pour
            afficher cette plage.
          </CardContent>
        </Card>
      ) : isRequestLoading ? (
        <LoadingState />
      ) : Object.keys(grouped).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <CalendarDays className="size-8 text-muted" />
            <p>Aucun rendez-vous pour cette période.</p>
            {permissions.canCreateAppointments && (
              <Button type="button" onClick={openCreate}>
                Nouveau rendez-vous
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {Object.entries(grouped).map(([day, entries]) => (
            <section key={day} className="space-y-2">
              <h3 className="sticky top-16 z-10 border-b border-line bg-canvas py-2 text-sm font-semibold">
                {frenchDay(day)}{" "}
                <span className="font-normal text-muted">
                  · Ordre chronologique
                </span>
              </h3>
              {entries.map((entry) =>
                entry.kind === "appointment" ? (
                  <AppointmentRow
                    key={entry.value.id}
                    appointment={entry.value}
                    permissions={permissions}
                    pendingAction={pendingAction}
                    onDetail={() =>
                      setDialog({ mode: "detail", appointment: entry.value })
                    }
                    onEdit={() =>
                      setDialog({ mode: "edit", appointment: entry.value })
                    }
                    onCancel={() =>
                      setDialog({ mode: "cancel", appointment: entry.value })
                    }
                    onNoShow={() =>
                      setDialog({ mode: "noshow", appointment: entry.value })
                    }
                    onCheckIn={() => actionAppointment("checkin", entry.value)}
                    onConfirm={() => actionAppointment("confirm", entry.value)}
                    onWaitingList={() =>
                      waitingListRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      })
                    }
                  />
                ) : (
                  <article
                    key={entry.value.id}
                    className="rounded-xl border border-line bg-surface shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3 rounded-t-xl border-b border-line bg-surface-soft px-4 py-3 sm:px-5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="size-2 shrink-0 rounded-full bg-primary" />
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Consultation sans rendez-vous
                        </span>
                      </div>
                      <Badge
                        variant={sessionStatuses[entry.value.status]?.variant}
                        title={
                          entry.value.status === "IN_PROGRESS"
                            ? "La séance est en cours."
                            : entry.value.status === "COMPLETED"
                              ? "La séance est terminée."
                              : "La séance a été interrompue."
                        }
                      >
                        {sessionStatuses[entry.value.status]?.label}
                      </Badge>
                    </div>
                    <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5">
                      <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            <PatientLink
                              patientId={entry.value.patientId}
                              firstName={entry.value.patient.firstName}
                              lastName={entry.value.patient.lastName}
                              patientCode={entry.value.patient.patientCode}
                            />
                          </p>
                          <p className="mt-1 truncate text-sm text-muted">
                            <span className="font-medium text-fg/70">
                              Tuteur ·{" "}
                            </span>
                            <GuardianLink
                              patientId={entry.value.patientId}
                              firstName={entry.value.patient.guardian.firstName}
                              lastName={entry.value.patient.guardian.lastName}
                            />
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <Badge
                              variant="outline"
                              title="Type de prise en charge de cette visite."
                            >
                              {sessionKinds[entry.value.kind]}
                            </Badge>
                            <Badge
                              variant="secondary"
                              title="Le patient a été reçu sans rendez-vous planifié."
                            >
                              Sans réservation
                            </Badge>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                          <Tooltip
                            content="Heure de début de la consultation."
                            side="bottom"
                          >
                            <span
                              tabIndex={0}
                              className="inline-flex items-center gap-1.5 rounded-md bg-primary/5 px-2 py-1"
                            >
                              <CalendarDays
                                aria-hidden="true"
                                className="size-4 text-primary"
                              />
                              <span className="font-mono font-semibold">
                                {formatTime(entry.value.startedAt)}
                              </span>
                            </span>
                          </Tooltip>
                          {entry.value.status === "IN_PROGRESS" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-teal-soft px-2 py-1">
                              <Clock3
                                aria-hidden="true"
                                className="size-4 text-teal"
                              />
                              <LiveElapsed startedAt={entry.value.startedAt} />
                            </span>
                          ) : (
                            entry.value.durationMinutes != null && (
                              <Tooltip
                                content="Durée réelle de la séance."
                                side="bottom"
                              >
                                <span
                                  tabIndex={0}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-steel-soft px-2 py-1 text-fg"
                                >
                                  <Clock3
                                    aria-hidden="true"
                                    className="size-4"
                                  />
                                  <span className="font-medium">
                                    {entry.value.durationMinutes} min
                                  </span>
                                </span>
                              </Tooltip>
                            )
                          )}
                        </div>
                      </div>
                      {permissions.canViewSessions && (
                        <Button
                          className="w-full sm:w-auto"
                          type="button"
                          variant="outline"
                          onClick={() =>
                            setDialog({
                              mode: "session",
                              sessionId: entry.value.id,
                              initialSession: entry.value,
                            })
                          }
                        >
                          Détail de la séance
                        </Button>
                      )}
                    </div>
                  </article>
                ),
              )}
            </section>
          ))}
        </div>
      )}
      {range && total > 100 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted">
            Page {page} · {total} rendez-vous
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Précédent
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={page * 100 >= total}
              onClick={() => setPage((value) => value + 1)}
            >
              Suivant
            </Button>
          </div>
        </div>
      )}

      {dialog?.mode === "create" && (
        <Modal
          title="Nouveau rendez-vous"
          onClose={() => !isSaving && setDialog(null)}
        >
          <div className="space-y-4">
            <PatientPicker
              selectedPatient={selectedPatient}
              setSelectedPatient={setSelectedPatient}
              patientSearch={patientSearch}
              setPatientSearch={setPatientSearch}
              patientMatches={patientMatches}
              setPatientMatches={setPatientMatches}
              isSearching={isSearchingPatient}
              setIsSearching={setIsSearchingPatient}
              lookupError={patientLookupError}
              setLookupError={setPatientLookupError}
              onCreatePatient={() => {
                setCreatePatientError("");
                setShowCreatePatient(true);
              }}
            />
            {fieldErrors.patientId?.[0] && (
              <p role="alert" className="text-sm text-danger">
                {fieldErrors.patientId[0]}
              </p>
            )}
            <form className="space-y-4" onSubmit={submitAppointment}>
              <h3 className="font-semibold">Rendez-vous</h3>
              <Field label="Date et heure" error={fieldErrors.startAt?.[0]}>
                <Input
                  type="datetime-local"
                  required
                  value={appointmentForm.startAt}
                  onChange={(event) =>
                    setAppointmentForm({
                      ...appointmentForm,
                      startAt: event.target.value,
                    })
                  }
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Durée (minutes)"
                  error={fieldErrors.durationMinutes?.[0]}
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min="5"
                    max="240"
                    step="1"
                    required
                    value={appointmentForm.durationMinutes}
                    onChange={(event) =>
                      setAppointmentForm({
                        ...appointmentForm,
                        durationMinutes: event.target.value,
                      })
                    }
                    placeholder="Ex. 30"
                  />
                  <span className="text-xs text-muted">
                    Entre 5 et 240 minutes.
                  </span>
                </Field>
                <Field label="Type">
                  <select
                    className="h-10 w-full rounded-lg border border-line bg-surface px-3"
                    value={appointmentForm.type}
                    onChange={(event) =>
                      setAppointmentForm({
                        ...appointmentForm,
                        type: event.target.value,
                      })
                    }
                  >
                    {Object.entries(appointmentTypes).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Source">
                <select
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3"
                  value={appointmentForm.source}
                  onChange={(event) =>
                    setAppointmentForm({
                      ...appointmentForm,
                      source: event.target.value,
                    })
                  }
                >
                  <option value="PHONE">Téléphone</option>
                  <option value="REFERRAL">Référence</option>
                </select>
              </Field>
              <Field label="Notes">
                <textarea
                  placeholder="Précision utile pour préparer le rendez-vous"
                  className="min-h-24 w-full rounded-lg border border-line bg-surface p-3 placeholder:text-muted"
                  value={appointmentForm.notes}
                  onChange={(event) =>
                    setAppointmentForm({
                      ...appointmentForm,
                      notes: event.target.value,
                    })
                  }
                />
              </Field>
              <div className="flex justify-end">
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Check aria-hidden="true" />
                  )}
                  {isSaving ? "Enregistrement…" : "Créer le rendez-vous"}
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {dialog?.mode === "cancel" && (
        <ConfirmDialog
          title="Annuler le rendez-vous"
          description="Confirmez-vous l’annulation de ce rendez-vous ?"
          confirmLabel="Annuler le rendez-vous"
          variant="destructive"
          isLoading={isSaving}
          onCancel={() => setDialog(null)}
          onConfirm={() => actionAppointment("cancel", dialog.appointment)}
        />
      )}
      {dialog?.mode === "noshow" && (
        <ConfirmDialog
          title="Absent"
          description="Marquer ce rendez-vous comme absent ?"
          confirmLabel="Marquer comme absent"
          isLoading={isSaving}
          onCancel={() => setDialog(null)}
          onConfirm={() => actionAppointment("noshow", dialog.appointment)}
        />
      )}
      {dialog?.mode === "call-out-of-order" && (
        <ConfirmDialog
          title="Appeler dans un autre ordre ?"
          description={`${dialog.firstWaitingEntry.patient.firstName} ${dialog.firstWaitingEntry.patient.lastName} a attendu plus longtemps. Appeler ${dialog.entry.patient.firstName} ${dialog.entry.patient.lastName} quand même ?`}
          confirmLabel="Appeler quand même"
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            const entry = dialog.entry;
            setDialog(null);
            callWaitingEntry(entry);
          }}
        />
      )}
      {dialog?.mode === "edit" && (
        <EditAppointmentModal
          dialog={dialog}
          base={base}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            reload();
          }}
        />
      )}
      {dialog?.mode === "detail" && (
        <AppointmentDetail
          dialog={dialog}
          setDialog={setDialog}
          base={base}
          permissions={permissions}
        />
      )}
      {dialog?.mode === "session" && (
        <SessionDetail
          key={dialog.sessionId}
          sessionId={dialog.sessionId}
          base={base}
          permissions={permissions}
          initialSession={dialog.initialSession}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.mode === "waiting" && (
        <Modal
          title="Enregistrer un patient en salle d'attente"
          onClose={() => !isSaving && setDialog(null)}
        >
          <form className="space-y-4" onSubmit={saveWaitingEntry}>
            <PatientPicker
              selectedPatient={selectedPatient}
              setSelectedPatient={setSelectedPatient}
              patientSearch={patientSearch}
              setPatientSearch={setPatientSearch}
              patientMatches={patientMatches}
              setPatientMatches={setPatientMatches}
              isSearching={isSearchingPatient}
              setIsSearching={setIsSearchingPatient}
              lookupError={patientLookupError}
              setLookupError={setPatientLookupError}
              onCreatePatient={() => {
                setCreatePatientError("");
                setShowCreatePatient(true);
              }}
            />
            {fieldErrors.patientId?.[0] && (
              <p role="alert" className="text-sm text-danger">
                {fieldErrors.patientId[0]}
              </p>
            )}
            <Field label="Notes (optionnelles)">
              <textarea
                placeholder="Ex. motif de la visite ou information à transmettre au praticien"
                className="min-h-24 w-full rounded-lg border border-line bg-surface p-3 placeholder:text-muted"
                value={dialog.notes || ""}
                onChange={(event) =>
                  setDialog({ ...dialog, notes: event.target.value })
                }
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialog(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                )}
                {isSaving
                  ? "Enregistrement…"
                  : "Enregistrer un patient en salle d&apos;attente"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {showCreatePatient && (
        <PatientFormModal
          title="Nouveau patient"
          onClose={() => setShowCreatePatient(false)}
          onSubmit={submitQuickPatient}
          isSaving={isCreatingPatient}
          error={createPatientError}
          submitLabel="Créer et sélectionner"
        >
          <fieldset className="space-y-4 border-b border-line pb-5">
            <legend className="text-base font-semibold">Tuteur</legend>
            <GuardianCreateFields
              guardian={newPatientForm.guardian}
              update={(field, value) =>
                setNewPatientForm((current) => ({
                  ...current,
                  guardian: { ...current.guardian, [field]: value },
                }))
              }
              idPrefix="quick-guardian"
            />
          </fieldset>
          <PatientIdentityFields
            form={newPatientForm}
            update={(field, value) =>
              setNewPatientForm((current) => ({ ...current, [field]: value }))
            }
            idPrefix="quick-patient"
          />
        </PatientFormModal>
      )}
      {dialog?.mode === "cancel-waiting" && (
        <ConfirmDialog
          title="Retirer de la salle d'attente"
          description="Confirmez-vous le retrait de ce patient de la salle d'attente ?"
          confirmLabel="Annuler"
          variant="destructive"
          isLoading={
            pendingAction?.kind === "cancel-waiting" &&
            pendingAction.id === dialog.entry.id
          }
          onCancel={() => setDialog(null)}
          onConfirm={() => cancelWaitingEntry(dialog.entry)}
        />
      )}
      {dialog?.mode === "complete-session" && (
        <ConfirmDialog
          title="Terminer la séance"
          description="Confirmez-vous la fin de cette séance en cours ?"
          confirmLabel="Terminer la séance"
          variant="success"
          isLoading={
            pendingAction?.kind === "complete-session" &&
            pendingAction.id === dialog.sessionId
          }
          onCancel={() => setDialog(null)}
          onConfirm={() => completeSession(dialog.sessionId)}
        />
      )}
    </section>
  );
}

function SessionIllustration() {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className="grid size-20 shrink-0 place-items-center rounded-2xl bg-teal-soft text-teal sm:size-24 lg:size-28"
      >
        <Stethoscope className="size-9 sm:size-10" />
      </span>
    );
  }

  return (
    <Image
      src="/images/session-in-progress.png"
      alt=""
      aria-hidden="true"
      width={480}
      height={360}
      unoptimized
      onError={() => setFailed(true)}
      className="h-20 w-auto shrink-0 select-none object-contain sm:h-24 lg:h-28"
    />
  );
}

function Field({ label, error, children }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {error && <span className="block text-danger">{error}</span>}
    </label>
  );
}

function PatientPicker({
  selectedPatient,
  setSelectedPatient,
  patientSearch,
  setPatientSearch,
  patientMatches,
  setPatientMatches,
  isSearching,
  setIsSearching,
  lookupError,
  setLookupError,
  onCreatePatient,
}) {
  if (selectedPatient)
    return (
      <div className="flex items-center gap-3 rounded-lg border border-line p-3">
        <UserRound aria-hidden="true" className="size-5 text-muted" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {selectedPatient.firstName} {selectedPatient.lastName}
          </p>
          <p className="text-sm text-muted">
            {selectedPatient.guardian
              ? `Tuteur : ${selectedPatient.guardian.firstName} ${selectedPatient.guardian.lastName}`
              : selectedPatient.patientCode}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setSelectedPatient(null)}
        >
          Changer
        </Button>
      </div>
    );
  return (
    <div className="space-y-3">
      <Field label="Patient">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
          />
          <Input
            className="ps-9 pe-9"
            value={patientSearch}
            onChange={(event) => {
              const value = event.target.value;
              setPatientSearch(value);
              if (value.trim().length < 2) {
                setPatientMatches([]);
                setLookupError("");
                setIsSearching(false);
              } else setIsSearching(true);
            }}
            placeholder="Rechercher par tuteur ou téléphone"
          />
          {isSearching && (
            <Loader2
              aria-hidden="true"
              className="absolute end-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted"
            />
          )}
        </div>
      </Field>
      {lookupError && <ErrorBanner message={lookupError} />}
      {patientMatches.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
          <p className="border-b border-line bg-surface-soft px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted">
            {patientMatches.length} patient
            {patientMatches.length > 1 ? "s" : ""} trouvé
            {patientMatches.length > 1 ? "s" : ""} · Sélectionnez
          </p>
          <ul className="max-h-48 divide-y divide-line overflow-y-auto">
            {patientMatches.map((patient) => (
              <li key={patient.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(patient);
                    setPatientMatches([]);
                  }}
                  className="group flex w-full items-center gap-3 px-3 py-2.5 text-start text-sm hover:bg-surface-soft"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-soft text-muted group-hover:bg-primary group-hover:text-primary-fg">
                    <UserRound className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {patient.firstName} {patient.lastName}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {patient.guardian
                        ? `${patient.guardian.firstName} ${patient.guardian.lastName} · ${patient.guardian.phonePrimary}`
                        : patient.patientCode}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onCreatePatient}
      >
        <Plus aria-hidden="true" />
        Nouveau patient
      </Button>
    </div>
  );
}

function AppointmentRow({
  appointment,
  permissions,
  pendingAction,
  onDetail,
  onEdit,
  onCancel,
  onNoShow,
  onCheckIn,
  onConfirm,
  onWaitingList,
}) {
  const status = appointmentStatuses[appointment.status] ?? {
    label: appointment.status,
    variant: "secondary",
  };
  const linkedSession = appointment.sessions?.[0];
  const patient = appointment.patient;
  const whatsappPhone = String(patient.guardian.phonePrimary || "")
    .replace(/\D/g, "")
    .replace(/^0/, "212");
  const whatsappMessage = `Bonjour, nous vous contactons au sujet du rendez-vous de ${patient.firstName} ${patient.lastName}, prévu le ${new Intl.DateTimeFormat("fr-FR", { dateStyle: "full" }).format(new Date(appointment.startAt))} à ${formatTime(appointment.startAt)} au cabinet. Merci de nous confirmer votre présence. Cordialement.`;
  const whatsappUrl = whatsappPhone
    ? `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappMessage)}`
    : null;
  return (
    <article className="rounded-xl border border-line bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-line bg-surface-soft px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            Rendez-vous
          </span>
          <Badge
            variant={status.variant}
            title={appointmentStatusHints[appointment.status]}
          >
            {status.label}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Tooltip
            content="Heure de début et de fin prévues du rendez-vous."
            side="bottom"
          >
            <span
              tabIndex={0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary/5 px-2 py-1"
            >
              <CalendarDays
                aria-hidden="true"
                className="size-4 text-primary"
              />
              <span className="text-sm font-mono font-semibold">
                {formatTime(appointment.startAt)} –{" "}
                {formatTime(appointment.endAt)}
              </span>
            </span>
          </Tooltip>
          {appointment.status === "CHECKED_IN" && (
            <span className="inline-flex items-center gap-2 rounded-lg bg-surface-soft px-2 py-1 text-sm text-fg">
              <UserCheck aria-hidden="true" className="size-4 text-warning" />
              <span className="font-medium">Patient en salle d’attente</span>
            </span>
          )}
          <Tooltip content="Durée prévue du rendez-vous." side="bottom">
            <span
              tabIndex={0}
              className="inline-flex items-center gap-1.5 rounded-md bg-steel-soft px-2 py-1 text-sm font-semibold text-fg"
            >
              <Clock3 aria-hidden="true" className="size-4" />
              {appointment.durationMinutes} min
            </span>
          </Tooltip>
        </div>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
        <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            <p className="truncate font-semibold">
              <PatientLink
                patientId={appointment.patientId}
                firstName={patient.firstName}
                lastName={patient.lastName}
                patientCode={patient.patientCode}
              />
            </p>
            <p className="mt-1 truncate text-sm text-muted">
              <span className="font-medium text-fg/70">Tuteur · </span>
              <GuardianLink
                patientId={appointment.patientId}
                firstName={patient.guardian.firstName}
                lastName={patient.guardian.lastName}
              />
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant="outline" title="Motif prévu pour cette visite.">
                {appointmentTypes[appointment.type]}
              </Badge>
              <Badge
                variant="secondary"
                title="Canal d’origine de la réservation."
              >
                {sources[appointment.source]}
              </Badge>
            </div>
          </div>
          {linkedSession && (
            <Tooltip
              content="Une séance a été démarrée pour ce rendez-vous."
              side="bottom"
            >
              <span
                tabIndex={0}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-soft px-3 py-2 text-teal"
              >
                <Clock3 aria-hidden="true" className="size-4" />
                <span>
                  <span className="block text-xs">Séance débutée</span>
                  <span className="font-mono font-medium">
                    {formatTime(linkedSession.startedAt)}
                  </span>
                </span>
              </span>
            </Tooltip>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <Button
            className="w-full sm:w-auto"
            type="button"
            variant="outline"
            size="sm"
            title="Afficher les informations complètes du rendez-vous."
            onClick={onDetail}
          >
            <Info aria-hidden="true" />
            Détails
          </Button>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {appointment.status === "SCHEDULED" &&
              permissions.canUpdateAppointments && (
                <Button
                  type="button"
                  size="sm"
                  variant="success"
                  title="Enregistrer la confirmation du patient pour ce rendez-vous."
                  disabled={
                    pendingAction?.kind === "confirm" &&
                    pendingAction.id === appointment.id
                  }
                  onClick={onConfirm}
                >
                  {pendingAction?.kind === "confirm" &&
                  pendingAction.id === appointment.id ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 aria-hidden="true" />
                  )}
                  {pendingAction?.kind === "confirm" &&
                  pendingAction.id === appointment.id
                    ? "Confirmation…"
                    : "Confirmer"}
                </Button>
              )}
            {appointment.status === "SCHEDULED" && whatsappUrl && (
              <Button
                asChild
                size="sm"
                variant="outline"
                title="Préparer un message WhatsApp professionnel à envoyer au tuteur pour demander la confirmation de présence."
              >
                <a href={whatsappUrl} target="_blank" rel="noreferrer">
                  <MessageCircle aria-hidden="true" />
                  WhatsApp
                </a>
              </Button>
            )}
            {appointment.status === "CONFIRMED" &&
              permissions.canCheckInAppointments && (
                <Button
                  type="button"
                  size="sm"
                  variant="success"
                  title="Enregistrer l’arrivée du patient et l’ajouter à la salle d’attente."
                  disabled={
                    pendingAction?.kind === "checkin" &&
                    pendingAction.id === appointment.id
                  }
                  onClick={onCheckIn}
                >
                  {pendingAction?.kind === "checkin" &&
                  pendingAction.id === appointment.id ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <UserCheck aria-hidden="true" />
                  )}
                  {pendingAction?.kind === "checkin" &&
                  pendingAction.id === appointment.id
                    ? "Enregistrement…"
                    : "Patient arrivé"}
                </Button>
              )}
            {appointment.status === "CONFIRMED" &&
              permissions.canMarkNoShowAppointments && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  title="Marquer ce rendez-vous comme absent si le patient ne s’est pas présenté."
                  disabled={
                    pendingAction?.kind === "noshow" &&
                    pendingAction.id === appointment.id
                  }
                  onClick={onNoShow}
                >
                  <UserX aria-hidden="true" />
                  Absent
                </Button>
              )}
            {["SCHEDULED", "CONFIRMED"].includes(appointment.status) &&
              permissions.canCancelAppointments && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  title="Annuler ce rendez-vous et le retirer du planning."
                  onClick={onCancel}
                >
                  <Ban aria-hidden="true" />
                  Annuler
                </Button>
              )}
            {["SCHEDULED", "CONFIRMED"].includes(appointment.status) &&
              permissions.canUpdateAppointments && (
                <Button
                  type="button"
                  size="sm"
                  variant="info"
                  title="Modifier l’horaire, la durée, le motif ou les notes du rendez-vous."
                  onClick={onEdit}
                >
                  <Pencil aria-hidden="true" />
                  Modifier
                </Button>
              )}
            {appointment.status === "CHECKED_IN" &&
              permissions.canViewWaitingList && (
                <Button
                  type="button"
                  size="sm"
                  variant="info"
                  title="Afficher le patient dans la liste de la salle d’attente."
                  onClick={onWaitingList}
                >
                  <UserRound aria-hidden="true" />
                  Voir dans la salle d&apos;attente
                </Button>
              )}
          </div>
        </div>
      </div>
    </article>
  );
}

function EditAppointmentModal({ dialog, base, onClose, onSaved }) {
  const appointment = dialog.appointment;
  const [form, setForm] = useState({
    startAt: toLocalDateInput(new Date(appointment.startAt)),
    durationMinutes: appointment.durationMinutes,
    type: appointment.type,
    notes: appointment.notes ?? "",
    status: ["SCHEDULED", "CONFIRMED"].includes(appointment.status)
      ? appointment.status
      : "SCHEDULED",
  });
  const [saving, setSaving] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await apiRequest(`${base}/appointments/${appointment.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          startAt: new Date(form.startAt).toISOString(),
          durationMinutes: Number(form.durationMinutes),
          type: form.type,
          notes: form.notes || null,
          status: ["SCHEDULED", "CONFIRMED"].includes(appointment.status)
            ? form.status
            : undefined,
        }),
      });
      notifyToast("Le rendez-vous a été mis à jour.");
      onSaved();
    } catch (error) {
      notifyToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal title="Modifier le rendez-vous" onClose={() => !saving && onClose()}>
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Date et heure">
          <Input
            type="datetime-local"
            value={form.startAt}
            onChange={(event) =>
              setForm({ ...form, startAt: event.target.value })
            }
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Durée (minutes)">
            <Input
              type="number"
              inputMode="numeric"
              min="5"
              max="240"
              step="1"
              required
              value={form.durationMinutes}
              placeholder="Ex. 30"
              onChange={(event) =>
                setForm({ ...form, durationMinutes: event.target.value })
              }
            />
            <span className="text-xs text-muted">Entre 5 et 240 minutes.</span>
          </Field>
          <Field label="Type">
            <select
              className="h-10 w-full rounded-lg border border-line bg-surface px-3"
              value={form.type}
              onChange={(event) =>
                setForm({ ...form, type: event.target.value })
              }
            >
              {Object.entries(appointmentTypes).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Statut">
          <select
            className="h-10 w-full rounded-lg border border-line bg-surface px-3"
            value={form.status}
            disabled={!["SCHEDULED", "CONFIRMED"].includes(appointment.status)}
            onChange={(event) =>
              setForm({ ...form, status: event.target.value })
            }
          >
            <option value="SCHEDULED">À venir</option>
            <option value="CONFIRMED">Confirmé</option>
          </select>
        </Field>
        <Field label="Notes">
          <textarea
            placeholder="Précision utile pour préparer le rendez-vous"
            className="min-h-24 w-full rounded-lg border border-line bg-surface p-3 placeholder:text-muted"
            value={form.notes}
            onChange={(event) =>
              setForm({ ...form, notes: event.target.value })
            }
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" variant="info" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Check aria-hidden="true" />
            )}
            {saving ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DetailItem({ label, children }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-soft p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">
        {label}
      </p>
      <div className="mt-1 text-sm font-medium">{children}</div>
    </div>
  );
}

function AppointmentDetail({ dialog, setDialog }) {
  const appointment = dialog.appointment;
  const status = appointmentStatuses[appointment.status] ?? {
    label: appointment.status,
    variant: "secondary",
  };
  return (
    <Modal title="Détail du rendez-vous" onClose={() => setDialog(null)}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-soft p-4">
          <div>
            <p className="text-sm text-muted">Rendez-vous réservé</p>
            <p className="mt-1 text-lg font-semibold">
              {formatDateTime(appointment.startAt)}
            </p>
          </div>
          <Badge
            variant={status.variant}
            title={appointmentStatusHints[appointment.status]}
          >
            {status.label}
          </Badge>
        </div>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Patient et tuteur</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <DetailItem label="Patient">
              <PatientLink
                patientId={appointment.patientId}
                firstName={appointment.patient.firstName}
                lastName={appointment.patient.lastName}
                patientCode={appointment.patient.patientCode}
              />
            </DetailItem>
            <DetailItem label="Tuteur">
              <GuardianLink
                patientId={appointment.patientId}
                firstName={appointment.patient.guardian.firstName}
                lastName={appointment.patient.guardian.lastName}
              />
            </DetailItem>
          </div>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Informations de réservation</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <DetailItem label="Horaire">
              {formatTime(appointment.startAt)} –{" "}
              {formatTime(appointment.endAt)}
            </DetailItem>
            <DetailItem label="Durée prévue">
              {appointment.durationMinutes} minutes
            </DetailItem>
            <DetailItem label="Motif">
              {appointmentTypes[appointment.type]}
            </DetailItem>
            <DetailItem label="Réservé par">
              {sources[appointment.source]}
            </DetailItem>
          </div>
        </section>
        {appointment.sessions?.[0] && (
          <section className="rounded-xl border border-teal/25 bg-teal-soft p-4">
            <h3 className="font-semibold">Séance associée</h3>
            <p className="mt-1 text-sm text-muted">
              Démarrée à {formatTime(appointment.sessions[0].startedAt)} ·{" "}
              {sessionStatuses[appointment.sessions[0].status]?.label ??
                appointment.sessions[0].status}
            </p>
          </section>
        )}
        {appointment.notes && (
          <section className="space-y-1">
            <h3 className="text-sm font-semibold">Notes de réservation</h3>
            <p className="whitespace-pre-wrap rounded-lg border border-line p-3 text-sm">
              {appointment.notes}
            </p>
          </section>
        )}
        {appointment.cancellationReason && (
          <section className="rounded-lg border border-danger/20 bg-danger-soft p-3">
            <h3 className="text-sm font-semibold text-danger">
              Motif d’annulation
            </h3>
            <p className="mt-1 text-sm">{appointment.cancellationReason}</p>
          </section>
        )}
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => setDialog(null)}
          >
            Fermer
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function SessionDetail({
  sessionId,
  base,
  permissions,
  onClose,
  initialSession = null,
}) {
  const [session, setSession] = useState(initialSession);
  const [sessionDetailsLoading, setSessionDetailsLoading] = useState(
    Boolean(initialSession),
  );
  const [error, setError] = useState("");
  const [noteDialog, setNoteDialog] = useState(null);
  const [completing, setCompleting] = useState(false);

  const [deductModalOpen, setDeductModalOpen] = useState(false);
  const [patientPackages, setPatientPackages] = useState([]);
  const [manualPackageLoading, setManualPackageLoading] = useState(false);
  const [loadedPackagesForPatientId, setLoadedPackagesForPatientId] =
    useState(null);
  const [packageLookupError, setPackageLookupError] = useState("");
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [deducting, setDeducting] = useState(false);
  const [deductError, setDeductError] = useState("");

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("200");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [paying, setPaying] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  const loadingPackages = Boolean(
    manualPackageLoading ||
    (session?.patientId && loadedPackagesForPatientId !== session.patientId),
  );

  useEffect(() => {
    let active = true;
    apiRequest(`${base}/sessions/${sessionId}`)
      .then(({ session }) => {
        if (active) setSession(session);
      })
      .catch((e) => {
        if (active && !initialSession) setError(e.message);
      })
      .finally(() => {
        if (active) setSessionDetailsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [base, sessionId, initialSession]);

  useEffect(() => {
    if (!session?.patientId) return;

    let active = true;

    apiRequest(
      `${base}/billing/patient-packages?patientId=${encodeURIComponent(session.patientId)}`,
    )
      .then(({ patientPackages: loaded }) => {
        if (!active) return;
        const usablePackages = (loaded || []).filter(
          (pkg) =>
            pkg.status === "ACTIVE" &&
            Number(pkg.sessionsConsumed) < Number(pkg.sessionsIncluded),
        );
        setPatientPackages(usablePackages);
      })
      .catch((requestError) => {
        if (!active) return;
        setPatientPackages([]);
        setPackageLookupError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadedPackagesForPatientId(session.patientId);
      });

    return () => {
      active = false;
    };
  }, [base, session?.patientId]);

  async function reload() {
    const { session } = await apiRequest(`${base}/sessions/${sessionId}`);
    setSession(session);
  }

  async function complete() {
    setCompleting(true);
    try {
      await apiRequest(`${base}/sessions/${sessionId}/complete`, {
        method: "POST",
      });
      notifyToast("La séance a été terminée.");
      reload();
    } catch (e) {
      notifyToast(e.message, "error");
    } finally {
      setCompleting(false);
    }
  }

  async function openDeductModal() {
    setDeductError("");
    setPackageLookupError("");
    setDeductModalOpen(true);
    setManualPackageLoading(true);
    try {
      const { patientPackages: loaded } = await apiRequest(
        `${base}/billing/patient-packages?patientId=${encodeURIComponent(session.patientId)}`,
      );
      const activePkgs = (loaded || []).filter(
        (pkg) =>
          pkg.status === "ACTIVE" &&
          Number(pkg.sessionsConsumed) < Number(pkg.sessionsIncluded),
      );
      setPatientPackages(activePkgs);
      setPackageLookupError("");
      if (activePkgs.length > 0) {
        setSelectedPackageId(activePkgs[0].id);
      } else {
        setSelectedPackageId("");
      }
    } catch (e) {
      setPatientPackages([]);
      setPackageLookupError(e.message);
      setDeductError(e.message);
    } finally {
      setManualPackageLoading(false);
    }
  }

  async function submitDeduct(e) {
    e.preventDefault();
    if (!selectedPackageId) return;
    setDeducting(true);
    setDeductError("");
    try {
      await apiRequest(
        `${base}/billing/patient-packages/${selectedPackageId}/transactions`,
        {
          method: "POST",
          body: JSON.stringify({
            type: "CONSUMPTION",
            deltaSessions: -1,
            sessionId: session.id,
            notes: `Déduction pour la séance du ${formatDate(session.startedAt)}`,
          }),
        },
      );
      notifyToast("Séance déduite du forfait avec succès.");
      setDeductModalOpen(false);
      await reload();
    } catch (e) {
      setDeductError(e.message);
    } finally {
      setDeducting(false);
    }
  }

  function openDirectPaymentModal() {
    setPaymentAmount("200");
    setPaymentNotes(
      `Règlement pour la séance du ${formatDate(session.startedAt)}`,
    );
    setPaymentError("");
    setPaymentModalOpen(true);
  }

  async function submitDirectPayment(e) {
    e.preventDefault();
    setPaying(true);
    setPaymentError("");
    try {
      await apiRequest(`${base}/billing/payments`, {
        method: "POST",
        body: JSON.stringify({
          patientId: session.patientId,
          amount: Number(paymentAmount),
          method: "CASH",
          notes: paymentNotes || null,
        }),
      });
      await apiRequest(`${base}/sessions/${session.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          billable: false,
        }),
      });
      notifyToast("Paiement en espèces enregistré avec succès.");
      setPaymentModalOpen(false);
      await reload();
    } catch (e) {
      setPaymentError(e.message);
    } finally {
      setPaying(false);
    }
  }
  if (!session && !error)
    return (
      <Modal title="Séance" onClose={onClose}>
        <LoadingState />
      </Modal>
    );
  if (error)
    return (
      <Modal title="Séance" onClose={onClose}>
        <ErrorBanner message={error} />
      </Modal>
    );
  return (
    <>
      <Modal title="Détail de la séance" onClose={onClose}>
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-surface-soft p-4">
            <div>
              <p className="text-sm text-muted">
                {session.appointment
                  ? "Séance issue d’un rendez-vous"
                  : "Séance sans rendez-vous"}
              </p>
              <h3 className="mt-1 text-lg font-semibold">
                <PatientLink
                  patientId={session.patientId}
                  firstName={session.patient.firstName}
                  lastName={session.patient.lastName}
                  patientCode={session.patient.patientCode}
                />
              </h3>
              <p className="mt-1 text-sm text-muted">
                Tuteur :{" "}
                <GuardianLink
                  patientId={session.patientId}
                  firstName={session.patient.guardian.firstName}
                  lastName={session.patient.guardian.lastName}
                />
              </p>
            </div>
            <Badge
              variant={sessionStatuses[session.status]?.variant}
              title={
                session.status === "IN_PROGRESS"
                  ? "La séance est en cours."
                  : session.status === "COMPLETED"
                    ? "La séance est terminée."
                    : "La séance a été interrompue."
              }
            >
              {sessionStatuses[session.status]?.label}
            </Badge>
          </div>
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Informations de la séance</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <DetailItem label="Type de séance">
                {sessionKinds[session.kind]}
              </DetailItem>
              <DetailItem label="Début">
                <span>{formatDateTime(session.startedAt)}</span>
                {session.status === "IN_PROGRESS" && (
                  <span className="mt-1 block">
                    <LiveElapsed startedAt={session.startedAt} />
                  </span>
                )}
              </DetailItem>
              <DetailItem label="Fin">
                {session.endedAt
                  ? formatDateTime(session.endedAt)
                  : "Séance en cours"}
              </DetailItem>
              <DetailItem label="Durée réelle">
                {session.durationMinutes != null
                  ? `${session.durationMinutes} min`
                  : "Calculée à la fin"}
              </DetailItem>
              <DetailItem label="Facturation">
                {session.patientPackage || session.patientPackageId ? (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="success">Déduite du forfait</Badge>
                    <span className="text-xs text-muted">
                      (
                      {session.patientPackage?.package?.name ||
                        "Forfait sur mesure"}
                      )
                    </span>
                  </span>
                ) : session.billable ? (
                  <Badge variant="warning">
                    Facturable (non déduite / non réglée)
                  </Badge>
                ) : (
                  <Badge variant="secondary">Non facturable</Badge>
                )}
              </DetailItem>
              {session.appointment && (
                <DetailItem label="Rendez-vous associé">
                  {appointmentTypes[session.appointment.type]} ·{" "}
                  {formatDateTime(session.appointment.startAt)}
                </DetailItem>
              )}
            </div>
          </section>
          {session.notes && (
            <section className="space-y-1">
              <h3 className="text-sm font-semibold">Résumé</h3>
              <p className="whitespace-pre-wrap rounded-lg border border-line p-3 text-sm">
                {session.notes}
              </p>
            </section>
          )}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                Notes de séance (
                {session.sessionNotes?.length ??
                  session._count?.sessionNotes ??
                  0}
                )
              </h3>
              {permissions.canCreateSessionNotes && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setNoteDialog({ mode: "create" })}
                >
                  <Plus aria-hidden="true" />
                  Ajouter une note
                </Button>
              )}
            </div>
            {sessionDetailsLoading && !Array.isArray(session.sessionNotes) ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-lg border border-line bg-surface-soft p-4 text-sm text-muted"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Chargement des notes de séance…
              </div>
            ) : Array.isArray(session.sessionNotes) &&
              session.sessionNotes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">
                Aucune note n’a encore été ajoutée.
              </p>
            ) : Array.isArray(session.sessionNotes) ? (
              <div className="space-y-2">
                {session.sessionNotes.map((note) => (
                  <article
                    key={note.id}
                    className="rounded-lg border border-line p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted">
                        {note.author?.name} · {formatDateTime(note.createdAt)}
                      </p>
                      {note.visibleToGuardian && (
                        <Badge variant="secondary">Visible par le tuteur</Badge>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm">
                      {note.content}
                    </p>
                    <div className="mt-3 flex gap-2">
                      {permissions.canUpdateSessionNotes && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setNoteDialog({ mode: "edit", note })}
                        >
                          Modifier
                        </Button>
                      )}
                      {permissions.canDeleteSessionNotes && (
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setNoteDialog({ mode: "delete", note })
                          }
                        >
                          Supprimer
                        </Button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </section>
          {/* Facturation section */}
          {session.status === "COMPLETED" &&
            session.billable &&
            !session.patientPackageId &&
            (permissions.canConsumePatientPackages ||
              permissions.canCreatePayments) && (
              <section className="space-y-2 rounded-xl border border-warning/40 bg-warning-soft p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Coins className="size-4 text-warning" aria-hidden="true" />
                  Encaissement de la séance
                </h3>
                <p className="text-xs text-muted">
                  Cette séance est terminée mais n&apos;a pas encore été
                  facturée. Choisissez comment l&apos;encaisser.
                </p>
                <div className="flex flex-col items-start gap-2 pt-1">
                  {loadingPackages ? (
                    <p
                      role="status"
                      aria-live="polite"
                      className="flex items-center gap-2 pt-1 text-xs text-muted"
                    >
                      <Loader2
                        className="size-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      Vérification des forfaits du patient…
                    </p>
                  ) : packageLookupError ? (
                    <p className="pt-1 text-xs text-danger">
                      Impossible de vérifier les forfaits du patient.
                    </p>
                  ) : patientPackages.length > 0 ? (
                    <>
                      {permissions.canConsumePatientPackages && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={openDeductModal}
                          title="Déduire cette séance du forfait actif du patient"
                        >
                          <Package aria-hidden="true" />
                          Déduire d&apos;un forfait
                        </Button>
                      )}
                      <p className="mt-2 text-xs text-muted">
                        Ce patient a un forfait actif.
                      </p>
                    </>
                  ) : (
                    <>
                      {permissions.canCreatePayments && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={openDirectPaymentModal}
                          title="Encaisser directement en espèces sans forfait"
                        >
                          <CreditCard aria-hidden="true" />
                          Encaisser en espèces
                        </Button>
                      )}
                      <p className="mt-2 text-xs text-muted">
                        Ce patient n&apos;a pas de forfait actif.
                      </p>
                    </>
                  )}
                </div>
              </section>
            )}

          <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4">
            {session.status === "IN_PROGRESS" &&
            permissions.canCompleteSessions ? (
              <Button type="button" disabled={completing} onClick={complete}>
                {completing ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Check aria-hidden="true" />
                )}
                {completing ? "Terminaison…" : "Terminer la séance"}
              </Button>
            ) : session.status === "COMPLETED" ? (
              <p className="self-center text-sm text-muted">
                Séance terminée le {formatDateTime(session.endedAt)}
              </p>
            ) : (
              <span />
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              Fermer
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal: Déduire d'un forfait */}
      {deductModalOpen && (
        <Modal
          title="Déduire la séance d'un forfait"
          onClose={() => !deducting && setDeductModalOpen(false)}
        >
          <form onSubmit={submitDeduct} className="space-y-4">
            <ErrorBanner message={deductError} />
            <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Package className="size-4" aria-hidden="true" />
              </span>
              <p className="pt-1">
                Sélectionnez le forfait actif à déduire d&apos;une séance. Le
                solde du forfait sera mis à jour.
              </p>
            </div>

            {loadingPackages ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Chargement des forfaits…
              </div>
            ) : patientPackages.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line p-6 text-center">
                <Package
                  className="mx-auto mb-2 size-8 text-muted"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-fg">
                  Aucun forfait actif
                </p>
                <p className="mt-1 text-xs text-muted">
                  Ce patient ne possède aucun forfait actif. Utilisez le bouton
                  &ldquo;Encaisser en espèces&rdquo; à la place.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="deduct-pkg" required>
                  Forfait à débiter
                </RequiredLabel>
                <select
                  id="deduct-pkg"
                  className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg md:text-sm"
                  value={selectedPackageId}
                  onChange={(e) => setSelectedPackageId(e.target.value)}
                >
                  {patientPackages.map((pkg) => {
                    const remaining =
                      pkg.sessionsIncluded - pkg.sessionsConsumed;
                    return (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.package?.name || "Forfait sur mesure"} —{" "}
                        {remaining} séance{remaining !== 1 ? "s" : ""} restante
                        {remaining !== 1 ? "s" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={deducting}
                onClick={() => setDeductModalOpen(false)}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={deducting || loadingPackages || !selectedPackageId}
              >
                {deducting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Enregistrement…
                  </>
                ) : (
                  "Déduire la séance"
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: Encaisser en espèces */}
      {paymentModalOpen && (
        <Modal
          title="Encaissement direct (hors forfait)"
          onClose={() => !paying && setPaymentModalOpen(false)}
        >
          <form onSubmit={submitDirectPayment} className="space-y-4">
            <ErrorBanner message={paymentError} />
            <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CreditCard className="size-4" aria-hidden="true" />
              </span>
              <p className="pt-1">
                Enregistrez un règlement direct pour cette séance. La séance
                sera marquée comme non facturable.
              </p>
            </div>

            <div className="space-y-1.5">
              <RequiredLabel htmlFor="pay-direct-amount" required>
                Montant encaissé (DH)
              </RequiredLabel>
              <Input
                id="pay-direct-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pay-direct-notes" className="text-sm font-medium">
                Notes / Référence
              </label>
              <textarea
                id="pay-direct-notes"
                rows={2}
                className="w-full rounded-lg border border-line bg-surface p-3 text-base text-fg md:text-sm"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={paying}
                onClick={() => setPaymentModalOpen(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={paying}>
                {paying ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Enregistrement…
                  </>
                ) : (
                  "Encaisser"
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {noteDialog && (
        <SessionNoteDialog
          dialog={noteDialog}
          sessionId={sessionId}
          base={base}
          permissions={permissions}
          onClose={() => setNoteDialog(null)}
          onSaved={async () => {
            await reload();
            setNoteDialog(null);
          }}
        />
      )}
    </>
  );
}

function SessionNoteDialog({
  dialog,
  sessionId,
  base,
  permissions,
  onClose,
  onSaved,
}) {
  const [content, setContent] = useState(dialog.note?.content ?? "");
  const [visible, setVisible] = useState(
    dialog.note?.visibleToGuardian ?? false,
  );
  const [saving, setSaving] = useState(false);
  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      if (dialog.mode === "create")
        await apiRequest(`${base}/sessions/${sessionId}/notes`, {
          method: "POST",
          body: JSON.stringify({ content, visibleToGuardian: visible }),
        });
      else
        await apiRequest(
          `${base}/sessions/${sessionId}/notes/${dialog.note.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({ content, visibleToGuardian: visible }),
          },
        );
      notifyToast("La note a été enregistrée.");
      onSaved();
    } catch (e) {
      notifyToast(e.message, "error");
    } finally {
      setSaving(false);
    }
  }
  async function remove() {
    setSaving(true);
    try {
      await apiRequest(
        `${base}/sessions/${sessionId}/notes/${dialog.note.id}`,
        { method: "DELETE" },
      );
      notifyToast("La note a été supprimée.");
      onSaved();
    } catch (e) {
      notifyToast(e.message, "error");
    } finally {
      setSaving(false);
    }
  }
  if (dialog.mode === "delete")
    return (
      <ConfirmDialog
        title="Supprimer la note"
        description="Confirmez-vous la suppression de cette note ?"
        confirmLabel="Supprimer"
        variant="destructive"
        isLoading={saving}
        onCancel={onClose}
        onConfirm={remove}
      />
    );
  return (
    <Modal
      title={dialog.mode === "create" ? "Ajouter une note" : "Modifier la note"}
      onClose={() => !saving && onClose()}
    >
      <form className="space-y-4" onSubmit={save}>
        <Field label="Contenu">
          <textarea
            className="min-h-32 w-full rounded-lg border border-line bg-surface p-3"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            required
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={visible}
            onChange={(event) => setVisible(event.target.checked)}
          />
          Visible par le tuteur
        </label>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Check aria-hidden="true" />
            )}
            {saving ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
