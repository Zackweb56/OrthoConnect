"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  { id: "information", label: "Informations" },
  { id: "guardian", label: "Tuteur" },
  { id: "medical", label: "Dossier médical" },
  { id: "documents", label: "Documents" },
  { id: "assessments", label: "Bilans" },
  { id: "appointments", label: "Rendez-vous" },
  { id: "sessions", label: "Séances" },
  { id: "plans", label: "Plans thérapeutiques" },
  { id: "payments", label: "Packages & Paiements" },
];

const assessmentStatuses = {
  DRAFT: { label: "Brouillon", variant: "secondary" },
  IN_PROGRESS: { label: "En cours", variant: "info" },
  AWAITING_INFORMATION: {
    label: "En attente d’informations",
    variant: "warning",
  },
  ANALYSIS: { label: "En analyse", variant: "warning" },
  FINALIZED: { label: "Finalisé", variant: "success" },
  CANCELLED: { label: "Annulé", variant: "danger" },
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
    variant: "success",
    description:
      "Actif : La prise en charge thérapeutique est actuellement en cours selon ce plan.",
  },
  PAUSED: {
    label: "En pause",
    variant: "warning",
    description:
      "En pause : Le suivi est temporairement suspendu (ex. vacances ou indisponibilité).",
  },
  COMPLETED: {
    label: "Terminé",
    variant: "info",
    description:
      "Terminé : Les objectifs prévus dans ce plan thérapeutique ont été achevés.",
  },
  CANCELLED: {
    label: "Annulé",
    variant: "danger",
    description: "Annulé : Le plan a été interrompu avant son terme.",
  },
};

