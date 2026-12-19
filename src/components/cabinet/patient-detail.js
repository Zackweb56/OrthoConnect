"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Pencil,
  Upload,
  Trash2,
  Plus,
  LoaderCircle,
  ClipboardCheck,
  ClipboardList,
  Info,
  Target,
  CalendarDays,
  BadgeCheck,
  FileText,
  AlignLeft,
  MessageSquareText,
  Coins,
  Package,
  Receipt,
  CreditCard,
  Eye,
  SlidersHorizontal,
  Pause,
  Library,
  UserPlus,
  Copy,
  Check,
  MessageCircle,
  Phone,
  Users,
  MapPin,
  Wallet,
  ChartNoAxesColumnIncreasing,
  History,
  Mail,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  CircleX,
  CircleCheck,
  Clock,
  Ban,
  Repeat,
  StickyNote,
} from "lucide-react";
import {
  formatDH,
  packageStatuses,
  packagePaymentStatuses,
  paymentMethods,
  PackageLedgerModal,
} from "@/components/cabinet/billing-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import {
  FieldError,
  getFieldError,
  RequiredLabel,
} from "@/components/shared/form-fields";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPatientAge } from "@/lib/patient-format";
import { PatientAppointmentTabs } from "@/components/cabinet/patient-appointments";
import { PatientInfoAlert } from "@/components/cabinet/patient-info-alert";
import { flattenActivities, findActivity } from "@/lib/activities-library";
import { SearchableSelect } from "@/components/shared/form-fields";

function getPackageRemainingBalance(patientPackage) {
  const totalPaid = (patientPackage.payments || []).reduce(
    (sum, payment) => sum + Number(payment.amount || 0),
    0,
  );
  return Math.max(0, Number(patientPackage.agreedPrice) - totalPaid);
}

function formatShortDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function formatWeekdayDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const text = date.toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const rowTileTones = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-fg",
  danger: "bg-danger/15 text-danger",
  indigo: "bg-indigo-soft text-indigo",
  teal: "bg-teal-soft text-fg",
  info: "bg-info/10 text-fg",
  coral: "bg-coral-soft text-fg",
  plum: "bg-plum-soft text-fg",
  steel: "bg-steel-soft text-fg",
  olive: "bg-olive-soft text-fg",
  muted: "bg-surface-soft text-muted",
};

const rowClass =
  "flex flex-col gap-3 rounded-xl border border-line bg-surface p-3.5 transition-all hover:border-line-strong hover:shadow-sm sm:p-4 lg:flex-row lg:items-center lg:gap-4";

const assessmentTones = {
  DRAFT: "steel",
  IN_PROGRESS: "indigo",
  AWAITING_INFORMATION: "info",
  ANALYSIS: "indigo",
  FINALIZED: "success",
  CANCELLED: "coral",
};

const planTones = {
  DRAFT: "steel",
  ACTIVE: "teal",
  PAUSED: "info",
  COMPLETED: "olive",
  CANCELLED: "coral",
};

function RowTile({ icon: Icon, tone = "primary" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-12 shrink-0 place-items-center rounded-xl sm:size-14 ${rowTileTones[tone]}`}
    >
      <Icon className="size-5 sm:size-6" />
    </span>
  );
}

function MetaItem({ icon: Icon, children, className = "", title }) {
  return (
    <span
      title={title}
      className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0 text-muted" />
      {children}
    </span>
  );
}

function SubscriptionLoading({ label }) {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 py-8 text-sm text-muted"
    >
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </div>
  );
}

const overviewActivityStyles = {
  session: { icon: CircleCheck, className: "bg-teal-soft text-fg" },
  payment: { icon: CreditCard, className: "bg-success/15 text-success" },
  assessment: { icon: ClipboardCheck, className: "bg-indigo-soft text-indigo" },
  activity: { icon: CalendarDays, className: "bg-plum-soft text-fg" },
};

const portalBadges = {
  ACTIVE: {
    label: "Portail activé",
    icon: CircleCheck,
    className: "bg-success/15 text-success",
  },
  INVITED: {
    label: "Invitation envoyée",
    icon: Clock,
    className: "bg-info/10 text-fg",
  },
  DISABLED: {
    label: "Portail désactivé",
    icon: Ban,
    className: "bg-coral-soft text-fg",
  },
  NONE: {
    label: "Portail non activé",
    icon: CircleX,
    className: "bg-coral-soft text-fg",
  },
};

const emptyMedicalProfile = {
  medicalHistory: "",
  surgicalHistory: "",
  familyHistory: "",
  developmentHistory: "",
  currentMedications: "",
  allergies: "",
  referralSource: "",
  referringDoctor: "",
  freeTextNotes: "",
};

const documentKinds = {
  MEDICAL_REPORT: "Rapport médical",
  SCHOOL_REPORT: "Rapport scolaire",
  AUDIOGRAM: "Audiogramme",
  IMAGING: "Imagerie",
  CONSENT: "Consentement",
  OTHER: "Autre",
};

const medicalFieldLabels = {
  medicalHistory: "Antécédents médicaux",
  surgicalHistory: "Antécédents chirurgicaux",
  familyHistory: "Antécédents familiaux",
  developmentHistory: "Historique du développement",
  currentMedications: "Médicaments actuels",
  allergies: "Allergies",
  referralSource: "Origine de l’orientation",
  referringDoctor: "Médecin référent",
  freeTextNotes: "Notes complémentaires",
};

const patientStatuses = {
  ACTIVE: { label: "Actif", variant: "success" },
  INACTIVE: { label: "Inactif", variant: "warning" },
  ARCHIVED: { label: "Archivé", variant: "secondary" },
};

const tabs = [
  { id: "overview", label: "Aperçu" },
  { id: "medical", label: "Dossier médical" },
  { id: "documents", label: "Documents" },
  { id: "assessments", label: "Bilans" },
  { id: "appointments", label: "Rendez-vous" },
  { id: "sessions", label: "Séances" },
  { id: "plans", label: "Plans thérapeutiques" },
  { id: "activities", label: "Activités" },
  { id: "payments", label: "Packages & Paiements" },
];

const assessmentStatuses = {
  DRAFT: { label: "Brouillon", variant: "secondary" },
  IN_PROGRESS: { label: "En cours", variant: "indigo" },
  AWAITING_INFORMATION: {
    label: "En attente d’informations",
    variant: "info",
  },
  ANALYSIS: { label: "En analyse", variant: "indigo" },
  FINALIZED: { label: "Finalisé", variant: "success" },
  CANCELLED: { label: "Annulé", variant: "coral" },
};

const therapyPlanStatuses = {
  DRAFT: {
    label: "Brouillon",
    variant: "secondary",
    description:
      "Brouillon : Le plan est en cours de préparation et la prise en charge n’a pas encore démarré.",
  },
  ACTIVE: {
    label: "Actif",
    variant: "teal",
    description:
      "Actif : La prise en charge thérapeutique est actuellement en cours selon ce plan.",
  },
  PAUSED: {
    label: "En pause",
    variant: "info",
    description:
      "En pause : Le suivi est temporairement suspendu (ex. vacances ou indisponibilité).",
  },
  COMPLETED: {
    label: "Terminé",
    variant: "olive",
    description:
      "Terminé : Les objectifs prévus dans ce plan thérapeutique ont été achevés.",
  },
  CANCELLED: {
    label: "Annulé",
    variant: "coral",
    description: "Annulé : Le plan a été interrompu avant son terme.",
  },
};

export function PatientDetail({ clinicSlug, patientId, permissions }) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const [patient, setPatient] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tabs.some((item) => item.id === tab)) return tab;
    }
    return "overview";
  });
  const patientTabsRef = useRef(null);
  const [patientTabsScroll, setPatientTabsScroll] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [documentsRefresh, setDocumentsRefresh] = useState(0);
  const [documentError, setDocumentError] = useState("");
  const [editMode, setEditMode] = useState(null);
  const [form, setForm] = useState({});
  const [medicalProfile, setMedicalProfile] = useState(emptyMedicalProfile);
  const [documentForm, setDocumentForm] = useState({
    kind: "OTHER",
    file: null,
    visibleToGuardian: false,
    notes: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [pendingDocumentDelete, setPendingDocumentDelete] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [assessments, setAssessments] = useState([]);
  const [assessmentsLoading, setAssessmentsLoading] = useState(true);
  const [assessmentsError, setAssessmentsError] = useState("");
  const [assessmentRefresh, setAssessmentRefresh] = useState(0);
  const [therapyPlans, setTherapyPlans] = useState([]);
  const [therapyPlansLoading, setTherapyPlansLoading] = useState(true);
  const [therapyPlansError, setTherapyPlansError] = useState("");
  const [therapyPlansRefresh, setTherapyPlansRefresh] = useState(0);
  const [createTherapyPlanOpen, setCreateTherapyPlanOpen] = useState(false);
  const [activityAssignments, setActivityAssignments] = useState([]);
  const [activityAssignmentsLoading, setActivityAssignmentsLoading] =
    useState(true);
  const [activityAssignmentsError, setActivityAssignmentsError] = useState("");
  const [activityAssignmentsRefresh, setActivityAssignmentsRefresh] =
    useState(0);
  const [activityHistorySection, setActivityHistorySection] =
    useState("active");
  const [assignActivityOpen, setAssignActivityOpen] = useState(false);
  const [activityToLog, setActivityToLog] = useState(null);
  const [assignmentForm, setAssignmentForm] = useState({
    activityKey: "",
    therapyGoalId: "",
    repetitions: "",
    dueDate: "",
    specificNotes: "",
  });
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [attemptForm, setAttemptForm] = useState({
    status: "SUCCESS",
    notes: "",
  });
  const [attemptSaving, setAttemptSaving] = useState(false);
  const [therapyPlanForm, setTherapyPlanForm] = useState({
    title: "",
    status: "DRAFT",
    startDate: "",
    endDate: "",
    summary: "",
    assessmentId: "",
  });

  const [patientPackages, setPatientPackages] = useState([]);
  const [patientPackagesLoading, setPatientPackagesLoading] = useState(true);
  const [patientPackagesError, setPatientPackagesError] = useState("");
  const [patientPackagesRefresh, setPatientPackagesRefresh] = useState(0);

  const [patientPayments, setPatientPayments] = useState([]);
  const [patientPaymentsLoading, setPatientPaymentsLoading] = useState(true);
  const [patientPaymentsError, setPatientPaymentsError] = useState("");
  const [patientPaymentsRefresh, setPatientPaymentsRefresh] = useState(0);

  const [catalogPackages, setCatalogPackages] = useState([]);

  const [sellPackageOpen, setSellPackageOpen] = useState(false);
  const [sellPackageForm, setSellPackageForm] = useState({
    packageId: "",
    sessionsIncluded: "10",
    agreedPrice: "2000",
    discountAmount: "",
    expiresAt: "",
    notes: "",
    withInitialPayment: false,
    initialPaymentAmount: "",
    initialPaymentMethod: "CASH",
  });
  const [sellPackageSaving, setSellPackageSaving] = useState(false);
  const [sellPackageError, setSellPackageError] = useState("");

  const [editingPatientPackage, setEditingPatientPackage] = useState(null);
  const [patientPackageEditForm, setPatientPackageEditForm] = useState({
    sessionsIncluded: "",
    agreedPrice: "",
    discountAmount: "",
    expiresAt: "",
  });
  const [patientPackageEditSaving, setPatientPackageEditSaving] =
    useState(false);
  const [patientPackageEditError, setPatientPackageEditError] = useState("");

  const [adjustingPatientPackage, setAdjustingPatientPackage] = useState(null);
  const [packageAdjustmentForm, setPackageAdjustmentForm] = useState({
    sessionsToAdd: "1",
    notes: "",
  });
  const [packageAdjustmentSaving, setPackageAdjustmentSaving] = useState(false);
  const [packageAdjustmentError, setPackageAdjustmentError] = useState("");

  const [pendingDeletePatientPackage, setPendingDeletePatientPackage] =
    useState(null);
  const [pendingSuspendPatientPackage, setPendingSuspendPatientPackage] =
    useState(null);
  const [patientPackageActionSaving, setPatientPackageActionSaving] =
    useState(false);

  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [recordPaymentForm, setRecordPaymentForm] = useState({
    patientPackageId: "",
    amount: "",
    method: "CASH",
    paidAt: new Date().toISOString().slice(0, 10),
    notes: "",
  });
  const [recordPaymentSaving, setRecordPaymentSaving] = useState(false);
  const [recordPaymentError, setRecordPaymentError] = useState("");

  const [selectedLedgerPackage, setSelectedLedgerPackage] = useState(null);
  const [pendingDeletePayment, setPendingDeletePayment] = useState(null);
  const [deletingPayment, setDeletingPayment] = useState(false);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [inviteResult, setInviteResult] = useState(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [overviewAppointments, setOverviewAppointments] = useState([]);
  const [overviewSessions, setOverviewSessions] = useState([]);
  const [appointmentsRefresh, setAppointmentsRefresh] = useState(0);
  const [sessionsRefresh, setSessionsRefresh] = useState(0);
  const [appointmentsLoadResult, setAppointmentsLoadResult] = useState(null);
  const [sessionsLoadResult, setSessionsLoadResult] = useState(null);
  const appointmentsRequestKey = `${base}:${patientId}:${appointmentsRefresh}`;
  const sessionsRequestKey = `${base}:${patientId}:${sessionsRefresh}`;
  const overviewAppointmentsLoading =
    permissions.canViewAppointments &&
    appointmentsLoadResult?.requestKey !== appointmentsRequestKey;
  const overviewSessionsLoading =
    permissions.canViewSessions &&
    sessionsLoadResult?.requestKey !== sessionsRequestKey;
  const overviewAppointmentsError =
    appointmentsLoadResult?.requestKey === appointmentsRequestKey
      ? appointmentsLoadResult.error
      : "";
  const overviewSessionsError =
    sessionsLoadResult?.requestKey === sessionsRequestKey
      ? sessionsLoadResult.error
      : "";

  useEffect(() => {
    const scroller = patientTabsRef.current;
    if (!scroller) return undefined;

    const updateScrollIndicators = () => {
      const maxScrollLeft = Math.max(
        0,
        scroller.scrollWidth - scroller.clientWidth,
      );
      const nextState = {
        canScrollLeft: scroller.scrollLeft > 2,
        canScrollRight: maxScrollLeft - scroller.scrollLeft > 2,
      };
      setPatientTabsScroll((current) =>
        current.canScrollLeft === nextState.canScrollLeft &&
        current.canScrollRight === nextState.canScrollRight
          ? current
          : nextState,
      );
    };

    updateScrollIndicators();
    scroller.addEventListener("scroll", updateScrollIndicators, {
      passive: true,
    });
    window.addEventListener("resize", updateScrollIndicators);

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(updateScrollIndicators);
    resizeObserver?.observe(scroller);
    for (const tab of scroller.children) {
      resizeObserver?.observe(tab);
    }

    return () => {
      scroller.removeEventListener("scroll", updateScrollIndicators);
      window.removeEventListener("resize", updateScrollIndicators);
      resizeObserver?.disconnect();
    };
  }, [patient, permissions]);

  useEffect(() => {
    const activeTabButton = document.getElementById(`patient-tab-${activeTab}`);
    activeTabButton?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [activeTab, patient]);

  useEffect(() => {
    if (!permissions.canViewAppointments) return undefined;
    let active = true;
    async function loadAppointments() {
      try {
        const { appointments: loadedAppointments } = await apiRequest(
          `${base}/appointments?patientId=${encodeURIComponent(patientId)}&pageSize=50&from=1970-01-01T00:00:00.000Z&to=2100-01-01T00:00:00.000Z`,
        );
        if (active) {
          setOverviewAppointments(loadedAppointments || []);
          setAppointmentsLoadResult({
            requestKey: appointmentsRequestKey,
            error: "",
          });
        }
      } catch (requestError) {
        if (active) {
          setAppointmentsLoadResult({
            requestKey: appointmentsRequestKey,
            error: requestError.message,
          });
        }
      }
    }

    void loadAppointments();
    return () => {
      active = false;
    };
  }, [
    appointmentsRefresh,
    appointmentsRequestKey,
    base,
    patientId,
    permissions.canViewAppointments,
  ]);

  useEffect(() => {
    if (!permissions.canViewSessions) return undefined;
    let active = true;
    async function loadSessions() {
      try {
        const { sessions: loadedSessions } = await apiRequest(
          `${base}/sessions?patientId=${encodeURIComponent(patientId)}&pageSize=50`,
        );
        if (active) {
          setOverviewSessions(loadedSessions || []);
          setSessionsLoadResult({
            requestKey: sessionsRequestKey,
            error: "",
          });
        }
      } catch (requestError) {
        if (active) {
          setSessionsLoadResult({
            requestKey: sessionsRequestKey,
            error: requestError.message,
          });
        }
      }
    }

    void loadSessions();
    return () => {
      active = false;
    };
  }, [
    base,
    patientId,
    permissions.canViewSessions,
    sessionsRefresh,
    sessionsRequestKey,
  ]);

  useEffect(() => {
    let active = true;
    apiRequest(`${base}/patients/${patientId}`)
      .then(({ patient: loadedPatient }) => {
        if (!active) return;
        setPatient(loadedPatient);
        setMedicalProfile(
          Object.fromEntries(
            Object.keys(emptyMedicalProfile).map((field) => [
              field,
              loadedPatient.medicalProfile?.[field] ?? "",
            ]),
          ),
        );
        setError("");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [base, patientId, refresh]);

  useEffect(() => {
    if (!permissions.canViewDocuments) return undefined;
    let active = true;
    apiRequest(`${base}/patients/${patientId}/documents`)
      .then(({ documents: loadedDocuments }) => {
        if (active) {
          setDocuments(loadedDocuments);
          setDocumentError("");
        }
      })
      .catch((requestError) => {
        if (active) setDocumentError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [base, documentsRefresh, patientId, permissions.canViewDocuments]);

  useEffect(() => {
    if (!permissions.canViewAssessments) return undefined;
    let active = true;
    apiRequest(`${base}/assessments?patientId=${encodeURIComponent(patientId)}`)
      .then(({ assessments: loadedAssessments }) => {
        if (active) {
          setAssessments(loadedAssessments);
          setAssessmentsError("");
        }
      })
      .catch((requestError) => {
        if (active) setAssessmentsError(requestError.message);
      })
      .finally(() => {
        if (active) setAssessmentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [base, patientId, assessmentRefresh, permissions.canViewAssessments]);

  useEffect(() => {
    if (!permissions.canViewTherapyPlans) return undefined;
    let active = true;
    apiRequest(
      `${base}/therapy-plans?patientId=${encodeURIComponent(patientId)}`,
    )
      .then(({ therapyPlans: loadedPlans }) => {
        if (active) {
          setTherapyPlans(loadedPlans);
          setTherapyPlansError("");
        }
      })
      .catch((requestError) => {
        if (active) setTherapyPlansError(requestError.message);
      })
      .finally(() => {
        if (active) setTherapyPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, [base, patientId, permissions.canViewTherapyPlans, therapyPlansRefresh]);

  useEffect(() => {
    if (!permissions.canViewActivities) return undefined;
    let active = true;
    apiRequest(
      `${base}/activities/assignments?patientId=${encodeURIComponent(patientId)}`,
    )
      .then(({ assignments }) => {
        if (active) {
          setActivityAssignments(assignments);
          setActivityAssignmentsError("");
        }
      })
      .catch((requestError) => {
        if (active) setActivityAssignmentsError(requestError.message);
      })
      .finally(() => {
        if (active) setActivityAssignmentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    base,
    patientId,
    permissions.canViewActivities,
    activityAssignmentsRefresh,
  ]);

  useEffect(() => {
    if (!permissions.canViewPatientPackages) return undefined;
    let active = true;
    apiRequest(
      `${base}/billing/patient-packages?patientId=${encodeURIComponent(patientId)}`,
    )
      .then(({ patientPackages: loadedPackages }) => {
        if (active) {
          setPatientPackages(loadedPackages);
          setPatientPackagesError("");
        }
      })
      .catch((requestError) => {
        if (active) setPatientPackagesError(requestError.message);
      })
      .finally(() => {
        if (active) setPatientPackagesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    base,
    patientId,
    permissions.canViewPatientPackages,
    patientPackagesRefresh,
  ]);

  useEffect(() => {
    if (!permissions.canViewPayments) return undefined;
    let active = true;
    apiRequest(
      `${base}/billing/payments?patientId=${encodeURIComponent(patientId)}`,
    )
      .then(({ payments: loadedPayments }) => {
        if (active) {
          setPatientPayments(loadedPayments);
          setPatientPaymentsError("");
        }
      })
      .catch((requestError) => {
        if (active) setPatientPaymentsError(requestError.message);
      })
      .finally(() => {
        if (active) setPatientPaymentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [base, patientId, permissions.canViewPayments, patientPaymentsRefresh]);

  useEffect(() => {
    if (!permissions.canCreatePatientPackages) return undefined;
    let active = true;
    apiRequest(`${base}/billing/packages?activeOnly=true`)
      .then(({ packages: loadedCatalog }) => {
        if (active) {
          setCatalogPackages(loadedCatalog);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [base, permissions.canCreatePatientPackages]);

  function reloadPatient() {
    setIsLoading(true);
    setRefresh((value) => value + 1);
  }

  function openAssignActivity(preselectedGoalId = "") {
    setAssignmentForm({
      activityKey: "",
      therapyGoalId: preselectedGoalId,
      repetitions: "",
      dueDate: "",
      specificNotes: "",
    });
    setAssignActivityOpen(true);
  }

  async function submitAssignment(event) {
    event.preventDefault();
    if (!assignmentForm.activityKey) return;
    const activity = findActivity(assignmentForm.activityKey);
    setAssignmentSaving(true);
    try {
      await apiRequest(`${base}/activities/assignments`, {
        method: "POST",
        body: JSON.stringify({
          patientId,
          activityKey: assignmentForm.activityKey,
          therapyGoalId: assignmentForm.therapyGoalId || null,
          repetitions:
            activity?.assignmentConfig?.askRepetitions &&
            assignmentForm.repetitions
              ? Number(assignmentForm.repetitions)
              : null,
          dueDate: assignmentForm.dueDate || null,
          specificNotes: assignmentForm.specificNotes || null,
        }),
      });
      setAssignActivityOpen(false);
      setActivityAssignmentsRefresh((value) => value + 1);
      notifyToast("Activité assignée au patient.");
    } catch (requestError) {
      setActivityAssignmentsError(requestError.message);
    } finally {
      setAssignmentSaving(false);
    }
  }

  async function submitAttempt(event) {
    event.preventDefault();
    if (!activityToLog) return;
    setAttemptSaving(true);
    try {
      await apiRequest(
        `${base}/activities/assignments/${encodeURIComponent(activityToLog.id)}/attempts`,
        {
          method: "POST",
          body: JSON.stringify({
            status: attemptForm.status,
            notes: attemptForm.notes || null,
          }),
        },
      );
      setActivityToLog(null);
      setAttemptForm({ status: "SUCCESS", notes: "" });
      setActivityAssignmentsRefresh((value) => value + 1);
      notifyToast("Tentative enregistrée.");
    } catch (requestError) {
      setActivityAssignmentsError(requestError.message);
    } finally {
      setAttemptSaving(false);
    }
  }

  async function cancelAssignment(assignment) {
    try {
      await apiRequest(
        `${base}/activities/assignments/${encodeURIComponent(assignment.id)}`,
        { method: "DELETE" },
      );
      setActivityAssignmentsRefresh((value) => value + 1);
      notifyToast("Activité annulée.");
    } catch (requestError) {
      setActivityAssignmentsError(requestError.message);
    }
  }

  function reloadDocuments() {
    setDocumentsRefresh((value) => value + 1);
  }

  function openPatientEdit() {
    setForm({
      firstName: patient.firstName,
      lastName: patient.lastName,
      gender: patient.gender ?? "",
      birthDate: patient.birthDate
        ? new Date(patient.birthDate).toISOString().slice(0, 10)
        : "",
      birthDateApprox: patient.birthDateApprox,
      status: patient.status,
      notes: patient.notes ?? "",
    });
    setFieldErrors({});
    setEditMode("patient");
  }

  function openGuardianEdit() {
    setForm({
      firstName: patient.guardian.firstName,
      lastName: patient.guardian.lastName,
      relationship: patient.guardian.relationship ?? "",
      phonePrimary: patient.guardian.phonePrimary,
      phoneSecondary: patient.guardian.phoneSecondary ?? "",
      email: patient.guardian.email ?? "",
      address: patient.guardian.address ?? "",
      notes: patient.guardian.notes ?? "",
    });
    setFieldErrors({});
    setEditMode("guardian");
  }

  async function openInviteGuardianModal() {
    setInviteModalOpen(true);
    setInviteLoading(true);
    setInviteError("");
    setInviteResult(null);
    setInviteCopied(false);
    try {
      const data = await apiRequest(
        `${base}/patients/${encodeURIComponent(patientId)}/invite-guardian`,
        { method: "POST" },
      );
      setInviteResult(data);
      setPatient((current) =>
        current
          ? {
              ...current,
              guardian: {
                ...current.guardian,
                auth: data.auth,
              },
            }
          : current,
      );
      notifyToast("Lien d’invitation généré avec succès.");
    } catch (requestError) {
      setInviteError(requestError.message);
    } finally {
      setInviteLoading(false);
    }
  }

  async function copyInviteUrl() {
    if (!inviteResult?.inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteResult.inviteUrl);
      setInviteCopied(true);
      notifyToast("Lien copié dans le presse-papiers.");
      window.setTimeout(() => setInviteCopied(false), 2500);
    } catch {
      notifyToast("Impossible de copier automatiquement le lien.", "error");
    }
  }

  function buildWhatsAppInviteUrl() {
    if (!inviteResult?.inviteUrl) return "#";
    const rawDigits = String(
      inviteResult.phone || patient?.guardian?.phonePrimary || "",
    ).replace(/[^\d]/g, "");
    const normalizedPhone =
      rawDigits.startsWith("0") && rawDigits.length === 10
        ? `212${rawDigits.slice(1)}`
        : rawDigits;
    const inviter =
      inviteResult.inviterName ||
      inviteResult.clinicName ||
      "Votre orthophoniste";
    const childFirstName =
      inviteResult.patientFirstName || patient?.firstName || "votre enfant";
    const message = `Bonjour, ${inviter} vous invite à suivre les progrès de ${childFirstName} sur OrthoConnect. Cliquez ici pour créer votre mot de passe : ${inviteResult.inviteUrl}`;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
  }

  function openDocumentEdit(document) {
    setForm({
      notes: document.notes ?? "",
      visibleToGuardian: document.visibleToGuardian,
    });
    setEditMode("document");
    setDocumentForm((current) => ({ ...current, editingDocument: document }));
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveRecord(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setFieldErrors({});
    try {
      if (editMode === "patient") {
        await apiRequest(`${base}/patients/${patientId}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...form,
            gender: form.gender || null,
            birthDate: form.birthDate || null,
          }),
        });
        notifyToast("Les informations du patient ont été mises à jour.");
      } else if (editMode === "guardian") {
        await apiRequest(`${base}/patients/${patientId}/guardian`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        notifyToast("Les informations du tuteur ont été mises à jour.");
      } else if (editMode === "assessment") {
        const { assessment } = await apiRequest(`${base}/assessments`, {
          method: "POST",
          body: JSON.stringify({
            patientId,
            title: form.title || null,
            motif: form.motif || null,
          }),
        });
        notifyToast("Le bilan a été créé.");
        setEditMode(null);
        setAssessmentRefresh((value) => value + 1);
        window.location.assign(
          `/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}/assessments/${encodeURIComponent(assessment.id)}`,
        );
        return;
      } else {
        await apiRequest(
          `${base}/patients/${patientId}/documents/${documentForm.editingDocument.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(form),
          },
        );
        notifyToast("Le document a été mis à jour.");
        reloadDocuments();
      }
      setEditMode(null);
      reloadPatient();
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.fieldErrors ?? {});
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  async function saveMedicalProfile(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const { medicalProfile: savedProfile } = await apiRequest(
        `${base}/patients/${patientId}/medical-profile`,
        {
          method: "PUT",
          body: JSON.stringify(medicalProfile),
        },
      );
      setPatient((current) => ({ ...current, medicalProfile: savedProfile }));
      notifyToast("Le dossier médical a été enregistré.");
      setEditMode(null);
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.fieldErrors ?? {});
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  async function uploadDocument(event) {
    event.preventDefault();
    setIsSaving(true);
    setDocumentError("");
    setFieldErrors({});
    const body = new FormData();
    body.set("kind", documentForm.kind);
    body.set("file", documentForm.file);
    body.set("visibleToGuardian", String(documentForm.visibleToGuardian));
    body.set("notes", documentForm.notes);
    try {
      await apiRequest(`${base}/patients/${patientId}/documents`, {
        method: "POST",
        body,
      });
      notifyToast("Le document a été téléversé.");
      setEditMode(null);
      setDocumentForm({
        kind: "OTHER",
        file: null,
        visibleToGuardian: false,
        notes: "",
      });
      reloadDocuments();
    } catch (requestError) {
      setDocumentError(requestError.message);
      setFieldErrors(requestError.fieldErrors ?? {});
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDeleteDocument() {
    if (!pendingDocumentDelete) return;
    setIsSaving(true);
    setDocumentError("");
    try {
      await apiRequest(
        `${base}/patients/${patientId}/documents/${pendingDocumentDelete.id}`,
        { method: "DELETE" },
      );
      notifyToast("Le document a été supprimé.");
      setPendingDocumentDelete(null);
      reloadDocuments();
    } catch (requestError) {
      setDocumentError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  async function createTherapyPlan(event) {
    event.preventDefault();
    setIsSaving(true);
    setTherapyPlansError("");
    try {
      await apiRequest(`${base}/therapy-plans`, {
        method: "POST",
        body: JSON.stringify({
          patientId,
          title: therapyPlanForm.title,
          status: therapyPlanForm.status,
          startDate: therapyPlanForm.startDate || null,
          endDate: therapyPlanForm.endDate || null,
          summary: therapyPlanForm.summary || null,
          assessmentId: therapyPlanForm.assessmentId || null,
        }),
      });
      notifyToast("Le plan thérapeutique a été créé.");
      setCreateTherapyPlanOpen(false);
      setTherapyPlansLoading(true);
      setTherapyPlanForm({
        title: "",
        status: "DRAFT",
        startDate: "",
        endDate: "",
        summary: "",
        assessmentId: "",
      });
      setTherapyPlansRefresh((value) => value + 1);
    } catch (requestError) {
      setTherapyPlansError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  function handleSelectCatalogTemplate(pkgId) {
    if (!pkgId) {
      setSellPackageForm((prev) => ({
        ...prev,
        packageId: "",
      }));
      return;
    }
    const selected = catalogPackages.find((p) => p.id === pkgId);
    if (selected) {
      let expDate = "";
      if (selected.validityDays) {
        const d = new Date();
        d.setDate(d.getDate() + selected.validityDays);
        expDate = d.toISOString().slice(0, 10);
      }
      setSellPackageForm((prev) => ({
        ...prev,
        packageId: selected.id,
        sessionsIncluded: String(selected.sessionCount),
        agreedPrice: String(selected.price),
        expiresAt: expDate,
        notes: selected.description || selected.name,
      }));
    }
  }

  async function submitSellPackage(event) {
    event.preventDefault();
    setSellPackageSaving(true);
    setSellPackageError("");
    try {
      await apiRequest(`${base}/billing/patient-packages`, {
        method: "POST",
        body: JSON.stringify({
          patientId,
          packageId: sellPackageForm.packageId || null,
          agreedPrice: Number(sellPackageForm.agreedPrice),
          discountAmount: sellPackageForm.discountAmount
            ? Number(sellPackageForm.discountAmount)
            : null,
          sessionsIncluded: Number(sellPackageForm.sessionsIncluded),
          expiresAt: sellPackageForm.expiresAt
            ? new Date(sellPackageForm.expiresAt).toISOString()
            : null,
          notes: sellPackageForm.notes || null,
          withInitialPayment: Boolean(sellPackageForm.withInitialPayment),
          initialPaymentAmount:
            sellPackageForm.withInitialPayment &&
            sellPackageForm.initialPaymentAmount
              ? Number(sellPackageForm.initialPaymentAmount)
              : undefined,
          initialPaymentMethod: sellPackageForm.withInitialPayment
            ? sellPackageForm.initialPaymentMethod
            : undefined,
        }),
      });
      notifyToast("Forfait souscrit avec succès.");
      setSellPackageOpen(false);
      setPatientPackagesRefresh((c) => c + 1);
      setPatientPaymentsRefresh((c) => c + 1);
      setSellPackageForm({
        packageId: "",
        sessionsIncluded: "10",
        agreedPrice: "2000",
        discountAmount: "",
        expiresAt: "",
        notes: "",
        withInitialPayment: false,
        initialPaymentAmount: "",
        initialPaymentMethod: "CASH",
      });
    } catch (requestError) {
      setSellPackageError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setSellPackageSaving(false);
    }
  }

  function openEditPatientPackage(pkg) {
    setPatientPackageEditError("");
    setPatientPackageEditForm({
      sessionsIncluded: String(pkg.sessionsIncluded),
      agreedPrice: String(pkg.agreedPrice),
      discountAmount:
        pkg.discountAmount != null ? String(pkg.discountAmount) : "",
      expiresAt: pkg.expiresAt
        ? new Date(pkg.expiresAt).toISOString().slice(0, 10)
        : "",
    });
    setEditingPatientPackage(pkg);
  }

  async function submitPatientPackageEdit(event) {
    event.preventDefault();
    if (!editingPatientPackage) return;
    setPatientPackageEditSaving(true);
    setPatientPackageEditError("");
    try {
      await apiRequest(
        `${base}/billing/patient-packages/${encodeURIComponent(editingPatientPackage.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            sessionsIncluded: Number(patientPackageEditForm.sessionsIncluded),
            agreedPrice: Number(patientPackageEditForm.agreedPrice),
            discountAmount: patientPackageEditForm.discountAmount
              ? Number(patientPackageEditForm.discountAmount)
              : null,
            expiresAt: patientPackageEditForm.expiresAt
              ? new Date(patientPackageEditForm.expiresAt).toISOString()
              : null,
          }),
        },
      );
      notifyToast("Le forfait a été modifié.");
      setEditingPatientPackage(null);
      setPatientPackagesRefresh((current) => current + 1);
    } catch (requestError) {
      setPatientPackageEditError(requestError.message);
    } finally {
      setPatientPackageEditSaving(false);
    }
  }

  function openPackageAdjustment(pkg) {
    setPackageAdjustmentError("");
    setPackageAdjustmentForm({ sessionsToAdd: "1", notes: "" });
    setAdjustingPatientPackage(pkg);
  }

  async function submitPackageAdjustment(event) {
    event.preventDefault();
    if (!adjustingPatientPackage) return;
    setPackageAdjustmentSaving(true);
    setPackageAdjustmentError("");
    try {
      await apiRequest(
        `${base}/billing/patient-packages/${encodeURIComponent(adjustingPatientPackage.id)}/transactions`,
        {
          method: "POST",
          body: JSON.stringify({
            type: "ADJUSTMENT",
            deltaSessions: Number(packageAdjustmentForm.sessionsToAdd),
            notes: packageAdjustmentForm.notes.trim(),
          }),
        },
      );
      notifyToast("Les séances ont été ajoutées au forfait.");
      setAdjustingPatientPackage(null);
      setPatientPackagesRefresh((current) => current + 1);
    } catch (requestError) {
      setPackageAdjustmentError(requestError.message);
    } finally {
      setPackageAdjustmentSaving(false);
    }
  }

  async function confirmDeletePatientPackage() {
    if (!pendingDeletePatientPackage) return;
    setPatientPackageActionSaving(true);
    try {
      await apiRequest(
        `${base}/billing/patient-packages/${encodeURIComponent(pendingDeletePatientPackage.id)}`,
        { method: "DELETE" },
      );
      notifyToast("Le forfait a été supprimé.");
      setPendingDeletePatientPackage(null);
      setPatientPackagesRefresh((current) => current + 1);
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setPatientPackageActionSaving(false);
    }
  }

  async function confirmSuspendPatientPackage() {
    if (!pendingSuspendPatientPackage) return;
    setPatientPackageActionSaving(true);
    try {
      await apiRequest(
        `${base}/billing/patient-packages/${encodeURIComponent(pendingSuspendPatientPackage.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "SUSPENDED" }),
        },
      );
      notifyToast("Le forfait a été suspendu.");
      setPendingSuspendPatientPackage(null);
      setPatientPackagesRefresh((current) => current + 1);
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setPatientPackageActionSaving(false);
    }
  }

  function openRecordPaymentModal(prefillPackage = null) {
    if (prefillPackage) {
      const remaining = getPackageRemainingBalance(prefillPackage);
      setRecordPaymentForm({
        patientPackageId: prefillPackage.id,
        amount: remaining > 0 ? String(remaining) : "",
        method: "CASH",
        paidAt: new Date().toISOString().slice(0, 10),
        notes: `Règlement pour ${prefillPackage.package?.name || "forfait"}`,
      });
    } else {
      setRecordPaymentForm({
        patientPackageId: "",
        amount: "",
        method: "CASH",
        paidAt: new Date().toISOString().slice(0, 10),
        notes: "",
      });
    }
    setRecordPaymentError("");
    setRecordPaymentOpen(true);
  }

  async function submitRecordPayment(event) {
    event.preventDefault();
    setRecordPaymentSaving(true);
    setRecordPaymentError("");
    try {
      await apiRequest(`${base}/billing/payments`, {
        method: "POST",
        body: JSON.stringify({
          patientId,
          patientPackageId: recordPaymentForm.patientPackageId || null,
          amount: Number(recordPaymentForm.amount),
          method: recordPaymentForm.method,
          paidAt: recordPaymentForm.paidAt
            ? new Date(recordPaymentForm.paidAt).toISOString()
            : new Date().toISOString(),
          notes: recordPaymentForm.notes || null,
        }),
      });
      notifyToast("Paiement enregistré avec succès.");
      setRecordPaymentOpen(false);
      setPatientPaymentsRefresh((c) => c + 1);
      setPatientPackagesRefresh((c) => c + 1);
    } catch (requestError) {
      setRecordPaymentError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setRecordPaymentSaving(false);
    }
  }

  async function confirmDeletePayment() {
    if (!pendingDeletePayment) return;
    setDeletingPayment(true);
    try {
      await apiRequest(`${base}/billing/payments/${pendingDeletePayment.id}`, {
        method: "DELETE",
      });
      notifyToast("Paiement supprimé.");
      setPendingDeletePayment(null);
      setPatientPaymentsRefresh((c) => c + 1);
      setPatientPackagesRefresh((c) => c + 1);
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setDeletingPayment(false);
    }
  }

  if (isLoading && !patient) return <LoadingState />;

  const visibleTabs = tabs.filter(
    ({ id }) =>
      (id !== "documents" || permissions.canViewDocuments) &&
      (id !== "appointments" || permissions.canViewAppointments) &&
      (id !== "sessions" || permissions.canViewSessions) &&
      (id !== "plans" || permissions.canViewTherapyPlans) &&
      (id !== "activities" || permissions.canViewActivities) &&
      (id !== "payments" ||
        permissions.canViewPatientPackages ||
        permissions.canViewPayments),
  );
  const status = patientStatuses[patient?.status] ?? {
    label: patient?.status ?? "—",
    variant: "secondary",
  };

  return (
    <section className="min-w-0 space-y-5 sm:space-y-6">
      {/* Compact mobile navigation, matching the patient-detail mobile design. */}
      <div className="flex items-center justify-between md:hidden">
        <Button
          asChild
          type="button"
          variant="outline"
          size="icon"
          className="size-11 rounded-full"
        >
          <Link
            href={`/${encodeURIComponent(clinicSlug)}/patients`}
            aria-label="Retour à la liste des patients"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
        </Button>
        <details className="group relative">
          <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-line bg-surface text-fg transition-colors hover:bg-surface-soft [&::-webkit-details-marker]:hidden">
            <MoreHorizontal aria-hidden="true" className="size-5" />
            <span className="sr-only">Plus d’actions</span>
          </summary>
          <div className="absolute end-0 top-12 z-30 min-w-48 rounded-xl border border-line bg-surface p-1.5 shadow-lg">
            <Link
              href={`/${encodeURIComponent(clinicSlug)}/patients`}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-surface-soft"
            >
              Retour aux patients
            </Link>
            {permissions.canUpdate && (
              <button
                type="button"
                onClick={openPatientEdit}
                className="block w-full rounded-lg px-3 py-2.5 text-start text-sm font-medium hover:bg-surface-soft"
              >
                Modifier le patient
              </button>
            )}
            {permissions.canUpdate && (
              <button
                type="button"
                onClick={openInviteGuardianModal}
                className="block w-full rounded-lg px-3 py-2.5 text-start text-sm font-medium hover:bg-surface-soft"
              >
                Inviter le tuteur
              </button>
            )}
          </div>
        </details>
      </div>

      {/* Desktop page heading */}
      <div className="hidden justify-end md:flex">
        <Button
          asChild
          type="button"
          variant="ghost"
          className="shrink-0 text-muted"
        >
          <Link href={`/${encodeURIComponent(clinicSlug)}/patients`}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            Retour aux patients
          </Link>
        </Button>
      </div>

      <ErrorBanner message={error} />

      {patient && (
        <>
          {/* Persistent patient identity header */}
          <section className="grid min-w-0 gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
              <Image
                src={
                  patient.gender === "MALE"
                    ? "/images/patients/male.jpeg?v=20261214"
                    : patient.gender === "FEMALE"
                      ? "/images/patients/female.jpeg?v=20261214"
                      : "/images/patients/neutral.jpeg?v=20261214"
                }
                alt={`Illustration de profil de ${patient.firstName} ${patient.lastName}`}
                width={72}
                height={72}
                className="size-14 shrink-0 rounded-full object-cover ring-2 ring-primary/10 sm:size-16"
                unoptimized
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="min-w-0 break-words text-lg font-semibold leading-tight text-fg sm:text-2xl">
                    {patient.firstName} {patient.lastName}
                  </h1>
                  <Badge variant={status.variant}>{status.label}</Badge>
                  <Badge variant="outline" className="font-mono">
                    {patient.patientCode}
                  </Badge>
                </div>
                <p className="mt-1.5 break-words text-sm leading-relaxed text-muted">
                  {patient.birthDate
                    ? `${formatPatientAge(patient.birthDate)}${patient.birthDateApprox ? " (approximatif)" : ""}`
                    : "Âge non renseigné"}
                  <span aria-hidden="true"> · </span>
                  {genderLabel(patient.gender)}
                  <span aria-hidden="true"> · </span>
                  {patient.birthDate
                    ? `né(e) le ${formatDate(patient.birthDate)}${patient.birthDateApprox ? " (date approximative)" : ""}`
                    : "Date de naissance non renseignée"}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              {permissions.canViewAppointments && (
                <Button
                  type="button"
                  className="min-h-11 w-full sm:w-auto"
                  onClick={() => setActiveTab("appointments")}
                >
                  <CalendarPlus aria-hidden="true" className="size-4" />
                  Nouveau RDV
                </Button>
              )}
              {permissions.canUpdate && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full sm:w-auto"
                  onClick={openPatientEdit}
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Modifier
                </Button>
              )}
            </div>
          </section>

          {/* All available sections remain reachable on small screens. */}
          <div className="flex min-w-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 shrink-0 rounded-full"
              aria-label="Faire défiler les sections vers la gauche"
              title="Afficher les sections précédentes du dossier patient"
              disabled={!patientTabsScroll.canScrollLeft}
              onClick={() =>
                patientTabsRef.current?.scrollBy({
                  left: -Math.max(
                    160,
                    (patientTabsRef.current?.clientWidth || 0) * 0.7,
                  ),
                  behavior: "smooth",
                })
              }
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Button>
            <div className="relative min-w-0 flex-1">
              <nav
                ref={patientTabsRef}
                aria-label="Sections du dossier patient"
                className="flex min-w-0 gap-2 overflow-x-auto px-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {visibleTabs.map((tab) => (
                  <button
                    key={tab.id}
                    id={`patient-tab-${tab.id}`}
                    data-patient-tab={tab.id}
                    type="button"
                    aria-current={activeTab === tab.id ? "page" : undefined}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-11 shrink-0 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      activeTab === tab.id
                        ? "border-primary bg-primary text-primary-fg"
                        : "border-transparent bg-surface text-fg hover:border-line hover:bg-surface-soft"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
              {patientTabsScroll.canScrollLeft && (
                <div
                  className="pointer-events-none absolute inset-y-0 start-0 w-5 bg-gradient-to-r from-bg to-transparent"
                  aria-hidden="true"
                />
              )}
              {patientTabsScroll.canScrollRight && (
                <div
                  className="pointer-events-none absolute inset-y-0 end-0 w-5 bg-gradient-to-l from-bg to-transparent"
                  aria-hidden="true"
                />
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 shrink-0 rounded-full"
              aria-label="Faire défiler les sections vers la droite"
              title="Afficher les sections suivantes du dossier patient"
              disabled={!patientTabsScroll.canScrollRight}
              onClick={() =>
                patientTabsRef.current?.scrollBy({
                  left: Math.max(
                    160,
                    (patientTabsRef.current?.clientWidth || 0) * 0.7,
                  ),
                  behavior: "smooth",
                })
              }
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>

          {activeTab === "overview" && (
            <div
              id="patient-panel-overview"
              role="tabpanel"
              aria-labelledby="patient-tab-overview"
              tabIndex={0}
            >
              <PatientOverview
                guardian={patient.guardian}
                appointments={overviewAppointments}
                sessions={overviewSessions}
                packages={patientPackages}
                payments={patientPayments}
                plans={therapyPlans}
                assessments={assessments}
                activityAssignments={activityAssignments}
                patientNotes={patient.notes}
                canUpdate={permissions.canUpdate}
                canViewAppointments={permissions.canViewAppointments}
                onEditGuardian={openGuardianEdit}
                onSelectTab={setActiveTab}
                onInviteGuardian={openInviteGuardianModal}
              />
            </div>
          )}

          {activeTab === "medical" && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2">
                    <ClipboardList
                      aria-hidden="true"
                      className="size-5 shrink-0 text-primary"
                    />
                    Dossier médical
                  </CardTitle>
                  <p className="mt-1 text-xs text-muted">
                    Antécédents, traitements et informations utiles au suivi
                    clinique.
                  </p>
                </div>
                {permissions.canUpdate && (
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0 self-end sm:self-auto"
                    onClick={() => {
                      setFieldErrors({});
                      setEditMode("medical");
                    }}
                  >
                    <Pencil aria-hidden="true" />
                    Modifier le dossier médical
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <DefinitionList
                  items={Object.entries(medicalFieldLabels).map(
                    ([field, label]) => [label, medicalProfile[field] || "—"],
                  )}
                />
              </CardContent>
            </Card>
          )}

          {activeTab === "documents" && permissions.canViewDocuments && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2">
                    <FileText
                      aria-hidden="true"
                      className="size-5 shrink-0 text-primary"
                    />
                    Documents
                  </CardTitle>
                  <p className="mt-1 text-xs text-muted">
                    Documents du dossier et visibilité pour le tuteur.
                  </p>
                </div>
                {permissions.canUploadDocuments && (
                  <Button
                    type="button"
                    className="self-end sm:self-auto"
                    disabled
                    title="Disponible prochainement"
                  >
                    <Upload aria-hidden="true" />
                    Téléverser un document
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <ErrorBanner message={documentError} />
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Nom du fichier</TableHead>
                        <TableHead>Taille</TableHead>
                        <TableHead>Visible par le tuteur</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {documents.length ? (
                        documents.map((document) => (
                          <TableRow key={document.id}>
                            <TableCell>
                              {documentKinds[document.kind] ?? document.kind}
                            </TableCell>
                            <TableCell>{document.fileName}</TableCell>
                            <TableCell>
                              {formatFileSize(document.sizeBytes)}
                            </TableCell>
                            <TableCell>
                              {document.visibleToGuardian ? "Oui" : "Non"}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {permissions.canUpdate && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openDocumentEdit(document)}
                                  >
                                    Modifier
                                  </Button>
                                )}
                                {permissions.canDeleteDocuments && (
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="destructive"
                                    aria-label={`Supprimer ${document.fileName}`}
                                    onClick={() =>
                                      setPendingDocumentDelete(document)
                                    }
                                  >
                                    <Trash2 aria-hidden="true" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="h-24 text-center text-muted"
                          >
                            Aucun document pour ce patient.
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "assessments" && (
            <div className="space-y-5">
              <PatientInfoAlert>
                Les bilans regroupent les séances d’évaluation, les tests, les
                observations cliniques et les conclusions du patient.
              </PatientInfoAlert>
              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ClipboardCheck
                        aria-hidden="true"
                        className="size-5 shrink-0 text-primary"
                      />
                      <span title="Nombre de bilans créés pour ce patient, quel que soit leur état d’avancement.">
                        Bilans ({assessments.length})
                      </span>
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted">
                      Évaluations, observations cliniques et conclusions du
                      patient.
                    </p>
                  </div>
                  {permissions.canCreateAssessments && (
                    <Button
                      type="button"
                      className="min-h-11 w-full sm:w-auto"
                      onClick={() => {
                        setForm({ title: "", motif: "" });
                        setEditMode("assessment");
                      }}
                    >
                      <Plus aria-hidden="true" />
                      Nouveau bilan
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <ErrorBanner message={assessmentsError} />
                  {assessmentsLoading ? (
                    <SubscriptionLoading label="Chargement des bilans…" />
                  ) : assessments.length ? (
                    <div className="space-y-2.5">
                      {assessments.map((assessment) => {
                        const st = assessmentStatuses[assessment.status];
                        return (
                          <article key={assessment.id} className={rowClass}>
                            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                              <RowTile
                                icon={ClipboardCheck}
                                tone={
                                  assessmentTones[assessment.status] ?? "muted"
                                }
                              />
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                                  <h3
                                    className="min-w-0 truncate font-semibold text-fg"
                                    title={`Nom du bilan : ${assessment.title || "Bilan sans titre"}. Ouvrez le bilan pour consulter les évaluations, observations et conclusions associées.`}
                                  >
                                    {assessment.title || "Bilan sans titre"}
                                  </h3>
                                  <Badge
                                    variant={st?.variant ?? "outline"}
                                    title={`État du bilan : ${st?.label ?? "Statut inconnu"}. Cet état indique où en est l’évaluation clinique.`}
                                  >
                                    {st?.label ?? "Statut inconnu"}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
                                  <MetaItem
                                    icon={CalendarDays}
                                    title="Date à laquelle le bilan a été démarré ou créé."
                                  >
                                    Créé le{" "}
                                    {formatDateTime(assessment.startedAt)}
                                  </MetaItem>
                                  {assessment.motif && (
                                    <MetaItem
                                      icon={AlignLeft}
                                      className="max-w-full sm:max-w-md"
                                    >
                                      <span
                                        className="truncate"
                                        title={`Motif de l’évaluation : ${assessment.motif}`}
                                      >
                                        {assessment.motif}
                                      </span>
                                    </MetaItem>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex border-t border-line pt-3 lg:shrink-0 lg:border-0 lg:pt-0">
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="min-h-10 w-full sm:w-auto lg:min-h-9"
                                title="Ouvrir ce bilan pour consulter ses sections, résultats et conclusions."
                              >
                                <Link
                                  href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}/assessments/${encodeURIComponent(assessment.id)}`}
                                >
                                  Ouvrir le bilan
                                </Link>
                              </Button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
                      <ClipboardCheck
                        className="mb-3 size-10 text-muted"
                        aria-hidden="true"
                      />
                      <h3 className="font-semibold text-fg">
                        Aucun bilan pour ce patient
                      </h3>
                      <p className="mt-1 max-w-md text-sm text-muted">
                        Créez un bilan pour structurer les évaluations,
                        observations et conclusions cliniques du patient.
                      </p>
                      {permissions.canCreateAssessments && (
                        <Button
                          type="button"
                          className="mt-4"
                          onClick={() => {
                            setForm({ title: "", motif: "" });
                            setEditMode("assessment");
                          }}
                        >
                          <Plus aria-hidden="true" />
                          Nouveau bilan
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "plans" && permissions.canViewTherapyPlans && (
            <div className="space-y-5">
              <PatientInfoAlert>
                Les plans thérapeutiques traduisent les constats du bilan en
                objectifs et en étapes de prise en charge.
              </PatientInfoAlert>
              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Target
                        aria-hidden="true"
                        className="size-5 shrink-0 text-primary"
                      />
                      <span title="Nombre de plans thérapeutiques enregistrés pour ce patient.">
                        Plans thérapeutiques ({therapyPlans.length})
                      </span>
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted">
                      Objectifs thérapeutiques et étapes de prise en charge.
                    </p>
                  </div>
                  {permissions.canCreateTherapyPlans && (
                    <Button
                      type="button"
                      className="min-h-11 w-full sm:w-auto"
                      onClick={() => setCreateTherapyPlanOpen(true)}
                    >
                      <Plus aria-hidden="true" />
                      Nouveau plan
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <ErrorBanner message={therapyPlansError} />
                  {therapyPlansLoading ? (
                    <SubscriptionLoading label="Chargement des plans thérapeutiques…" />
                  ) : therapyPlans.length ? (
                    <div className="space-y-2.5">
                      {therapyPlans.map((plan) => {
                        const planStatus = therapyPlanStatuses[plan.status] ?? {
                          label: "Statut inconnu",
                          variant: "secondary",
                        };
                        const goalsCount = plan.goals?.length ?? 0;
                        return (
                          <article key={plan.id} className={rowClass}>
                            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                              <RowTile
                                icon={Target}
                                tone={planTones[plan.status] ?? "muted"}
                              />
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                                  <h3
                                    className="min-w-0 truncate font-semibold text-fg"
                                    title={`Plan thérapeutique : ${plan.title}. Ouvrez le plan pour consulter ses objectifs et son suivi.`}
                                  >
                                    {plan.title}
                                  </h3>
                                  <Badge
                                    variant={planStatus.variant}
                                    title={planStatus.description}
                                  >
                                    {planStatus.label}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
                                  <Tooltip
                                    content={`Période prévue du plan thérapeutique : du ${formatDate(plan.startDate)} au ${formatDate(plan.endDate)}`}
                                  >
                                    <span>
                                      <MetaItem icon={CalendarDays}>
                                        {formatDate(plan.startDate)} –{" "}
                                        {formatDate(plan.endDate)}
                                      </MetaItem>
                                    </span>
                                  </Tooltip>
                                  <MetaItem
                                    icon={Target}
                                    title="Nombre d’objectifs thérapeutiques définis dans ce plan."
                                  >
                                    {goalsCount} objectif
                                    {goalsCount === 1 ? "" : "s"}
                                  </MetaItem>
                                  {plan.changeReason && (
                                    <Tooltip content="Motif enregistré lors de la dernière mise à jour du statut de ce plan">
                                      <span className="min-w-0 max-w-full">
                                        <MetaItem
                                          icon={MessageSquareText}
                                          className="italic"
                                          title="Motif renseigné lors de la dernière modification de l’état du plan."
                                        >
                                          <span className="truncate">
                                            {plan.changeReason}
                                          </span>
                                        </MetaItem>
                                      </span>
                                    </Tooltip>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex border-t border-line pt-3 lg:shrink-0 lg:border-0 lg:pt-0">
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="min-h-10 w-full sm:w-auto lg:min-h-9"
                                title="Ouvrir le plan pour consulter ses objectifs, ses dates et son historique."
                              >
                                <Link
                                  href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}/therapy-plans/${encodeURIComponent(plan.id)}`}
                                >
                                  Ouvrir le plan
                                </Link>
                              </Button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
                      <Target
                        className="mb-3 size-10 text-muted"
                        aria-hidden="true"
                      />
                      <h3 className="font-semibold text-fg">
                        Aucun plan thérapeutique
                      </h3>
                      <p className="mt-1 max-w-md text-sm text-muted">
                        Créez un plan pour organiser les objectifs et le suivi
                        de la prise en charge.
                      </p>
                      {permissions.canCreateTherapyPlans && (
                        <Button
                          type="button"
                          className="mt-4"
                          onClick={() => setCreateTherapyPlanOpen(true)}
                        >
                          <Plus aria-hidden="true" />
                          Nouveau plan
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "activities" &&
            permissions.canViewActivities &&
            (() => {
              const statusLabels = {
                COMPLETED: {
                  label: "Terminée",
                  variant: "success",
                  tone: "success",
                },
                CANCELLED: {
                  label: "Annulée",
                  variant: "coral",
                  tone: "coral",
                },
                EXPIRED: {
                  label: "Expirée",
                  variant: "info",
                  tone: "info",
                },
                ASSIGNED: {
                  label: "Assignée",
                  variant: "plum",
                  tone: "plum",
                },
              };
              const activeList = activityAssignments.filter(
                (a) => a.status === "ASSIGNED",
              );
              const historyList = activityAssignments.filter((a) =>
                ["COMPLETED", "CANCELLED", "EXPIRED"].includes(a.status),
              );
              const visibleList =
                activityHistorySection === "active" ? activeList : historyList;
              const isActiveSection = activityHistorySection === "active";

              return (
                <div className="space-y-5">
                  <PatientInfoAlert>
                    Gérez les activités assignées à ce patient, suivez ses
                    progrès et consultez leur historique.
                  </PatientInfoAlert>
                  <Card>
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Library
                            aria-hidden="true"
                            className="size-5 shrink-0 text-primary"
                          />
                          <span title="Nombre total d’activités assignées à ce patient, en cours ou dans l’historique.">
                            Activités ({activityAssignments.length})
                          </span>
                        </CardTitle>
                        <p className="mt-1 text-xs text-muted">
                          Suivez les exercices assignés et les progrès du
                          patient.
                        </p>
                      </div>
                      {permissions.canAssignActivities && (
                        <Button
                          type="button"
                          className="min-h-11 w-full sm:w-auto"
                          onClick={() => openAssignActivity()}
                        >
                          <Plus aria-hidden="true" />
                          Assigner une activité
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {activityAssignmentsError && (
                        <ErrorBanner message={activityAssignmentsError} />
                      )}

                      <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-soft p-1">
                        {[
                          ["active", "En cours", activeList.length],
                          ["history", "Historique", historyList.length],
                        ].map(([id, label, n]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setActivityHistorySection(id)}
                            aria-pressed={activityHistorySection === id}
                            title={
                              id === "active"
                                ? "Afficher les activités encore assignées au patient, y compris celles dont l’échéance approche ou est dépassée."
                                : "Afficher les activités terminées, annulées ou expirées ainsi que les tentatives enregistrées."
                            }
                            className={`min-h-9 shrink-0 rounded-lg px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                              activityHistorySection === id
                                ? "bg-primary text-primary-fg shadow-sm"
                                : "text-muted hover:text-fg"
                            }`}
                          >
                            {label}{" "}
                            <span className="tabular-nums opacity-80">
                              ({n})
                            </span>
                          </button>
                        ))}
                      </div>

                      {activityAssignmentsLoading ? (
                        <LoadingState label="Chargement des activités…" />
                      ) : visibleList.length ? (
                        <div className="space-y-2.5">
                          {visibleList.map((assignment) => {
                            const activity = findActivity(
                              assignment.activityKey,
                            );
                            const st = statusLabels[assignment.status] ?? {
                              label: assignment.status,
                              variant: "secondary",
                              tone: "muted",
                            };
                            const overdue =
                              assignment.dueDate &&
                              new Date(assignment.dueDate) < new Date();
                            return (
                              <article
                                key={assignment.id}
                                className={`${rowClass} lg:flex-wrap`}
                              >
                                <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                                  <RowTile
                                    icon={Library}
                                    tone={
                                      isActiveSection
                                        ? overdue
                                          ? "info"
                                          : "plum"
                                        : st.tone
                                    }
                                  />
                                  <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                                      <h3
                                        className="min-w-0 truncate font-semibold text-fg"
                                        title={`Activité : ${activity?.title_fr ?? assignment.activityKey}. Consultez les détails pour voir les consignes et le suivi.`}
                                      >
                                        {activity?.title_fr ??
                                          assignment.activityKey}
                                      </h3>
                                      {isActiveSection ? (
                                        overdue && (
                                          <Badge
                                            variant="info"
                                            title="La date d’échéance de cette activité est dépassée et elle reste à terminer."
                                          >
                                            En retard
                                          </Badge>
                                        )
                                      ) : (
                                        <Tooltip
                                          content={
                                            st.label === "Terminée"
                                              ? "L’activité a été terminée."
                                              : st.label === "Annulée"
                                                ? "L’affectation a été annulée."
                                                : "La date d’échéance est dépassée."
                                          }
                                        >
                                          <Badge
                                            tabIndex={0}
                                            variant={st.variant}
                                          >
                                            {st.label}
                                          </Badge>
                                        </Tooltip>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
                                      <MetaItem
                                        icon={CalendarDays}
                                        className={
                                          overdue && isActiveSection
                                            ? "text-danger"
                                            : ""
                                        }
                                        title={
                                          assignment.dueDate
                                            ? overdue && isActiveSection
                                              ? "Date limite dépassée : l’activité n’est pas encore terminée."
                                              : "Date limite à laquelle l’activité devrait être réalisée."
                                            : "Aucune date limite n’a été définie pour cette activité."
                                        }
                                      >
                                        {assignment.dueDate
                                          ? `Échéance : ${formatDate(assignment.dueDate)}`
                                          : "Sans échéance"}
                                      </MetaItem>
                                      {assignment.repetitions > 0 && (
                                        <MetaItem
                                          icon={Repeat}
                                          title="Nombre de répétitions de l’exercice demandé au patient."
                                        >
                                          {assignment.repetitions} répétition
                                          {assignment.repetitions > 1
                                            ? "s"
                                            : ""}
                                        </MetaItem>
                                      )}
                                      {assignment.specificNotes && (
                                        <MetaItem
                                          icon={StickyNote}
                                          className="max-w-full sm:max-w-md"
                                        >
                                          <span
                                            className="truncate"
                                            title={`Consigne ou précision ajoutée à cette activité : ${assignment.specificNotes}`}
                                          >
                                            {assignment.specificNotes}
                                          </span>
                                        </MetaItem>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {isActiveSection && (
                                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 lg:shrink-0 lg:justify-end lg:border-0 lg:pt-0">
                                    {permissions.canCreateActivityAttempts && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        className="min-h-10 lg:min-h-9"
                                        onClick={() => {
                                          setActivityToLog(assignment);
                                          setAttemptForm({
                                            status: "SUCCESS",
                                            notes: "",
                                          });
                                        }}
                                        title="Ajouter au suivi une tentative réalisée par le patient pour cette activité."
                                      >
                                        Enregistrer une tentative
                                      </Button>
                                    )}
                                    {permissions.canAssignActivities && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        className="min-h-10 lg:min-h-9"
                                        onClick={() =>
                                          cancelAssignment(assignment)
                                        }
                                        title="Annuler l’activité assignée. Elle restera visible dans l’historique."
                                      >
                                        Annuler
                                      </Button>
                                    )}
                                  </div>
                                )}

                                {!isActiveSection &&
                                  assignment.attempts?.length > 0 && (
                                    <div className="w-full space-y-1.5 border-t border-line pt-3">
                                      {assignment.attempts.map((attempt) => (
                                        <div
                                          key={attempt.id}
                                          className="flex flex-col gap-0.5 rounded-lg bg-surface-soft px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                                        >
                                          <span className="shrink-0">
                                            <strong
                                              title="Résultat de cette tentative : réussite complète, partielle ou échec."
                                              className={
                                                attempt.status === "SUCCESS"
                                                  ? "text-success"
                                                  : attempt.status ===
                                                      "PARTIAL_SUCCESS"
                                                    ? "text-fg"
                                                    : "text-danger"
                                              }
                                            >
                                              {attempt.status === "SUCCESS"
                                                ? "Réussite"
                                                : attempt.status ===
                                                    "PARTIAL_SUCCESS"
                                                  ? "Réussite partielle"
                                                  : "Échec"}
                                            </strong>
                                            <span
                                              className="text-muted"
                                              title="Date et heure auxquelles la tentative a été enregistrée."
                                            >
                                              {" "}
                                              ·{" "}
                                              {formatDateTime(
                                                attempt.completedAt,
                                              )}
                                            </span>
                                          </span>
                                          {attempt.notes && (
                                            <span
                                              className="min-w-0 truncate text-muted sm:text-end"
                                              title={`Note liée à cette tentative : ${attempt.notes}`}
                                            >
                                              {attempt.notes}
                                            </span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
                          <Library
                            className="mb-3 size-10 text-muted"
                            aria-hidden="true"
                          />
                          <h3 className="font-semibold text-fg">
                            {isActiveSection
                              ? "Aucune activité assignée pour le moment"
                              : "Aucune activité dans l’historique"}
                          </h3>
                          <p className="mt-1 max-w-md text-sm text-muted">
                            {isActiveSection
                              ? "Les activités assignées apparaîtront dans cette section."
                              : "Les activités terminées ou annulées apparaîtront ici."}
                          </p>
                          {isActiveSection &&
                            permissions.canAssignActivities && (
                              <Button
                                type="button"
                                className="mt-4"
                                onClick={() => openAssignActivity()}
                              >
                                <Plus aria-hidden="true" />
                                Assigner une activité
                              </Button>
                            )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              );
            })()}

          {activeTab === "payments" && (
            <div className="space-y-6">
              <PatientInfoAlert>
                Suivez les forfaits de séances souscrits par le patient, l’état
                de consommation des séances et les versements enregistrés.
              </PatientInfoAlert>

              {/* Forfaits */}
              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Package
                        className="size-5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      Forfaits du patient ({patientPackages.length})
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted">
                      Abonnements et carnets de séances attribués à ce patient.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    {permissions.canCreatePatientPackages && (
                      <Button
                        type="button"
                        className="min-h-11 w-full sm:w-auto"
                        onClick={() => {
                          setSellPackageForm({
                            packageId: "",
                            sessionsIncluded: "10",
                            agreedPrice: "2000",
                            discountAmount: "",
                            expiresAt: "",
                            notes: "",
                            withInitialPayment: false,
                            initialPaymentAmount: "",
                            initialPaymentMethod: "CASH",
                          });
                          setSellPackageError("");
                          setSellPackageOpen(true);
                        }}
                      >
                        <Plus aria-hidden="true" />
                        Vendre un forfait
                      </Button>
                    )}
                    {permissions.canCreatePayments && (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 w-full sm:w-auto"
                        onClick={() => openRecordPaymentModal()}
                      >
                        <CreditCard aria-hidden="true" />
                        Enregistrer un paiement
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {patientPackagesLoading ? (
                    <LoadingState />
                  ) : patientPackagesError ? (
                    <ErrorBanner message={patientPackagesError} />
                  ) : patientPackages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
                      <Package
                        className="mb-3 size-10 text-muted"
                        aria-hidden="true"
                      />
                      <h3 className="font-semibold text-fg">
                        Aucun forfait souscrit
                      </h3>
                      <p className="mt-1 max-w-md text-sm text-muted">
                        Ce patient n’a aucun forfait actif ou passé. Vendez un
                        forfait pour suivre et déduire ses séances.
                      </p>
                      {permissions.canCreatePatientPackages && (
                        <Button
                          type="button"
                          className="mt-4"
                          onClick={() => {
                            setSellPackageForm({
                              packageId: "",
                              sessionsIncluded: "10",
                              agreedPrice: "2000",
                              discountAmount: "",
                              expiresAt: "",
                              notes: "",
                              withInitialPayment: false,
                              initialPaymentAmount: "",
                              initialPaymentMethod: "CASH",
                            });
                            setSellPackageError("");
                            setSellPackageOpen(true);
                          }}
                        >
                          <Plus aria-hidden="true" />
                          Vendre un forfait
                        </Button>
                      )}
                    </div>
                  ) : (
                    patientPackages.map((pkg) => {
                      const status = packageStatuses[pkg.status] ?? {
                        label: pkg.status,
                        variant: "secondary",
                      };
                      const payStatus = packagePaymentStatuses[
                        pkg.paymentStatus
                      ] ?? {
                        label: pkg.paymentStatus,
                        variant: "secondary",
                      };
                      const pct = pkg.sessionsIncluded
                        ? Math.min(
                            100,
                            Math.round(
                              (pkg.sessionsConsumed / pkg.sessionsIncluded) *
                                100,
                            ),
                          )
                        : 0;
                      const isOverconsumed =
                        pkg.sessionsConsumed > pkg.sessionsIncluded;
                      const remainingSessions =
                        pkg.sessionsIncluded - pkg.sessionsConsumed;
                      const tone = isOverconsumed
                        ? "danger"
                        : pkg.status === "ACTIVE"
                          ? "primary"
                          : pkg.status === "SUSPENDED"
                            ? "warning"
                            : "muted";

                      return (
                        <article
                          key={pkg.id}
                          className="rounded-xl border border-line bg-surface p-3.5 transition-all hover:border-line-strong hover:shadow-sm sm:p-4"
                        >
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
                            {/* Identité */}
                            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                              <RowTile icon={Package} tone={tone} />
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                                  <h3 className="min-w-0 truncate font-semibold text-fg">
                                    {pkg.package?.name || "Forfait sur mesure"}
                                  </h3>
                                  <Badge
                                    variant={status.variant}
                                    title={status.description}
                                  >
                                    {status.label}
                                  </Badge>
                                  <Badge
                                    variant={payStatus.variant}
                                    title={payStatus.description}
                                  >
                                    {payStatus.label}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
                                  <MetaItem icon={CalendarDays}>
                                    Souscrit le {formatDate(pkg.purchasedAt)}
                                  </MetaItem>
                                  <MetaItem icon={Clock}>
                                    {pkg.expiresAt
                                      ? `Expire le ${formatDate(pkg.expiresAt)}`
                                      : "Sans expiration"}
                                  </MetaItem>
                                </div>
                              </div>
                            </div>

                            {/* Progression */}
                            <div className="w-full space-y-1.5 lg:w-60 lg:shrink-0">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-fg">
                                  {pkg.sessionsConsumed} /{" "}
                                  {pkg.sessionsIncluded} séances
                                </span>
                                <span
                                  className={
                                    isOverconsumed
                                      ? "font-bold text-danger"
                                      : "text-muted"
                                  }
                                >
                                  {isOverconsumed
                                    ? `-${Math.abs(remainingSessions)} séance(s)`
                                    : `${remainingSessions} restante(s)`}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-line/40">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isOverconsumed
                                      ? "bg-danger"
                                      : pct >= 100
                                        ? "bg-muted"
                                        : "bg-primary"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>

                            {/* Prix */}
                            <div className="flex items-baseline justify-between gap-2 lg:w-32 lg:shrink-0 lg:flex-col lg:items-end lg:justify-center lg:gap-0">
                              <span className="text-base font-bold text-primary sm:text-lg">
                                {formatDH(pkg.agreedPrice)}
                              </span>
                              {pkg.discountAmount &&
                                Number(pkg.discountAmount) > 0 && (
                                  <span className="text-[11px] text-muted line-through">
                                    Remise : {formatDH(pkg.discountAmount)}
                                  </span>
                                )}
                            </div>
                          </div>

                          {isOverconsumed && (
                            <Alert
                              variant="danger"
                              className="mt-3 rounded-lg p-2.5 text-xs font-semibold"
                            >
                              Attention : solde de séances négatif (-
                              {Math.abs(remainingSessions)} séance
                              {Math.abs(remainingSessions) > 1 ? "s" : ""}{" "}
                              au-delà du forfait)
                            </Alert>
                          )}

                          {/* Actions */}
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 sm:justify-end">
                            {pkg.paymentStatus !== "PAID" &&
                              permissions.canCreatePayments && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="min-h-10 lg:min-h-9"
                                  onClick={() => openRecordPaymentModal(pkg)}
                                >
                                  <Coins aria-hidden="true" />
                                  Régler
                                </Button>
                              )}
                            {pkg.sessionsConsumed === 0 ? (
                              <>
                                {permissions.canUpdatePatientPackages && (
                                  <Tooltip content="Modifier les séances, le prix, la remise ou l’expiration de ce forfait">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="min-h-10 lg:min-h-9"
                                      onClick={() =>
                                        openEditPatientPackage(pkg)
                                      }
                                    >
                                      <Pencil aria-hidden="true" />
                                      Modifier
                                    </Button>
                                  </Tooltip>
                                )}
                                {permissions.canDeletePatientPackages && (
                                  <Tooltip content="Supprimer ce forfait non entamé">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="destructive"
                                      className="min-h-10 lg:min-h-9"
                                      onClick={() =>
                                        setPendingDeletePatientPackage(pkg)
                                      }
                                    >
                                      <Trash2 aria-hidden="true" />
                                      Supprimer
                                    </Button>
                                  </Tooltip>
                                )}
                              </>
                            ) : (
                              <>
                                {permissions.canUpdatePatientPackages && (
                                  <Tooltip content="Ajouter des séances au forfait avec un motif">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="min-h-10 lg:min-h-9"
                                      onClick={() => openPackageAdjustment(pkg)}
                                    >
                                      <SlidersHorizontal aria-hidden="true" />
                                      Ajuster
                                    </Button>
                                  </Tooltip>
                                )}
                                {permissions.canUpdatePatientPackages && (
                                  <Tooltip
                                    content={
                                      pkg.status === "SUSPENDED"
                                        ? "Ce forfait est déjà suspendu"
                                        : "Suspendre ce forfait"
                                    }
                                  >
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="min-h-10 lg:min-h-9"
                                      disabled={pkg.status === "SUSPENDED"}
                                      onClick={() =>
                                        setPendingSuspendPatientPackage(pkg)
                                      }
                                    >
                                      <Pause aria-hidden="true" />
                                      Suspendre
                                    </Button>
                                  </Tooltip>
                                )}
                              </>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="min-h-10 lg:min-h-9"
                              onClick={() => setSelectedLedgerPackage(pkg)}
                            >
                              <Eye aria-hidden="true" />
                              Voir le détail
                            </Button>
                          </div>
                        </article>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              {/* Historique des paiements */}
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Receipt
                        className="size-5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      Historique des paiements ({patientPayments.length})
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted">
                      Consultez les règlements enregistrés et les forfaits
                      associés.
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {patientPaymentsLoading ? (
                    <LoadingState />
                  ) : patientPaymentsError ? (
                    <ErrorBanner message={patientPaymentsError} />
                  ) : patientPayments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
                      <Receipt
                        className="mb-3 size-10 text-muted"
                        aria-hidden="true"
                      />
                      <h3 className="font-semibold text-fg">
                        Aucun paiement enregistré
                      </h3>
                      <p className="mt-1 max-w-md text-sm text-muted">
                        Les règlements perçus pour ce patient (en espèces,
                        virement, carte ou chèque) apparaîtront ici.
                      </p>
                      {permissions.canCreatePayments && (
                        <Button
                          type="button"
                          className="mt-4"
                          onClick={() => openRecordPaymentModal()}
                        >
                          <CreditCard aria-hidden="true" />
                          Enregistrer un paiement
                        </Button>
                      )}
                    </div>
                  ) : (
                    patientPayments.map((pm) => (
                      <article key={pm.id} className={rowClass}>
                        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                          <RowTile icon={CreditCard} tone="success" />
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                              <h3 className="font-semibold text-fg">
                                {formatDH(pm.amount)}
                              </h3>
                              <Badge variant="secondary">
                                {paymentMethods[pm.method] || pm.method}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted sm:text-sm">
                              <MetaItem icon={CalendarDays}>
                                {formatDateTime(pm.paidAt)}
                              </MetaItem>
                              <MetaItem icon={Package}>
                                {pm.patientPackage?.package?.name ||
                                  (pm.patientPackage
                                    ? "Forfait sur mesure"
                                    : "Hors forfait / Direct")}
                              </MetaItem>
                              {pm.notes && (
                                <MetaItem
                                  icon={StickyNote}
                                  className="max-w-full sm:max-w-md"
                                >
                                  <span className="truncate" title={pm.notes}>
                                    {pm.notes}
                                  </span>
                                </MetaItem>
                              )}
                            </div>
                          </div>
                        </div>
                        {permissions.canDeletePayments && (
                          <div className="flex border-t border-line pt-3 lg:shrink-0 lg:border-0 lg:pt-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              className="min-h-10 w-full sm:w-auto lg:min-h-9"
                              title="Supprimer ce paiement"
                              onClick={() => setPendingDeletePayment(pm)}
                            >
                              <Trash2 aria-hidden="true" />
                              Supprimer
                            </Button>
                          </div>
                        )}
                      </article>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {(activeTab === "appointments" || activeTab === "sessions") && (
            <PatientAppointmentTabs
              activeTab={activeTab}
              clinicSlug={clinicSlug}
              patientId={patientId}
              patient={patient}
              permissions={permissions}
              appointments={overviewAppointments}
              sessions={overviewSessions}
              appointmentsLoading={overviewAppointmentsLoading}
              sessionsLoading={overviewSessionsLoading}
              appointmentsError={overviewAppointmentsError}
              sessionsError={overviewSessionsError}
              onRefreshAppointments={() =>
                setAppointmentsRefresh((current) => current + 1)
              }
              onRefreshSessions={() =>
                setSessionsRefresh((current) => current + 1)
              }
            />
          )}
        </>
      )}

      {assignActivityOpen && (
        <Modal
          title="Assigner une activité"
          onClose={() => !assignmentSaving && setAssignActivityOpen(false)}
        >
          <form onSubmit={submitAssignment} className="space-y-4">
            <SearchableSelect
              id="assignment-activity"
              label="Activité"
              options={flattenActivities().map((activity) => ({
                value: activity.id,
                label: activity.title_fr,
                group: `${activity.domainLabel} — ${activity.skillLabel}`,
              }))}
              value={assignmentForm.activityKey}
              onChange={(activityKey) =>
                setAssignmentForm((current) => ({ ...current, activityKey }))
              }
              placeholder="Rechercher une activité…"
              emptyOptionLabel="Sélectionner une activité"
            />
            {(() => {
              const selectedActivity = findActivity(assignmentForm.activityKey);
              const goalOptions = therapyPlans.flatMap((plan) =>
                (plan.goals ?? []).map((goal) => ({
                  value: goal.id,
                  label: goal.title,
                  group: plan.title,
                })),
              );
              return (
                <>
                  {selectedActivity?.assignmentConfig?.askRepetitions && (
                    <div className="space-y-1.5">
                      <RequiredLabel htmlFor="assignment-repetitions" required>
                        Répétitions
                      </RequiredLabel>
                      <Input
                        id="assignment-repetitions"
                        type="number"
                        min="1"
                        value={assignmentForm.repetitions}
                        onChange={(event) =>
                          setAssignmentForm((current) => ({
                            ...current,
                            repetitions: event.target.value,
                          }))
                        }
                      />
                    </div>
                  )}
                  <SearchableSelect
                    id="assignment-goal"
                    label="Objectif thérapeutique"
                    options={goalOptions}
                    value={assignmentForm.therapyGoalId}
                    onChange={(therapyGoalId) =>
                      setAssignmentForm((current) => ({
                        ...current,
                        therapyGoalId,
                      }))
                    }
                    placeholder="Rechercher un objectif…"
                    emptyOptionLabel="Aucun objectif lié"
                  />
                  <div className="space-y-1.5">
                    <RequiredLabel htmlFor="assignment-due-date">
                      Date d’échéance
                    </RequiredLabel>
                    <Input
                      id="assignment-due-date"
                      type="date"
                      value={assignmentForm.dueDate}
                      onChange={(event) =>
                        setAssignmentForm((current) => ({
                          ...current,
                          dueDate: event.target.value,
                        }))
                      }
                    />
                  </div>
                  {selectedActivity?.assignmentConfig?.askNotes && (
                    <div className="space-y-1.5">
                      <RequiredLabel htmlFor="assignment-notes">
                        Notes spécifiques
                      </RequiredLabel>
                      <textarea
                        id="assignment-notes"
                        rows={4}
                        className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                        value={assignmentForm.specificNotes}
                        onChange={(event) =>
                          setAssignmentForm((current) => ({
                            ...current,
                            specificNotes: event.target.value,
                          }))
                        }
                      />
                    </div>
                  )}
                </>
              );
            })()}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignActivityOpen(false)}
                disabled={assignmentSaving}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={assignmentSaving || !assignmentForm.activityKey}
              >
                {assignmentSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {assignmentSaving ? "Assignation…" : "Assigner"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {activityToLog && (
        <Modal
          title="Enregistrer une tentative"
          onClose={() => !attemptSaving && setActivityToLog(null)}
        >
          <form onSubmit={submitAttempt} className="space-y-4">
            <div className="space-y-1.5">
              <RequiredLabel htmlFor="attempt-status" required>
                Résultat
              </RequiredLabel>
              <select
                id="attempt-status"
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
                value={attemptForm.status}
                onChange={(event) =>
                  setAttemptForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
              >
                <option value="SUCCESS">Réussite</option>
                <option value="PARTIAL_SUCCESS">Réussite partielle</option>
                <option value="FAILED">Échec</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <RequiredLabel htmlFor="attempt-notes">Notes</RequiredLabel>
              <textarea
                id="attempt-notes"
                rows={4}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                value={attemptForm.notes}
                onChange={(event) =>
                  setAttemptForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActivityToLog(null)}
                disabled={attemptSaving}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={attemptSaving}>
                {attemptSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {attemptSaving ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {createTherapyPlanOpen && (
        <Modal
          title="Nouveau plan thérapeutique"
          onClose={() => !isSaving && setCreateTherapyPlanOpen(false)}
        >
          <form onSubmit={createTherapyPlan} className="space-y-4">
            <ErrorBanner message={therapyPlansError} />
            <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ClipboardList className="size-4" aria-hidden="true" />
              </span>
              <p className="pt-1">
                Organisez le cadre de prise en charge et les objectifs
                thérapeutiques du patient.
              </p>
            </div>
            <div className="space-y-1.5">
              <RequiredLabel htmlFor="new-therapy-plan-title" required>
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="size-4 text-muted" aria-hidden="true" />
                  Titre
                </span>
              </RequiredLabel>
              <Input
                id="new-therapy-plan-title"
                required
                maxLength={191}
                placeholder="Ex. Plan de rééducation du langage oral"
                value={therapyPlanForm.title}
                onChange={(event) =>
                  setTherapyPlanForm({
                    ...therapyPlanForm,
                    title: event.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <RequiredLabel htmlFor="new-therapy-plan-status">
                <span className="inline-flex items-center gap-1.5">
                  <BadgeCheck
                    className="size-4 text-muted"
                    aria-hidden="true"
                  />
                  Statut
                </span>
              </RequiredLabel>
              <select
                id="new-therapy-plan-status"
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg md:text-sm"
                value={therapyPlanForm.status}
                onChange={(event) =>
                  setTherapyPlanForm({
                    ...therapyPlanForm,
                    status: event.target.value,
                  })
                }
              >
                {Object.entries(therapyPlanStatuses).map(([value, option]) => (
                  <option key={value} value={value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="new-therapy-plan-start">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Date de début
                  </span>
                </RequiredLabel>
                <Input
                  id="new-therapy-plan-start"
                  type="date"
                  value={therapyPlanForm.startDate}
                  onChange={(event) =>
                    setTherapyPlanForm({
                      ...therapyPlanForm,
                      startDate: event.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="new-therapy-plan-end">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Date de fin
                  </span>
                </RequiredLabel>
                <Input
                  id="new-therapy-plan-end"
                  type="date"
                  value={therapyPlanForm.endDate}
                  onChange={(event) =>
                    setTherapyPlanForm({
                      ...therapyPlanForm,
                      endDate: event.target.value,
                    })
                  }
                />
              </div>
            </div>
            {permissions.canViewAssessments && (
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="new-therapy-plan-assessment">
                  <span className="inline-flex items-center gap-1.5">
                    <ClipboardCheck
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Bilan associé
                  </span>
                </RequiredLabel>
                <select
                  id="new-therapy-plan-assessment"
                  className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg md:text-sm"
                  value={therapyPlanForm.assessmentId}
                  onChange={(event) =>
                    setTherapyPlanForm({
                      ...therapyPlanForm,
                      assessmentId: event.target.value,
                    })
                  }
                >
                  <option value="">Aucun bilan</option>
                  {assessments.map((assessment) => (
                    <option key={assessment.id} value={assessment.id}>
                      {formatDate(assessment.startedAt)} —{" "}
                      {assessment.title || "Bilan sans titre"} (
                      {assessmentStatuses[assessment.status]?.label ??
                        "Statut inconnu"}
                      )
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-1.5">
              <RequiredLabel htmlFor="new-therapy-plan-summary">
                <span className="inline-flex items-center gap-1.5">
                  <AlignLeft className="size-4 text-muted" aria-hidden="true" />
                  Résumé
                </span>
              </RequiredLabel>
              <textarea
                id="new-therapy-plan-summary"
                rows={4}
                maxLength={10000}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
                placeholder="Décrivez les axes de prise en charge et les étapes prévues…"
                value={therapyPlanForm.summary}
                onChange={(event) =>
                  setTherapyPlanForm({
                    ...therapyPlanForm,
                    summary: event.target.value,
                  })
                }
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setCreateTherapyPlanOpen(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {isSaving ? "Enregistrement..." : "Créer le plan"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {editMode && editMode !== "upload" && (
        <Modal
          title={
            editMode === "patient"
              ? "Modifier le patient"
              : editMode === "guardian"
                ? "Modifier le tuteur"
                : editMode === "medical"
                  ? "Modifier le dossier médical"
                  : editMode === "assessment"
                    ? "Nouveau bilan"
                    : "Modifier le document"
          }
          onClose={() => !isSaving && setEditMode(null)}
        >
          <form
            onSubmit={editMode === "medical" ? saveMedicalProfile : saveRecord}
            className="space-y-4"
          >
            <ErrorBanner message={error} />
            <div className="grid gap-3 sm:grid-cols-2">
              {editMode === "medical" ? (
                Object.entries(medicalFieldLabels).map(([field, label]) => (
                  <TextAreaField
                    key={field}
                    id={`medical-${field}`}
                    label={label}
                    value={medicalProfile[field] ?? ""}
                    error={getFieldError(fieldErrors, field)}
                    onChange={(value) =>
                      setMedicalProfile((current) => ({
                        ...current,
                        [field]: value,
                      }))
                    }
                  />
                ))
              ) : editMode === "assessment" ? (
                <>
                  <div className="sm:col-span-2">
                    <div className="mb-4 flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <ClipboardCheck className="size-4" aria-hidden="true" />
                      </span>
                      <p className="pt-1">
                        Créez un bilan pour structurer les séances d’évaluation,
                        les tests, les observations et les conclusions cliniques
                        du patient.
                      </p>
                    </div>
                    <TextField
                      id="assessment-title"
                      label="Titre"
                      icon={FileText}
                      value={form.title}
                      onChange={(value) => updateForm("title", value)}
                      placeholder="Ex. Bilan orthophonique initial"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <TextAreaField
                      id="assessment-motif"
                      label="Motif"
                      icon={AlignLeft}
                      value={form.motif}
                      onChange={(value) => updateForm("motif", value)}
                      placeholder="Décrivez brièvement la demande ou les difficultés signalées."
                    />
                  </div>
                </>
              ) : editMode === "patient" ? (
                <>
                  <TextField
                    id="edit-firstName"
                    label="Prénom"
                    required
                    value={form.firstName}
                    error={getFieldError(fieldErrors, "firstName")}
                    onChange={(value) => updateForm("firstName", value)}
                  />
                  <TextField
                    id="edit-lastName"
                    label="Nom"
                    required
                    value={form.lastName}
                    error={getFieldError(fieldErrors, "lastName")}
                    onChange={(value) => updateForm("lastName", value)}
                  />
                  <SelectField
                    id="edit-gender"
                    label="Genre"
                    value={form.gender}
                    options={[
                      ["", "Non renseigné"],
                      ["FEMALE", "Féminin"],
                      ["MALE", "Masculin"],
                      ["OTHER", "Autre"],
                    ]}
                    onChange={(value) => updateForm("gender", value)}
                  />
                  <TextField
                    id="edit-birthDate"
                    label="Date de naissance"
                    type="date"
                    value={form.birthDate}
                    error={getFieldError(fieldErrors, "birthDate")}
                    onChange={(value) => updateForm("birthDate", value)}
                  />
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={form.birthDateApprox}
                      onChange={(event) =>
                        updateForm("birthDateApprox", event.target.checked)
                      }
                      className="size-4 accent-primary"
                    />
                    Date de naissance approximative
                  </label>
                  <SelectField
                    id="edit-status"
                    label="Statut"
                    value={form.status}
                    options={[
                      ["ACTIVE", "Actif"],
                      ["INACTIVE", "Inactif"],
                      ["ARCHIVED", "Archivé"],
                    ]}
                    onChange={(value) => updateForm("status", value)}
                  />
                  <TextField
                    id="edit-notes"
                    label="Notes"
                    value={form.notes}
                    onChange={(value) => updateForm("notes", value)}
                  />
                </>
              ) : editMode === "guardian" ? (
                <>
                  <TextField
                    id="guardian-firstName"
                    label="Prénom"
                    required
                    value={form.firstName}
                    error={getFieldError(fieldErrors, "firstName")}
                    onChange={(value) => updateForm("firstName", value)}
                  />
                  <TextField
                    id="guardian-lastName"
                    label="Nom"
                    required
                    value={form.lastName}
                    error={getFieldError(fieldErrors, "lastName")}
                    onChange={(value) => updateForm("lastName", value)}
                  />
                  <TextField
                    id="guardian-phonePrimary"
                    label="Téléphone principal"
                    required
                    type="tel"
                    value={form.phonePrimary}
                    error={getFieldError(fieldErrors, "phonePrimary")}
                    onChange={(value) => updateForm("phonePrimary", value)}
                  />
                  <TextField
                    id="guardian-phoneSecondary"
                    label="Téléphone secondaire"
                    type="tel"
                    value={form.phoneSecondary}
                    onChange={(value) => updateForm("phoneSecondary", value)}
                  />
                  <TextField
                    id="guardian-relationship"
                    label="Lien avec le patient"
                    value={form.relationship}
                    onChange={(value) => updateForm("relationship", value)}
                  />
                  <TextField
                    id="guardian-email"
                    label="Adresse e-mail"
                    type="email"
                    value={form.email}
                    error={getFieldError(fieldErrors, "email")}
                    onChange={(value) => updateForm("email", value)}
                  />
                  <TextField
                    id="guardian-address"
                    label="Adresse"
                    value={form.address}
                    onChange={(value) => updateForm("address", value)}
                  />
                  <TextField
                    id="guardian-notes"
                    label="Notes"
                    value={form.notes}
                    onChange={(value) => updateForm("notes", value)}
                  />
                </>
              ) : (
                <>
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={Boolean(form.visibleToGuardian)}
                      onChange={(event) =>
                        updateForm("visibleToGuardian", event.target.checked)
                      }
                      className="size-4 accent-primary"
                    />
                    Visible par le tuteur
                  </label>
                  <TextField
                    id="document-notes"
                    label="Notes"
                    value={form.notes}
                    onChange={(value) => updateForm("notes", value)}
                  />
                </>
              )}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setEditMode(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {isSaving
                  ? "Enregistrement…"
                  : editMode === "assessment"
                    ? "Créer le bilan"
                    : editMode === "medical"
                      ? "Enregistrer le dossier médical"
                      : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {editMode === "upload" && (
        <Modal
          title="Téléverser un document"
          onClose={() => !isSaving && setEditMode(null)}
        >
          <form onSubmit={uploadDocument} className="space-y-4">
            <ErrorBanner message={documentError} />
            <SelectField
              id="document-kind"
              label="Type de document"
              value={documentForm.kind}
              options={Object.entries(documentKinds)}
              onChange={(kind) =>
                setDocumentForm((current) => ({ ...current, kind }))
              }
            />
            <div className="space-y-2">
              <RequiredLabel htmlFor="document-file" required>
                Fichier
              </RequiredLabel>
              <Input
                id="document-file"
                type="file"
                required
                onChange={(event) =>
                  setDocumentForm((current) => ({
                    ...current,
                    file: event.target.files?.[0] ?? null,
                  }))
                }
              />
              <FieldError>{getFieldError(fieldErrors, "file")}</FieldError>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={documentForm.visibleToGuardian}
                onChange={(event) =>
                  setDocumentForm((current) => ({
                    ...current,
                    visibleToGuardian: event.target.checked,
                  }))
                }
                className="size-4 accent-primary"
              />
              Visible par le tuteur
            </label>
            <TextField
              id="document-upload-notes"
              label="Notes"
              value={documentForm.notes}
              onChange={(notes) =>
                setDocumentForm((current) => ({ ...current, notes }))
              }
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setEditMode(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving || !documentForm.file}>
                Téléverser
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {pendingDocumentDelete && (
        <ConfirmDialog
          title="Supprimer le document"
          description={`Voulez-vous supprimer « ${pendingDocumentDelete.fileName} » ?`}
          confirmLabel="Supprimer"
          variant="destructive"
          isLoading={isSaving}
          onCancel={() => setPendingDocumentDelete(null)}
          onConfirm={confirmDeleteDocument}
        />
      )}

      {sellPackageOpen && (
        <Modal
          title="Vendre un forfait au patient"
          onClose={() => !sellPackageSaving && setSellPackageOpen(false)}
        >
          <form onSubmit={submitSellPackage} className="space-y-4">
            <ErrorBanner message={sellPackageError} />
            <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Package className="size-4" aria-hidden="true" />
              </span>
              <p className="pt-1">
                Attribuez un forfait de séances au patient. Vous pouvez choisir
                un modèle du catalogue ou définir un forfait personnalisé.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sell-pkg-template"
                className="text-sm font-medium"
              >
                Modèle de forfait (optionnel)
              </label>
              <select
                id="sell-pkg-template"
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg md:text-sm"
                value={sellPackageForm.packageId}
                onChange={(e) => handleSelectCatalogTemplate(e.target.value)}
              >
                <option value="">— Forfait personnalisé / sur mesure —</option>
                {catalogPackages.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.sessionCount} séances —{" "}
                    {formatDH(cat.price)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="sell-pkg-sessions" required>
                  Séances incluses
                </RequiredLabel>
                <Input
                  id="sell-pkg-sessions"
                  type="number"
                  min="1"
                  max="500"
                  required
                  value={sellPackageForm.sessionsIncluded}
                  onChange={(e) =>
                    setSellPackageForm({
                      ...sellPackageForm,
                      sessionsIncluded: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="sell-pkg-price" required>
                  Prix convenu (DH)
                </RequiredLabel>
                <Input
                  id="sell-pkg-price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={sellPackageForm.agreedPrice}
                  onChange={(e) =>
                    setSellPackageForm({
                      ...sellPackageForm,
                      agreedPrice: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="sell-pkg-discount"
                  className="text-sm font-medium"
                >
                  Remise accordée (DH, optionnel)
                </label>
                <Input
                  id="sell-pkg-discount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0"
                  value={sellPackageForm.discountAmount}
                  onChange={(e) =>
                    setSellPackageForm({
                      ...sellPackageForm,
                      discountAmount: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="sell-pkg-expires"
                  className="text-sm font-medium"
                >
                  Date d’expiration (optionnel)
                </label>
                <Input
                  id="sell-pkg-expires"
                  type="date"
                  value={sellPackageForm.expiresAt}
                  onChange={(e) =>
                    setSellPackageForm({
                      ...sellPackageForm,
                      expiresAt: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sell-pkg-notes" className="text-sm font-medium">
                Notes / Conditions particulières
              </label>
              <textarea
                id="sell-pkg-notes"
                rows={2}
                className="w-full rounded-lg border border-line bg-surface p-3 text-base text-fg md:text-sm"
                placeholder="Ex. Règlement échelonné en deux versements..."
                value={sellPackageForm.notes}
                onChange={(e) =>
                  setSellPackageForm({
                    ...sellPackageForm,
                    notes: e.target.value,
                  })
                }
              />
            </div>

            {/* Versement initial */}
            <div className="space-y-3 rounded-lg border border-line bg-surface-soft p-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="size-4 rounded border-line accent-primary focus:ring-ring"
                  checked={sellPackageForm.withInitialPayment}
                  onChange={(e) =>
                    setSellPackageForm({
                      ...sellPackageForm,
                      withInitialPayment: e.target.checked,
                      initialPaymentAmount: e.target.checked
                        ? sellPackageForm.agreedPrice
                        : "",
                    })
                  }
                />
                <span>Enregistrer un versement initial maintenant</span>
              </label>

              {sellPackageForm.withInitialPayment && (
                <div className="grid gap-3 pt-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <RequiredLabel htmlFor="sell-init-amount" required>
                      Montant versé (DH)
                    </RequiredLabel>
                    <Input
                      id="sell-init-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={sellPackageForm.initialPaymentAmount}
                      onChange={(e) =>
                        setSellPackageForm({
                          ...sellPackageForm,
                          initialPaymentAmount: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <RequiredLabel htmlFor="sell-init-method" required>
                      Moyen de règlement
                    </RequiredLabel>
                    <select
                      id="sell-init-method"
                      className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg md:text-sm"
                      value={sellPackageForm.initialPaymentMethod}
                      onChange={(e) =>
                        setSellPackageForm({
                          ...sellPackageForm,
                          initialPaymentMethod: e.target.value,
                        })
                      }
                    >
                      {Object.entries(paymentMethods).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={sellPackageSaving}
                onClick={() => setSellPackageOpen(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={sellPackageSaving}>
                {sellPackageSaving ? (
                  <>
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                    Enregistrement…
                  </>
                ) : (
                  "Valider la vente"
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {editingPatientPackage && (
        <Modal
          title="Modifier le forfait"
          onClose={() =>
            !patientPackageEditSaving && setEditingPatientPackage(null)
          }
        >
          <form onSubmit={submitPatientPackageEdit} className="space-y-4">
            <ErrorBanner message={patientPackageEditError} />
            <Alert variant="info" className="rounded-lg p-3">
              Ce forfait n’a pas encore été entamé. Vous pouvez modifier ses
              séances, son prix, sa remise et sa date d’expiration.
            </Alert>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="patient-package-edit-sessions" required>
                  Séances incluses
                </RequiredLabel>
                <Input
                  id="patient-package-edit-sessions"
                  type="number"
                  min="1"
                  max="1000"
                  required
                  value={patientPackageEditForm.sessionsIncluded}
                  onChange={(event) =>
                    setPatientPackageEditForm((current) => ({
                      ...current,
                      sessionsIncluded: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="patient-package-edit-price" required>
                  Prix convenu (DH)
                </RequiredLabel>
                <Input
                  id="patient-package-edit-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={patientPackageEditForm.agreedPrice}
                  onChange={(event) =>
                    setPatientPackageEditForm((current) => ({
                      ...current,
                      agreedPrice: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="patient-package-edit-discount"
                  className="text-sm font-medium"
                >
                  Remise (DH)
                </label>
                <Input
                  id="patient-package-edit-discount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={patientPackageEditForm.discountAmount}
                  onChange={(event) =>
                    setPatientPackageEditForm((current) => ({
                      ...current,
                      discountAmount: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="patient-package-edit-expires"
                  className="text-sm font-medium"
                >
                  Date d’expiration
                </label>
                <Input
                  id="patient-package-edit-expires"
                  type="date"
                  value={patientPackageEditForm.expiresAt}
                  onChange={(event) =>
                    setPatientPackageEditForm((current) => ({
                      ...current,
                      expiresAt: event.target.value,
                    }))
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={patientPackageEditSaving}
                onClick={() => setEditingPatientPackage(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={patientPackageEditSaving}>
                {patientPackageEditSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                Enregistrer
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {adjustingPatientPackage && (
        <Modal
          title="Ajuster le forfait"
          onClose={() =>
            !packageAdjustmentSaving && setAdjustingPatientPackage(null)
          }
        >
          <form onSubmit={submitPackageAdjustment} className="space-y-4">
            <ErrorBanner message={packageAdjustmentError} />
            <Alert variant="info" className="rounded-lg p-3">
              Les séances ajoutées seront consignées dans le journal du forfait
              avec la raison indiquée.
            </Alert>
            <div className="space-y-1.5">
              <RequiredLabel htmlFor="package-adjustment-count" required>
                Nombre de séances à ajouter
              </RequiredLabel>
              <Input
                id="package-adjustment-count"
                type="number"
                min="1"
                max="1000"
                required
                value={packageAdjustmentForm.sessionsToAdd}
                onChange={(event) =>
                  setPackageAdjustmentForm((current) => ({
                    ...current,
                    sessionsToAdd: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <RequiredLabel htmlFor="package-adjustment-reason" required>
                Raison
              </RequiredLabel>
              <textarea
                id="package-adjustment-reason"
                rows={3}
                required
                maxLength={5000}
                className="w-full rounded-lg border border-line bg-surface p-3 text-base text-fg md:text-sm"
                placeholder="Ex. Séance offerte pour absence"
                value={packageAdjustmentForm.notes}
                onChange={(event) =>
                  setPackageAdjustmentForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={packageAdjustmentSaving}
                onClick={() => setAdjustingPatientPackage(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={packageAdjustmentSaving}>
                {packageAdjustmentSaving ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <Plus aria-hidden="true" />
                )}
                Ajouter les séances
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {recordPaymentOpen && (
        <Modal
          title="Enregistrer un paiement"
          onClose={() => !recordPaymentSaving && setRecordPaymentOpen(false)}
        >
          <form onSubmit={submitRecordPayment} className="space-y-4">
            <ErrorBanner message={recordPaymentError} />
            <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CreditCard className="size-4" aria-hidden="true" />
              </span>
              <p className="pt-1">
                Enregistrez un versement perçu pour ce patient. Vous pouvez
                l’imputer à un forfait ou l’enregistrer hors forfait.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pay-package" className="text-sm font-medium">
                Forfait concerné
              </label>
              <select
                id="pay-package"
                className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg md:text-sm"
                value={recordPaymentForm.patientPackageId}
                onChange={(e) =>
                  setRecordPaymentForm((current) => {
                    const selectedPackage = patientPackages.find(
                      (pkg) => pkg.id === e.target.value,
                    );
                    const remaining = selectedPackage
                      ? getPackageRemainingBalance(selectedPackage)
                      : 0;

                    return {
                      ...current,
                      patientPackageId: e.target.value,
                      amount: remaining > 0 ? String(remaining) : "",
                    };
                  })
                }
              >
                <option value="">
                  — Hors forfait / Séance directe / Autre —
                </option>
                {patientPackages
                  .filter((pkg) => pkg.paymentStatus !== "PAID")
                  .map((pkg) => {
                    const remaining = getPackageRemainingBalance(pkg);
                    return (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.package?.name || "Forfait sur mesure"} — Solde dû :{" "}
                        {formatDH(remaining)} (
                        {packagePaymentStatuses[pkg.paymentStatus]?.label ||
                          pkg.paymentStatus}
                        )
                      </option>
                    );
                  })}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="pay-amount" required>
                  Montant réglé (DH)
                </RequiredLabel>
                <Input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={recordPaymentForm.amount}
                  onChange={(e) =>
                    setRecordPaymentForm({
                      ...recordPaymentForm,
                      amount: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="pay-method" required>
                  Moyen de paiement
                </RequiredLabel>
                <select
                  id="pay-method"
                  className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg md:text-sm"
                  value={recordPaymentForm.method}
                  onChange={(e) =>
                    setRecordPaymentForm({
                      ...recordPaymentForm,
                      method: e.target.value,
                    })
                  }
                >
                  {Object.entries(paymentMethods).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <RequiredLabel htmlFor="pay-date" required>
                Date du versement
              </RequiredLabel>
              <Input
                id="pay-date"
                type="date"
                required
                value={recordPaymentForm.paidAt}
                onChange={(e) =>
                  setRecordPaymentForm({
                    ...recordPaymentForm,
                    paidAt: e.target.value,
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pay-notes" className="text-sm font-medium">
                Notes / Référence du versement
              </label>
              <textarea
                id="pay-notes"
                rows={2}
                className="w-full rounded-lg border border-line bg-surface p-3 text-base text-fg md:text-sm"
                placeholder="Ex. Chèque n°1234567, Banque Populaire..."
                value={recordPaymentForm.notes}
                onChange={(e) =>
                  setRecordPaymentForm({
                    ...recordPaymentForm,
                    notes: e.target.value,
                  })
                }
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={recordPaymentSaving}
                onClick={() => setRecordPaymentOpen(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={recordPaymentSaving}>
                {recordPaymentSaving ? (
                  <>
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                    Enregistrement…
                  </>
                ) : (
                  "Valider le versement"
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {selectedLedgerPackage && (
        <PackageLedgerModal
          patientPackage={selectedLedgerPackage}
          onClose={() => setSelectedLedgerPackage(null)}
        />
      )}

      {pendingDeletePatientPackage && (
        <ConfirmDialog
          title="Supprimer le forfait"
          description={`Voulez-vous supprimer le forfait « ${pendingDeletePatientPackage.package?.name || "Forfait sur mesure"} » ? Le forfait et son historique ne seront plus visibles dans le dossier.`}
          confirmLabel="Supprimer"
          variant="destructive"
          isLoading={patientPackageActionSaving}
          onCancel={() =>
            !patientPackageActionSaving && setPendingDeletePatientPackage(null)
          }
          onConfirm={confirmDeletePatientPackage}
        />
      )}

      {pendingSuspendPatientPackage && (
        <ConfirmDialog
          title="Suspendre le forfait"
          description={`Voulez-vous suspendre le forfait « ${pendingSuspendPatientPackage.package?.name || "Forfait sur mesure"} » ?`}
          confirmLabel="Suspendre"
          variant="default"
          isLoading={patientPackageActionSaving}
          onCancel={() =>
            !patientPackageActionSaving && setPendingSuspendPatientPackage(null)
          }
          onConfirm={confirmSuspendPatientPackage}
        />
      )}

      {pendingDeletePayment && (
        <ConfirmDialog
          title="Supprimer le paiement"
          description={`Voulez-vous supprimer ce paiement de ${formatDH(pendingDeletePayment.amount)} effectué le ${formatDate(pendingDeletePayment.paidAt)} ?`}
          confirmLabel="Supprimer"
          variant="destructive"
          isLoading={deletingPayment}
          onCancel={() => !deletingPayment && setPendingDeletePayment(null)}
          onConfirm={confirmDeletePayment}
        />
      )}

      {inviteModalOpen && (
        <Modal
          title="Inviter au portail famille"
          onClose={() => !inviteLoading && setInviteModalOpen(false)}
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Phone className="size-4" aria-hidden="true" />
              </span>
              <div className="pt-0.5">
                <p className="font-medium text-fg">
                  Tuteur : {patient.guardian.firstName}{" "}
                  {patient.guardian.lastName}
                </p>
                <p className="text-xs text-muted">
                  Téléphone principal :{" "}
                  <strong>{patient.guardian.phonePrimary}</strong>
                </p>
              </div>
            </div>

            <ErrorBanner message={inviteError} />

            {inviteLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted">
                <LoaderCircle
                  className="size-5 animate-spin text-primary"
                  aria-hidden="true"
                />
                Génération de l’invitation sécurisée…
              </div>
            ) : inviteResult ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="guardian-invite-link"
                    className="text-sm font-medium"
                  >
                    Lien d’invitation (valable 7 jours)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="guardian-invite-link"
                      readOnly
                      value={inviteResult.inviteUrl}
                      className="font-mono text-xs"
                      onClick={(event) => event.target.select()}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={copyInviteUrl}
                      title="Copier le lien d’invitation"
                    >
                      {inviteCopied ? (
                        <Check
                          className="size-4 text-success"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy className="size-4" aria-hidden="true" />
                      )}
                      {inviteCopied ? "Copié" : "Copier"}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  <Button asChild variant="success">
                    <a
                      href={buildWhatsAppInviteUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle aria-hidden="true" />
                      Partager via WhatsApp
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setInviteModalOpen(false)}
                  >
                    Fermer
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end border-t border-line pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInviteModalOpen(false)}
                >
                  Fermer
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}

function PatientOverview({
  guardian,
  appointments,
  sessions,
  packages,
  payments,
  plans,
  assessments,
  activityAssignments,
  patientNotes,
  canUpdate,
  canViewAppointments,
  onEditGuardian,
  onSelectTab,
  onInviteGuardian,
}) {
  const safeGuardian = guardian ?? {};
  const hasGuardian = Boolean(
    safeGuardian.firstName ||
    safeGuardian.lastName ||
    safeGuardian.phonePrimary ||
    safeGuardian.phoneSecondary ||
    safeGuardian.email,
  );

  const now = new Date();
  const upcoming = [...appointments]
    .filter(
      (item) =>
        ["SCHEDULED", "CONFIRMED"].includes(item.status) &&
        item.startAt &&
        new Date(item.startAt) >= now,
    )
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt))[0];

  const activePackage = packages.find((item) => item.status === "ACTIVE");
  const sessionsIncluded = Number(activePackage?.sessionsIncluded || 0);
  const sessionsConsumed = Number(activePackage?.sessionsConsumed || 0);
  const packageProgress =
    sessionsIncluded > 0
      ? Math.min(100, Math.round((sessionsConsumed / sessionsIncluded) * 100))
      : 0;

  const activePlan = plans.find((item) => item.status === "ACTIVE");
  const balance = packages.reduce(
    (sum, item) => sum + getPackageRemainingBalance(item),
    0,
  );

  const activity = [
    ...sessions.map((item) => {
      const date = item.endedAt || item.startedAt;
      const time = formatTime(item.appointment?.startAt || item.startedAt);
      return {
        type: "session",
        date,
        title: item.status === "COMPLETED" ? "Séance terminée" : "Séance",
        detail: time || "Séance de suivi",
      };
    }),
    ...payments.map((item) => ({
      type: "payment",
      date: item.paidAt,
      title: `Paiement reçu · ${formatDH(item.amount)}`,
      detail: paymentMethods[item.method] || item.method || "Paiement",
    })),
    ...assessments.map((item) => ({
      type: "assessment",
      date: item.updatedAt || item.createdAt || item.startedAt,
      title: `Bilan · ${assessmentStatuses[item.status]?.label || item.status}`,
      detail: item.title || "Dossier de bilan",
    })),
    ...activityAssignments.map((item) => ({
      type: "activity",
      date: item.assignedAt,
      title: "Activité assignée",
      detail: item.dueDate
        ? `Échéance ${formatShortDate(item.dueDate)}`
        : findActivity(item.activityKey)?.title_fr || "Sans échéance",
    })),
  ]
    .filter((item) => item.date)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 3);

  const portalStatus = safeGuardian.auth?.status;
  const portal = portalBadges[portalStatus] ?? portalBadges.NONE;
  const PortalIcon = portal.icon;

  const guardianInitials =
    `${safeGuardian.firstName?.[0] || ""}${safeGuardian.lastName?.[0] || ""}`.toUpperCase();
  const phoneDigits = String(safeGuardian.phonePrimary || "").replace(
    /\D/g,
    "",
  );
  const whatsappPhone =
    phoneDigits.startsWith("0") && phoneDigits.length === 10
      ? `212${phoneDigits.slice(1)}`
      : phoneDigits;
  const hasFinalizedAssessment = assessments.some(
    (item) => item.status === "FINALIZED",
  );

  return (
    <div className="min-w-0 space-y-3 sm:space-y-4">
      {/* ───── 4 metric cards ───── */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <OverviewMetric
          icon={CalendarDays}
          label="Prochain RDV"
          chevron
          disabled={!canViewAppointments}
          onClick={() => canViewAppointments && onSelectTab("appointments")}
        >
          {upcoming ? (
            <>
              <strong className="block truncate text-base font-semibold text-fg sm:text-lg">
                {formatWeekdayDate(upcoming.startAt)}
              </strong>
              <span className="mt-0.5 block truncate text-xs text-muted sm:text-sm">
                {formatTime(upcoming.startAt)} · Séance
              </span>
            </>
          ) : (
            <>
              <strong className="block text-sm font-semibold text-fg sm:text-base">
                Aucun RDV prévu
              </strong>
              <span className="mt-0.5 block text-xs text-muted sm:text-sm">
                Planifier un rendez-vous
              </span>
            </>
          )}
        </OverviewMetric>

        <OverviewMetric
          icon={ChartNoAxesColumnIncreasing}
          label="Forfait"
          onClick={() => onSelectTab("payments")}
        >
          {activePackage ? (
            <>
              <strong className="block truncate text-base font-semibold text-fg sm:text-lg">
                {sessionsConsumed} / {sessionsIncluded} séances
              </strong>
              <span className="mt-1.5 flex items-center gap-2">
                <span
                  role="progressbar"
                  aria-label="Progression du forfait"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={packageProgress}
                  className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-line/60"
                >
                  <span
                    className="block h-full rounded-full bg-primary transition-all"
                    style={{ width: `${packageProgress}%` }}
                  />
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted sm:text-sm">
                  {packageProgress}%
                </span>
              </span>
            </>
          ) : (
            <>
              <strong className="block text-sm font-semibold text-fg sm:text-base">
                Aucun forfait actif
              </strong>
              <span className="mt-0.5 block text-xs text-muted sm:text-sm">
                Vendre un forfait
              </span>
            </>
          )}
        </OverviewMetric>

        <OverviewMetric
          icon={Wallet}
          label="Solde dû"
          tone={balance > 0 ? "warning" : undefined}
          onClick={() => onSelectTab("payments")}
        >
          <strong
            className={`block truncate text-lg font-bold sm:text-xl ${
              balance > 0 ? "text-fg" : "text-fg"
            }`}
          >
            {formatDH(balance)}
          </strong>
          {balance <= 0 && (
            <span className="mt-0.5 block text-xs font-medium text-success sm:text-sm">
              Aucun solde dû
            </span>
          )}
        </OverviewMetric>

        <OverviewMetric
          icon={Target}
          label="Plan thérapeutique"
          chevron
          onClick={() => onSelectTab("plans")}
        >
          {activePlan ? (
            <>
              <Badge variant="success">Actif</Badge>
              <span className="mt-1 block text-xs text-muted sm:text-sm">
                {activePlan.goals?.length || 0} objectif
                {(activePlan.goals?.length || 0) > 1 ? "s" : ""}
              </span>
            </>
          ) : (
            <>
              <strong className="block text-sm font-semibold text-fg sm:text-base">
                Aucun plan actif
              </strong>
              <span className="mt-0.5 block text-xs text-muted sm:text-sm">
                Créer un plan
              </span>
            </>
          )}
        </OverviewMetric>
      </div>

      {patientNotes?.trim() && (
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="flex items-start gap-3 p-4 sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Info aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold text-fg">Notes du patient</h3>
              <p className="mt-0.5 text-xs text-muted">
                Informations complémentaires enregistrées pour le patient.
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">
                {patientNotes}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ───── 2 info cards ───── */}
      <div className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-2">
        {/* Tuteur */}
        <Card className="order-1 h-full min-w-0 overflow-hidden rounded-2xl shadow-sm">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Users aria-hidden="true" className="size-6 text-primary" />
                <div>
                  <h3 className="text-base font-semibold text-fg sm:text-base">
                    Tuteur
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Coordonnées et accès au portail famille.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${portal.className}`}
                    title="État d’accès du tuteur au portail famille"
                  >
                    <PortalIcon
                      aria-hidden="true"
                      className="size-4 shrink-0"
                    />
                    {portal.label}
                  </span>
                  {portalStatus === "ACTIVE" && (
                    <span className="text-end text-xs text-muted">
                      Dernière connexion :{" "}
                      {safeGuardian.auth?.lastLoginAt
                        ? formatDateTime(safeGuardian.auth.lastLoginAt)
                        : "Jamais connecté"}
                    </span>
                  )}
                  {portalStatus === "INVITED" && (
                    <span className="text-xs text-muted">
                      En attente d’activation
                    </span>
                  )}
                </div>
                {canUpdate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-10"
                    onClick={onEditGuardian}
                    title="Modifier les coordonnées et informations du tuteur"
                  >
                    <Pencil aria-hidden="true" className="size-4" />
                    Modifier
                  </Button>
                )}
              </div>
            </div>

            <div className="mt-4 flex items-stretch gap-3 sm:gap-4">
              <div
                aria-hidden="true"
                className="grid size-14 shrink-0 place-items-center rounded-full bg-muted/15 text-lg font-semibold text-fg sm:size-16 sm:text-xl"
              >
                {hasGuardian && guardianInitials ? (
                  guardianInitials
                ) : (
                  <Users className="size-6 text-muted" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center border-b border-line">
                <p className="truncate text-base font-semibold text-fg sm:text-lg">
                  {[safeGuardian.firstName, safeGuardian.lastName]
                    .filter(Boolean)
                    .join(" ") || "Tuteur non renseigné"}
                </p>
                <p className="mt-0.5 truncate text-sm text-muted">
                  {hasGuardian
                    ? safeGuardian.relationship || "Tuteur"
                    : "Aucun tuteur associé"}
                </p>
              </div>
            </div>

            <dl className="space-y-3.5 py-4">
              <ContactLine
                icon={Phone}
                label="Principal"
                value={safeGuardian.phonePrimary}
              />
              <ContactLine
                icon={Phone}
                label="Secondaire"
                value={safeGuardian.phoneSecondary}
              />
              <ContactLine
                icon={Mail}
                label="E-mail"
                value={safeGuardian.email}
              />
              <ContactLine
                icon={MapPin}
                label="Adresse"
                value={safeGuardian.address}
              />
              {safeGuardian.notes && (
                <div className="grid gap-2 text-sm sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-start">
                  <dt className="flex items-center gap-2.5 font-medium text-fg">
                    <Info
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary"
                    />
                    Notes
                  </dt>
                  <dd className="min-w-0 whitespace-pre-wrap break-words text-muted">
                    {safeGuardian.notes}
                  </dd>
                </div>
              )}
            </dl>

            <div className="grid grid-cols-3 gap-2">
              <Button
                asChild
                type="button"
                variant="outline"
                className={`min-h-11 w-full min-w-0 gap-1.5 rounded-xl px-2 text-xs sm:text-sm ${
                  !safeGuardian.phonePrimary
                    ? "pointer-events-none opacity-50"
                    : ""
                }`}
              >
                <a
                  href={
                    safeGuardian.phonePrimary
                      ? `tel:${safeGuardian.phonePrimary}`
                      : undefined
                  }
                  aria-disabled={!safeGuardian.phonePrimary}
                >
                  <Phone aria-hidden="true" className="size-4 shrink-0" />
                  Appeler
                </a>
              </Button>
              <Button
                asChild
                type="button"
                variant="outline"
                className={`min-h-11 w-full min-w-0 gap-1.5 rounded-xl px-2 text-xs sm:text-sm ${
                  !whatsappPhone ? "pointer-events-none opacity-50" : ""
                }`}
              >
                <a
                  href={
                    whatsappPhone ? `https://wa.me/${whatsappPhone}` : undefined
                  }
                  aria-disabled={!whatsappPhone}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle
                    aria-hidden="true"
                    className="size-4 shrink-0"
                  />
                  WhatsApp
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full min-w-0 gap-1.5 rounded-xl px-2 text-xs sm:text-sm"
                disabled={
                  !canUpdate ||
                  !hasGuardian ||
                  portalStatus === "ACTIVE" ||
                  portalStatus === "INVITED"
                }
                onClick={onInviteGuardian}
                title={
                  portalStatus === "ACTIVE"
                    ? "Le portail du tuteur est déjà activé"
                    : portalStatus === "INVITED"
                      ? "Une invitation est déjà en attente"
                      : "Inviter le tuteur au portail famille"
                }
              >
                <UserPlus aria-hidden="true" className="size-4 shrink-0" />
                Inviter
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Info banner (mobile: between the cards / desktop: full width at the bottom) */}
        {!hasFinalizedAssessment && (
          <Alert variant="info" className="order-2 xl:order-3 xl:col-span-2">
            Aucun bilan finalisé. Créez un bilan pour structurer le suivi.
          </Alert>
        )}

        {/* Activité récente */}
        <Card className="order-3 h-full min-w-0 rounded-2xl shadow-sm xl:order-2">
          <CardHeader className="min-w-0 flex items-center justify-between space-y-0 gap-2 px-4 pb-3 pt-4 sm:gap-3 sm:px-5 sm:pt-5">
            <div className="min-w-0 flex-1">
              <CardTitle className="flex items-center gap-2 truncate whitespace-nowrap text-base sm:gap-2.5 sm:text-base">
                <History
                  aria-hidden="true"
                  className="size-5 shrink-0 text-primary"
                />
                Activité récente
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted">
                Derniers événements du dossier patient.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab("sessions")}
              className="inline-flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-fg bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-2 sm:text-sm"
            >
              Tout voir
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </CardHeader>
          <CardContent className="border-t border-line px-4 pb-4 pt-4 sm:mx-5 sm:px-0 sm:pb-5">
            {activity.length ? (
              <ol>
                {activity.map((item, index) => {
                  const style =
                    overviewActivityStyles[item.type] ??
                    overviewActivityStyles.activity;
                  const ItemIcon = style.icon;
                  const isLast = index === activity.length - 1;
                  return (
                    <li
                      key={`${item.type}-${item.date}-${index}`}
                      className="relative flex items-start gap-3 pb-5 last:pb-0"
                    >
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 start-[17.5px] top-10 w-px bg-line"
                        />
                      )}
                      <span
                        className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-full sm:size-10 ${style.className}`}
                      >
                        <ItemIcon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-sm font-semibold text-fg sm:text-sm">
                          {item.title}
                        </strong>
                        <span className="mt-0.5 block truncate text-xs text-muted sm:text-xs">
                          {formatShortDate(item.date)} · {item.detail}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-4 py-10 text-center">
                <span className="mb-3 grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                  <History aria-hidden="true" className="size-6" />
                </span>
                <p className="font-semibold text-fg">Aucune activité récente</p>
                <p className="mt-1 max-w-xs text-sm text-muted">
                  Les séances, paiements, bilans et activités du patient
                  apparaîtront ici.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function OverviewMetric({
  icon: Icon,
  label,
  children,
  tone,
  onClick,
  disabled = false,
  chevron = false,
}) {
  const isWarning = tone === "warning";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-[5.75rem] min-w-0 items-center gap-3 rounded-2xl border p-3.5 text-start shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-default sm:gap-4 sm:p-4 ${
        isWarning
          ? "border-warning/25 bg-warning/15"
          : "border-line bg-surface hover:border-primary/30 hover:bg-surface-soft disabled:hover:border-line disabled:hover:bg-surface"
      }`}
    >
      <Icon
        aria-hidden="true"
        strokeWidth={1.75}
        className="size-6 shrink-0 text-primary sm:size-8"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-muted sm:text-sm">
          {label}
        </span>
        <span className="mt-1 block min-w-0">{children}</span>
      </span>
      {chevron && !disabled && (
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-fg" />
      )}
    </button>
  );
}

function ContactLine({ icon: Icon, label, value }) {
  const isMissing = !value || value === "Non renseigné";
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3 text-xs sm:grid-cols-[9rem_minmax(0,1fr)] sm:text-sm">
      <dt className="flex items-center gap-2.5 text-fg">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
        {label}
      </dt>
      <dd
        className={`min-w-0 truncate ${isMissing ? "italic text-muted" : "font-medium text-fg"}`}
      >
        {isMissing ? "Non renseigné" : value}
      </dd>
    </div>
  );
}

function DefinitionList({ items }) {
  return (
    <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
      {items.map(([label, value], index) => {
        const isMissing = value == null || value === "" || value === "—";
        return (
          <div
            key={`${label}-${index}`}
            className="min-w-0 rounded-xl border border-line bg-surface-soft p-4"
          >
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
              {label}
            </dt>
            <dd
              className={`mt-1.5 break-words text-sm font-medium ${isMissing ? "text-muted" : "text-fg"}`}
            >
              {isMissing ? "Non renseigné" : value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  required = false,
  type = "text",
  error,
  placeholder,
  icon: Icon,
}) {
  return (
    <div className="space-y-2">
      <RequiredLabel htmlFor={id} required={required}>
        <span className="inline-flex items-center gap-1.5">
          {Icon && <Icon className="size-4 text-muted" aria-hidden="true" />}
          {label}
        </span>
      </RequiredLabel>
      <Input
        id={id}
        type={type}
        value={value ?? ""}
        required={required}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError>{error}</FieldError>
    </div>
  );
}

function TextAreaField({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  icon: Icon,
}) {
  return (
    <div className="space-y-2">
      <RequiredLabel htmlFor={id}>
        <span className="inline-flex items-center gap-1.5">
          {Icon && <Icon className="size-4 text-muted" aria-hidden="true" />}
          {label}
        </span>
      </RequiredLabel>
      <textarea
        id={id}
        rows={3}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <FieldError>{error}</FieldError>
    </div>
  );
}

function SelectField({ id, label, value, options, onChange }) {
  return (
    <div className="space-y-2">
      <RequiredLabel htmlFor={id}>{label}</RequiredLabel>
      <select
        id={id}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
      >
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue || "empty"} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </div>
  );
}

function genderLabel(gender) {
  return (
    {
      MALE: "Masculin",
      FEMALE: "Féminin",
      OTHER: "Autre",
    }[gender] ?? "Non renseigné"
  );
}

function formatFileSize(sizeBytes) {
  if (sizeBytes < 1024) return `${sizeBytes} o`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} Ko`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} Mo`;
}