export function PatientDetail({ clinicSlug, patientId, permissions }) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const [patient, setPatient] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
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
  const [therapyPlanForm, setTherapyPlanForm] = useState({
    title: "",
    status: "DRAFT",
    startDate: "",
    endDate: "",
    summary: "",
    assessmentId: "",
  });

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab) setActiveTab(tab);
  }, []);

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
    setAssessmentsLoading(true);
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

  function reloadPatient() {
    setIsLoading(true);
    setRefresh((value) => value + 1);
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

  if (isLoading && !patient) return <LoadingState />;

  const visibleTabs = tabs.filter(
    ({ id }) =>
      (id !== "documents" || permissions.canViewDocuments) &&
      (id !== "appointments" || permissions.canViewAppointments) &&
      (id !== "sessions" || permissions.canViewSessions) &&
      (id !== "plans" || permissions.canViewTherapyPlans),
  );
  const status = patientStatuses[patient?.status] ?? {
    label: patient?.status ?? "—",
    variant: "secondary",
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-row items-center justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold sm:text-2xl">
            {patient
              ? `${patient.firstName} ${patient.lastName}`
              : "Dossier patient"}
          </h2>
          {patient && <Badge variant={status.variant}>{status.label}</Badge>}
          {patient && <Badge variant="outline">{patient.patientCode}</Badge>}
        </div>

        <div className="shrink-0">
          <Button
            asChild
            variant="ghost"
            className="-mr-2 gap-1 text-muted hover:text-foreground sm:mr-0"
          >
            <Link href={`/${encodeURIComponent(clinicSlug)}/patients`}>
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Retour
            </Link>
          </Button>
        </div>
      </header>

      <ErrorBanner message={error} />

      {patient && (
        <>
          <nav
            aria-label="Sections du dossier patient"
            className="flex gap-2 overflow-x-auto border-b border-line pb-2"
          >
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-current={activeTab === tab.id ? "page" : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-primary text-primary-fg"
                    : "bg-surface text-fg hover:bg-surface-soft"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {activeTab === "overview" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <PatientSummary
                patient={patient}
                canUpdate={permissions.canUpdate}
                onEdit={openPatientEdit}
              />
              <GuardianSummary
                guardian={patient.guardian}
                canUpdate={permissions.canUpdate}
                onEdit={openGuardianEdit}
              />
            </div>
          )}

          {activeTab === "information" && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="min-w-0">
                  Informations du patient
                </CardTitle>
                {permissions.canUpdate && (
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0 self-end sm:self-auto"
                    onClick={openPatientEdit}
                  >
                    <Pencil aria-hidden="true" />
                    Modifier le patient
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <DefinitionList
                  items={[
                    ["Prénom", patient.firstName],
                    ["Nom", patient.lastName],
                    ["Genre", genderLabel(patient.gender)],
                    [
                      "Date de naissance",
                      patient.birthDate ? (
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>
                            {formatDate(patient.birthDate)}
                            {patient.birthDateApprox ? " (approximative)" : ""}
                          </span>
                          <Badge variant="secondary">
                            {patient.birthDateApprox ? "≈ " : ""}
                            {formatPatientAge(patient.birthDate)}
                          </Badge>
                        </span>
                      ) : (
                        "—"
                      ),
                    ],
                    [
                      "Statut",
                      <span
                        key="status"
                        className="flex flex-wrap items-center gap-2"
                      >
                        <Badge variant={status.variant}>{status.label}</Badge>
                        <Badge variant="outline">{patient.patientCode}</Badge>
                      </span>,
                    ],
                    ["Notes", patient.notes || "—"],
                  ]}
                />
              </CardContent>
            </Card>
          )}

          {activeTab === "guardian" && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="min-w-0">
                  Informations du tuteur
                </CardTitle>
                {permissions.canUpdate && (
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0 self-end sm:self-auto"
                    onClick={openGuardianEdit}
                  >
                    <Pencil aria-hidden="true" />
                    Modifier le tuteur
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <DefinitionList
                  items={[
                    ["Prénom", patient.guardian.firstName],
                    ["Nom", patient.guardian.lastName],
                    [
                      "Lien avec le patient",
                      patient.guardian.relationship || "—",
                    ],
                    ["Téléphone principal", patient.guardian.phonePrimary],
                    [
                      "Téléphone secondaire",
                      patient.guardian.phoneSecondary || "—",
                    ],
                    ["Adresse e-mail", patient.guardian.email || "—"],
                    ["Adresse", patient.guardian.address || "—"],
                    ["Notes", patient.guardian.notes || "—"],
                  ]}
                />
              </CardContent>
            </Card>
          )}

          {activeTab === "medical" && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="min-w-0">Dossier médical</CardTitle>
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
                <CardTitle className="min-w-0">Documents</CardTitle>
                {permissions.canUploadDocuments && (
                  <Button
                    type="button"
                    className="self-end sm:self-auto"
                    onClick={() => {
                      setDocumentError("");
                      setDocumentForm({
                        kind: "OTHER",
                        file: null,
                        visibleToGuardian: false,
                        notes: "",
                      });
                      setEditMode("upload");
                    }}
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
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle>Bilans</CardTitle>
                {permissions.canCreateAssessments && (
                  <Button
                    type="button"
                    className="w-full sm:w-auto"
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
                <div className="flex items-start gap-2 rounded-lg bg-info/10 px-3 py-3 text-sm text-info">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>
                    Les bilans regroupent les séances d’évaluation, les tests,
                    les observations cliniques et les conclusions du patient.
                  </p>
                </div>
                <ErrorBanner message={assessmentsError} />
                {assessmentsLoading ? (
                  <div
                    role="status"
                    className="flex items-center justify-center gap-2 py-8 text-sm text-muted"
                  >
                    <LoaderCircle
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    Chargement des bilans…
                  </div>
                ) : assessments.length ? (
                  assessments.map((assessment) => (
                    <article
                      key={assessment.id}
                      className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <ClipboardCheck
                            className="size-5"
                            aria-hidden="true"
                          />
                        </span>
                        <div className="min-w-0 space-y-2">
                          <p
                            className="truncate font-semibold"
                            title={assessment.title || "Bilan sans titre"}
                          >
                            {assessment.title || "Bilan sans titre"}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant={
                                assessmentStatuses[assessment.status]
                                  ?.variant ?? "outline"
                              }
                            >
                              {assessmentStatuses[assessment.status]?.label ??
                                "Statut inconnu"}
                            </Badge>
                            <span className="text-sm text-muted">
                              Créé le {formatDateTime(assessment.startedAt)}
                            </span>
                          </div>
                          {assessment.motif && (
                            <p className="line-clamp-2 text-sm text-muted">
                              {assessment.motif}
                            </p>
                          )}
                        </div>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}/assessments/${encodeURIComponent(assessment.id)}`}
                        >
                          Ouvrir le bilan
                        </Link>
                      </Button>
                    </article>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
                    <ClipboardCheck
                      className="mb-3 size-10 text-muted"
                      aria-hidden="true"
                    />
                    <h3 className="font-semibold">
                      Aucun bilan pour ce patient
                    </h3>
                    <p className="mt-1 max-w-md text-sm text-muted">
                      Créez un bilan pour structurer les évaluations,
                      observations et conclusions cliniques du patient.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "plans" && permissions.canViewTherapyPlans && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Plans thérapeutiques</CardTitle>
                {permissions.canCreateTherapyPlans && (
                  <Button
                    type="button"
                    className="w-full sm:w-auto"
                    onClick={() => setCreateTherapyPlanOpen(true)}
                  >
                    <Plus aria-hidden="true" />
                    Nouveau plan
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-2 rounded-lg bg-info/10 px-3 py-3 text-sm text-info">
                  <ClipboardList
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    Les plans thérapeutiques traduisent les constats du bilan en
                    objectifs et en étapes de prise en charge.
                  </p>
                </div>
                <ErrorBanner message={therapyPlansError} />
                {therapyPlansLoading ? (
                  <div
                    role="status"
                    className="flex items-center justify-center gap-2 py-8 text-sm text-muted"
                  >
                    <LoaderCircle
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    Chargement des plans thérapeutiques…
                  </div>
                ) : therapyPlans.length ? (
                  <div className="space-y-3">
                    {therapyPlans.map((plan) => {
                      const planStatus = therapyPlanStatuses[plan.status] ?? {
                        label: "Statut inconnu",
                        variant: "secondary",
                      };
                      return (
                        <article
                          key={plan.id}
                          className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                              <Target className="size-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 space-y-2">
                              <p
                                className="truncate font-semibold"
                                title={plan.title}
                              >
                                {plan.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge
                                  variant={planStatus.variant}
                                  title={planStatus.description}
                                >
                                  {planStatus.label}
                                </Badge>
                                <Tooltip
                                  content={`Période prévue du plan thérapeutique : du ${formatDate(plan.startDate)} au ${formatDate(plan.endDate)}`}
                                >
                                  <span className="text-sm text-muted">
                                    {formatDate(plan.startDate)} –{" "}
                                    {formatDate(plan.endDate)}
                                  </span>
                                </Tooltip>
                              </div>
                              {plan.changeReason && (
                                <Tooltip content="Motif enregistré lors de la dernière mise à jour du statut de ce plan">
                                  <p className="inline-flex items-center gap-1.5 text-sm text-muted italic">
                                    <MessageSquareText
                                      className="size-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      Raison du statut : {plan.changeReason}
                                    </span>
                                  </p>
                                </Tooltip>
                              )}
                              <p className="text-sm text-muted">
                                {plan.goals.length} objectif
                                {plan.goals.length === 1 ? "" : "s"}
                              </p>
                            </div>
                          </div>
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}/therapy-plans/${encodeURIComponent(plan.id)}`}
                            >
                              Ouvrir le plan
                            </Link>
                          </Button>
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
                    <h3 className="font-semibold">Aucun plan thérapeutique</h3>
                    <p className="mt-1 max-w-md text-sm text-muted">
                      Créez un plan pour organiser les objectifs et le suivi de
                      la prise en charge.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "payments" && (
            <Card>
              <CardHeader>
                <CardTitle>Packages &amp; Paiements</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted">
                  Disponible dans une étape ultérieure.
                </p>
              </CardContent>
            </Card>
          )}

          {(activeTab === "appointments" || activeTab === "sessions") && (
            <PatientAppointmentTabs
              activeTab={activeTab}
              clinicSlug={clinicSlug}
              patientId={patientId}
              patient={patient}
              permissions={permissions}
            />
          )}
        </>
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
    </section>
  );
}

function PatientSummary({ patient, canUpdate, onEdit }) {
  const status = patientStatuses[patient.status] ?? {
    label: patient.status,
    variant: "secondary",
  };
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="min-w-0">Patient</CardTitle>
        {canUpdate && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0 self-end sm:self-auto"
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" />
            Modifier le patient
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <DefinitionList
          items={[
            ["Nom complet", `${patient.firstName} ${patient.lastName}`],
            ["Genre", genderLabel(patient.gender)],
            [
              "Date de naissance",
              patient.birthDate ? (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    {formatDate(patient.birthDate)}
                    {patient.birthDateApprox ? " (approximative)" : ""}
                  </span>
                  <Badge variant="secondary">
                    {patient.birthDateApprox ? "≈ " : ""}
                    {formatPatientAge(patient.birthDate)}
                  </Badge>
                </span>
              ) : (
                "—"
              ),
            ],
            [
              "Statut",
              <span key="status" className="flex flex-wrap items-center gap-2">
                <Badge variant={status.variant}>{status.label}</Badge>
                <Badge variant="outline">{patient.patientCode}</Badge>
              </span>,
            ],
            ["Notes", patient.notes || "—"],
          ]}
        />
      </CardContent>
    </Card>
  );
}

function GuardianSummary({ guardian, canUpdate, onEdit }) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="min-w-0">Tuteur</CardTitle>
        {canUpdate && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0 self-end sm:self-auto"
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" />
            Modifier le tuteur
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <DefinitionList
          items={[
            ["Nom complet", `${guardian.firstName} ${guardian.lastName}`],
            ["Lien avec le patient", guardian.relationship || "—"],
            ["Téléphone principal", guardian.phonePrimary],
            ["Téléphone secondaire", guardian.phoneSecondary || "—"],
            ["Adresse e-mail", guardian.email || "—"],
          ]}
        />
      </CardContent>
    </Card>
  );
}

function DefinitionList({ items }) {
  return (
    <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
      {items.map(([label, value], index) => (
        <div
          key={`${label}-${index}`}
          className="min-w-0 rounded-lg border border-line/70 bg-surface-soft/50 p-3"
        >
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            {label}
          </dt>
          <dd className="mt-1 break-words text-sm font-medium">
            {value || "—"}
          </dd>
        </div>
      ))}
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
