"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  ClipboardList,
  PanelsTopLeft,
  FlaskConical,
  Activity,
  Stethoscope,
  FileText,
  LoaderCircle,
  Info,
  Tags,
  AlignLeft,
  CalendarDays,
  BadgeCheck,
  Hash,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/tooltip";
import {
  FieldError,
  getFieldError,
  RequiredFieldsNotice,
  RequiredLabel,
  SearchableSelect,
} from "@/components/shared/form-fields";
import { SessionDetail } from "@/components/cabinet/appointments";
import {
  Modal,
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  apiRequest,
  notifyToast,
  formatDateTime,
} from "@/components/owner/shared";

const sessionStatusLabels = {
  IN_PROGRESS: "En cours",
  COMPLETED: "Terminée",
  INTERRUPTED: "Interrompue",
};
const sessionKindLabels = {
  ASSESSMENT: "Bilan",
  THERAPY: "Thérapie",
  CONSULTATION: "Consultation",
  OTHER: "Autre",
};
const sessionRoleLabels = {
  INITIAL_INTERVIEW: "Entretien initial",
  TESTING: "Test",
  OBSERVATION: "Observation",
  FOLLOW_UP: "Suivi",
  OTHER: "Autre",
};
const appointmentTypeLabels = {
  ASSESSMENT_SESSION: "Bilan",
  INITIAL_CONSULTATION: "Consultation initiale",
  FOLLOW_UP: "Suivi",
  OTHER: "Autre",
};
const statusLabels = {
  DRAFT: "Brouillon",
  IN_PROGRESS: "En cours",
  AWAITING_INFORMATION: "En attente d’informations",
  ANALYSIS: "Analyse",
  FINALIZED: "Finalisé",
  CANCELLED: "Annulé",
};
const clinicalStatusLabels = {
  HYPOTHESIS: "Hypothèse",
  CONFIRMED: "Confirmé",
  RULED_OUT: "Écarté",
  UNDETERMINED: "Indéterminé",
};
const findingTypeLabels = {
  DIFFICULTY: "Difficulté",
  STRENGTH: "Force",
  OBSERVATION: "Observation",
};

export function AssessmentWorkspace({
  clinicSlug,
  patientId,
  assessmentId,
  permissions,
}) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const assessmentBase = `${base}/assessments/${encodeURIComponent(assessmentId)}`;
  const [assessment, setAssessment] = useState(null);
  const [references, setReferences] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeTab, setActiveTab] = useState("synthesis");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [form, setForm] = useState({});
  const [finalizeConfirm, setFinalizeConfirm] = useState(false);
  const [pendingUnlink, setPendingUnlink] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [unlinking, setUnlinking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isTabLoading, setIsTabLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  async function load() {
    setLoading(true);
    try {
      const [{ assessment: loaded }] = await Promise.all([
        apiRequest(assessmentBase),
      ]);
      setAssessment(loaded);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function fetchAssessment() {
      try {
        const { assessment: loaded } = await apiRequest(assessmentBase);
        if (active) {
          setAssessment(loaded);
          setError("");
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchAssessment();
    return () => {
      active = false;
    };
  }, [assessmentBase]);

  useEffect(() => {
    apiRequest(`${base}/clinical-references`)
      .then(({ domains }) => setReferences(domains))
      .catch(() => {});
    refreshAvailableSessions();
  }, [base, patientId]);

  async function refreshAvailableSessions() {
    try {
      const { sessions: rows } = await apiRequest(
        `${base}/sessions?patientId=${encodeURIComponent(patientId)}&unlinkedToAssessment=true&pageSize=100`,
      );
      setSessions(rows);
    } catch {
      setSessions([]);
    }
  }

  async function patchAssessment(payload) {
    setSaving(true);
    setIsTabLoading(true);
    try {
      await apiRequest(assessmentBase, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      await load();
      notifyToast("Le bilan a été enregistré.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
      setIsTabLoading(false);
    }
  }

  async function submitModal(event) {
    event.preventDefault();
    setSaving(true);
    setIsTabLoading(true);
    setFieldErrors({});
    try {
      const type = typeof modal === "string" ? modal : modal.type;
      const isEditing = type.startsWith("edit-");
      const itemType = isEditing ? type.slice(5) : type;
      const paths = {
        section: "sections",
        test: "tests",
        finding: "findings",
        diagnosis: "diagnoses",
      };
      if (itemType !== "session") {
        const path = `${assessmentBase}/${paths[itemType]}${isEditing ? `/${encodeURIComponent(modal.id)}` : ""}`;
        const payload =
          itemType === "test"
            ? {
                ...form,
                administeredAt: form.administeredAt
                  ? new Date(`${form.administeredAt}T12:00:00`).toISOString()
                  : null,
              }
            : form;
        await apiRequest(path, {
          method: isEditing ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`${assessmentBase}/sessions`, {
          method: "POST",
          body: JSON.stringify(form),
        });
      }
      setModal(null);
      setForm({});
      if (itemType === "session") await refreshAvailableSessions();
      await load();
      notifyToast(
        isEditing
          ? "Les modifications ont été enregistrées."
          : "L’élément a été ajouté.",
      );
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.details ?? {});
    } finally {
      setSaving(false);
      setIsTabLoading(false);
    }
  }

  async function unlinkSession(sessionId) {
    setUnlinking(true);
    setIsTabLoading(true);
    try {
      await apiRequest(
        `${assessmentBase}/sessions/${encodeURIComponent(sessionId)}`,
        { method: "DELETE" },
      );
      await refreshAvailableSessions();
      await load();
      notifyToast("Séance dissociée.");
      setPendingUnlink(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUnlinking(false);
      setIsTabLoading(false);
    }
  }

  async function generateDocument() {
    setSaving(true);
    setIsTabLoading(true);
    try {
      await apiRequest(`${assessmentBase}/documents`, { method: "POST" });
      await load();
      notifyToast("Le compte rendu a été généré.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
      setIsTabLoading(false);
    }
  }

  async function finalizeAssessment() {
    setSaving(true);
    setIsTabLoading(true);
    try {
      await apiRequest(`${assessmentBase}/finalize`, { method: "POST" });
      setFinalizeConfirm(false);
      await load();
      notifyToast("Le bilan a été finalisé.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
      setIsTabLoading(false);
    }
  }

  async function deleteItem() {
    if (!pendingDelete) return;
    setIsTabLoading(true);
    try {
      if (pendingDelete.type === "document") {
        await apiRequest(
          `${base}/clinical-documents/${encodeURIComponent(pendingDelete.id)}`,
          { method: "DELETE" },
        );
      } else {
        const paths = {
          section: "sections",
          test: "tests",
          finding: "findings",
          diagnosis: "diagnoses",
        };
        await apiRequest(
          `${assessmentBase}/${paths[pendingDelete.type]}/${encodeURIComponent(pendingDelete.id)}`,
          { method: "DELETE" },
        );
      }
      setPendingDelete(null);
      await load();
      notifyToast(
        pendingDelete.type === "document"
          ? "Le brouillon a été supprimé."
          : "L’élément a été supprimé.",
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsTabLoading(false);
    }
  }

  function editItem(type, item) {
    const values = {
      section: {
        title: item.title,
        content: item.content ?? "",
        type: item.type,
      },
      test: {
        name: item.name,
        score: item.score ?? "",
        scoreUnit: item.scoreUnit ?? "",
        administeredAt: item.administeredAt
          ? item.administeredAt.slice(0, 10)
          : "",
        rawResult: item.rawResult ?? "",
        interpretation: item.interpretation ?? "",
        notes: item.notes ?? "",
      },
      finding: {
        findingType: item.findingType,
        clinicalStatus: item.clinicalStatus,
        sectionId: item.sectionId ?? null,
        domainId: item.domainId ?? null,
        difficultyId: item.difficultyId ?? null,
        skillId: item.skillId ?? null,
        freeText: item.freeText,
        severity: item.severity ?? null,
      },
      diagnosis: {
        diagnosisCode: item.diagnosisCode ?? "",
        diagnosisLabel: item.diagnosisLabel,
        clinicalStatus: item.clinicalStatus,
        rationale: item.rationale ?? "",
        requiresReferral: item.requiresReferral,
        referralTo: item.referralTo ?? "",
      },
    };
    setForm(values[type]);
    setModal({ type: `edit-${type}`, id: item.id });
  }

  if (loading && !assessment) return <LoadingState />;
  if (!assessment) return <ErrorBanner message={error} />;
  const isFinalized = assessment.status === "FINALIZED";

  const tabs = [
    [
      "synthesis",
      "Synthèse",
      PanelsTopLeft,
      "Informations générales et séances associées",
    ],
    ["sections", "Sections", ClipboardList, "Contenu structuré du bilan"],
    ["tests", "Tests", FlaskConical, "Épreuves, scores et interprétations"],
    ["findings", "Observations", Activity, "Forces et difficultés observées"],
    [
      "diagnoses",
      "Diagnostic",
      Stethoscope,
      "Hypothèses et diagnostics retenus",
    ],
    ["document", "Compte rendu", FileText, "Générer et finaliser le document"],
  ];
  const modalType = modal
    ? typeof modal === "string"
      ? modal
      : modal.type
    : "";
  const modalItemType = modalType.startsWith("edit-")
    ? modalType.slice(5)
    : modalType;
  const isEditingModal = modalType.startsWith("edit-");
  const activeReferences = references.filter(
    (domain) => domain.isActive !== false,
  );
  const domainOptions = activeReferences.map((domain) => ({
    value: domain.id,
    label: domain.label,
  }));
  const difficultyOptions = activeReferences.flatMap((domain) =>
    (domain.difficulties ?? [])
      .filter((item) => item.isActive !== false)
      .map((item) => ({
        value: item.id,
        label: item.label,
        group: domain.label,
      })),
  );

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {assessment.patient.firstName} {assessment.patient.lastName}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold sm:text-2xl">
              {assessment.title || "Bilan"}
            </h2>
          </div>
        </div>
        <Button asChild variant="ghost" className="w-full sm:w-auto">
          <Link
            href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}?tab=assessments`}
          >
            <ArrowLeft aria-hidden="true" /> Retour au dossier
          </Link>
        </Button>
      </header>
      <ErrorBanner message={error} />
      <div className="grid gap-5 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav
          className="flex snap-x gap-1 overflow-x-auto rounded-xl bg-surface-soft p-1 lg:flex-col lg:overflow-visible"
          aria-label="Sections du bilan"
        >
          {tabs.map(([id, label, Icon, detail]) => {
            const selected = activeTab === id;
            return (
              <div
                key={id}
                className="shrink-0 snap-start lg:shrink [&>*]:w-full"
              >
                <Tooltip
                  content={`${label} : ${detail}. Consultez cette rubrique pour compléter, vérifier ou gérer les informations correspondantes au bilan.`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab(id)}
                    aria-current={selected ? "page" : undefined}
                    className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected
                        ? "bg-surface text-fg shadow-sm"
                        : "text-muted hover:bg-surface/60 hover:text-fg"
                    }`}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{label}</span>
                    <Info
                      className="ml-auto hidden size-3.5 opacity-60 lg:block"
                      aria-hidden="true"
                    />
                  </button>
                </Tooltip>
              </div>
            );
          })}
        </nav>
        <div className="min-w-0">
          {activeTab === "synthesis" && (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Synthèse</CardTitle>
                <Tooltip
                  content={`Statut du bilan : ${statusLabels[assessment.status] ?? assessment.status}`}
                >
                  <Badge>
                    {statusLabels[assessment.status] ?? assessment.status}
                  </Badge>
                </Tooltip>
              </CardHeader>
              <CardContent className="space-y-5">
                <TabLoading isLoading={isTabLoading} />
                <InfoAlert>
                  Remplissez le motif et associez les séances durant lesquelles
                  l&apos;évaluation a eu lieu.
                </InfoAlert>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span>Titre</span>
                    <Input
                      placeholder="Ex. Bilan orthophonique initial"
                      defaultValue={assessment.title ?? ""}
                      disabled={isFinalized || !permissions.canUpdate}
                      onBlur={(event) =>
                        event.target.value !== (assessment.title ?? "") &&
                        patchAssessment({ title: event.target.value || null })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span>Statut</span>
                    <select
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2"
                      value={assessment.status}
                      disabled={isFinalized || !permissions.canUpdate}
                      onChange={(event) =>
                        patchAssessment({ status: event.target.value })
                      }
                    >
                      {Object.entries(statusLabels)
                        .filter(([key]) => key !== "FINALIZED")
                        .map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
                <label className="block space-y-1 text-sm">
                  <span>Motif</span>
                  <textarea
                    placeholder="Décrivez la demande, les symptômes ou le contexte du bilan."
                    className="min-h-24 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:bg-surface-soft sm:text-sm"
                    defaultValue={assessment.motif ?? ""}
                    disabled={isFinalized || !permissions.canUpdate}
                    onBlur={(event) =>
                      event.target.value !== (assessment.motif ?? "") &&
                      patchAssessment({ motif: event.target.value || null })
                    }
                  />
                </label>
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-medium">Séances liées</h3>
                    {permissions.canUpdate && !isFinalized && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setForm({ role: "TESTING" });
                          setModal("session");
                        }}
                      >
                        <Plus /> Ajouter
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {assessment.sessions.length ? (
                      <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto overscroll-contain rounded-lg border border-line">
                        {assessment.sessions.map((link) => {
                          const session = link.session;
                          const appointmentLabel = session.appointment
                            ? (appointmentTypeLabels[
                                session.appointment.type
                              ] ?? "Autre")
                            : null;
                          return (
                            <li
                              key={link.id}
                              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 text-sm"
                            >
                              <span className="flex min-w-36 items-center gap-2 font-medium">
                                <Stethoscope
                                  className="size-4 text-primary"
                                  aria-hidden="true"
                                />
                                {sessionKindLabels[session.kind] ?? "Séance"}
                              </span>
                              <span className="text-muted">
                                {formatDateTime(session.startedAt)}
                              </span>
                              <Tooltip
                                content={`Statut de la séance : ${sessionStatusLabels[session.status] ?? "Statut inconnu"}`}
                              >
                                <Badge
                                  variant={
                                    session.status === "COMPLETED"
                                      ? "success"
                                      : session.status === "IN_PROGRESS"
                                        ? "warning"
                                        : "secondary"
                                  }
                                >
                                  {sessionStatusLabels[session.status] ??
                                    "Statut inconnu"}
                                </Badge>
                              </Tooltip>
                              <Tooltip
                                content={`Rôle dans le bilan : ${sessionRoleLabels[link.role] ?? link.role}`}
                              >
                                <Badge variant="outline">
                                  {sessionRoleLabels[link.role] ?? link.role}
                                </Badge>
                              </Tooltip>
                              <span className="text-muted">
                                {session.durationMinutes != null
                                  ? formatSessionDuration(
                                      session.durationMinutes,
                                    )
                                  : "Durée indisponible"}
                              </span>
                              <span className="text-muted">
                                {appointmentLabel ?? "Sans rendez-vous"}
                              </span>
                              {permissions.canViewSessions && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setSelectedSessionId(session.id)
                                  }
                                >
                                  Détail de la séance
                                </Button>
                              )}
                              {session.notes && (
                                <span className="w-full truncate text-xs text-muted">
                                  {session.notes}
                                </span>
                              )}
                              {permissions.canUpdate && !isFinalized && (
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="ms-auto text-danger hover:text-danger"
                                  aria-label="Dissocier la séance"
                                  title="Retirer cette séance de la liste du bilan sans supprimer la séance du dossier patient"
                                  onClick={() => setPendingUnlink(link)}
                                >
                                  <Trash2 />
                                </Button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <EmptyState
                        icon={Stethoscope}
                        title="Aucune séance liée"
                        description="Associez les séances qui ont contribué à cette évaluation."
                      />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "sections" && (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Sections</CardTitle>
                {permissions.canUpdate && !isFinalized && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setForm({ title: "", content: "", type: "TEXT" });
                      setModal("section");
                    }}
                  >
                    <Plus /> Ajouter
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <TabLoading isLoading={isTabLoading} />
                <InfoAlert>
                  Les sections sont des blocs de texte libre (ex: Observation
                  clinique, Anamnèse) pour rédiger vos notes qualitatives.
                </InfoAlert>
                {assessment.sections.length ? (
                  assessment.sections.map((section) => (
                    <div
                      key={section.id}
                      className="rounded-lg border border-line p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium">{section.title}</p>
                        {permissions.canUpdate && !isFinalized && (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Modifier la section"
                              title="Modifier le titre ou le contenu de cette section qualitative du bilan"
                              onClick={() => editItem("section", section)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="text-danger hover:text-danger"
                              aria-label="Supprimer la section"
                              title="Supprimer définitivement cette section et son texte du bilan"
                              onClick={() =>
                                setPendingDelete({
                                  type: "section",
                                  id: section.id,
                                  title: section.title,
                                })
                              }
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
                        {section.content || "—"}
                      </p>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    icon={ClipboardList}
                    title="Aucune section"
                    description="Créez un bloc de texte pour organiser vos notes qualitatives."
                  />
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "tests" && (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Tests</CardTitle>
                {permissions.canUpdate && !isFinalized && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setForm({
                        name: "",
                        score: "",
                        scoreUnit: "",
                        interpretation: "",
                      });
                      setModal("test");
                    }}
                  >
                    <Plus /> Ajouter
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <TabLoading isLoading={isTabLoading} />
                <InfoAlert>
                  Enregistrez ici les épreuves standardisées avec leurs scores
                  et interprétations.
                </InfoAlert>
                {assessment.tests.length ? (
                  assessment.tests.map((test) => (
                    <div
                      key={test.id}
                      className="rounded-lg border border-line p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium">{test.name}</p>
                        {permissions.canUpdate && !isFinalized && (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Modifier le test"
                              title="Modifier le nom du test, sa date de passation, son score ou son interprétation"
                              onClick={() => editItem("test", test)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="text-danger hover:text-danger"
                              aria-label="Supprimer le test"
                              title="Supprimer définitivement ce test et ses résultats du bilan"
                              onClick={() =>
                                setPendingDelete({
                                  type: "test",
                                  id: test.id,
                                  title: test.name,
                                })
                              }
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        )}
                      </div>
                      <p className="text-sm">
                        {test.score
                          ? `${test.score}${test.scoreUnit ? ` ${test.scoreUnit}` : ""}`
                          : "Score non renseigné"}
                      </p>
                      {test.interpretation && (
                        <p className="mt-1 text-sm text-muted">
                          {test.interpretation}
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <EmptyState
                    icon={FlaskConical}
                    title="Aucun test enregistré"
                    description="Ajoutez les épreuves administrées et leurs résultats."
                  />
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "findings" && (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Observations</CardTitle>
                {permissions.canUpdate && !isFinalized && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setForm({
                        findingType: "DIFFICULTY",
                        clinicalStatus: "HYPOTHESIS",
                        freeText: "",
                      });
                      setModal("finding");
                    }}
                  >
                    <Plus /> Ajouter
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <TabLoading isLoading={isTabLoading} />
                <InfoAlert>
                  Notez les difficultés ou les forces observées. Vous pouvez les
                  lier au référentiel clinique.
                </InfoAlert>
                {assessment.findings.length ? (
                  assessment.findings.map((finding) => (
                    <div
                      key={finding.id}
                      className="rounded-lg border border-line p-4"
                    >
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">
                            {findingTypeLabels[finding.findingType] ??
                              finding.findingType}
                          </Badge>
                          <Tooltip
                            content={`Statut clinique : ${clinicalStatusLabels[finding.clinicalStatus] ?? finding.clinicalStatus}`}
                          >
                            <Badge>
                              {clinicalStatusLabels[finding.clinicalStatus] ??
                                finding.clinicalStatus}
                            </Badge>
                          </Tooltip>
                        </div>
                        {permissions.canUpdate && !isFinalized && (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Modifier l’observation"
                              title="Modifier le type, le statut clinique, les références ou le texte de cette observation"
                              onClick={() => editItem("finding", finding)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="text-danger hover:text-danger"
                              aria-label="Supprimer l’observation"
                              title="Supprimer définitivement cette observation clinique du bilan"
                              onClick={() =>
                                setPendingDelete({
                                  type: "finding",
                                  id: finding.id,
                                  title: "cette observation",
                                })
                              }
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        )}
                      </div>
                      <p className="text-sm">{finding.freeText}</p>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    icon={Activity}
                    title="Aucune observation"
                    description="Consignez les faits cliniques observés pendant l’évaluation."
                  />
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "diagnoses" && (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Diagnostic</CardTitle>
                {permissions.canUpdate && !isFinalized && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setForm({
                        diagnosisLabel: "",
                        clinicalStatus: "HYPOTHESIS",
                        requiresReferral: false,
                      });
                      setModal("diagnosis");
                    }}
                  >
                    <Plus /> Ajouter
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <TabLoading isLoading={isTabLoading} />
                <InfoAlert>
                  Consignez vos conclusions cliniques. Un bilan peut contenir
                  plusieurs hypothèses ou diagnostics confirmés.
                </InfoAlert>
                {assessment.diagnoses.length ? (
                  assessment.diagnoses.map((diagnosis) => (
                    <div
                      key={diagnosis.id}
                      className="rounded-lg border border-line p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-medium">
                            {diagnosis.diagnosisCode
                              ? `${diagnosis.diagnosisCode} — `
                              : ""}
                            {diagnosis.diagnosisLabel}
                          </p>
                          <Tooltip
                            content={`Statut clinique : ${clinicalStatusLabels[diagnosis.clinicalStatus] ?? diagnosis.clinicalStatus}`}
                          >
                            <Badge className="mt-2">
                              {clinicalStatusLabels[diagnosis.clinicalStatus] ??
                                diagnosis.clinicalStatus}
                            </Badge>
                          </Tooltip>
                        </div>
                        {permissions.canUpdate && !isFinalized && (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Modifier le diagnostic"
                              title="Modifier l’intitulé, le statut clinique ou la justification de cette conclusion"
                              onClick={() => editItem("diagnosis", diagnosis)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="text-danger hover:text-danger"
                              aria-label="Supprimer le diagnostic"
                              title="Supprimer définitivement ce diagnostic ou cette hypothèse du bilan"
                              onClick={() =>
                                setPendingDelete({
                                  type: "diagnosis",
                                  id: diagnosis.id,
                                  title: diagnosis.diagnosisLabel,
                                })
                              }
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        )}
                      </div>
                      {diagnosis.rationale && (
                        <p className="mt-1 text-sm text-muted">
                          {diagnosis.rationale}
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <EmptyState
                    icon={Stethoscope}
                    title="Aucun diagnostic consigné"
                    description="Ajoutez une hypothèse ou une conclusion clinique."
                  />
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "document" && (
            <Card>
              <CardHeader>
                <CardTitle>Compte rendu</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <TabLoading isLoading={isTabLoading} />
                <InfoAlert>
                  Générez le document final à partir des données du bilan. Le
                  PDF sera téléchargeable.
                </InfoAlert>
                {assessment.documents?.length ? (
                  (() => {
                    const document = assessment.documents[0];
                    return (
                      <>
                        <div className="flex items-center gap-2">
                          <Tooltip
                            content={`Statut du compte rendu : ${document.status === "DRAFT" ? "Brouillon" : document.status}`}
                          >
                            <Badge>
                              {document.status === "DRAFT"
                                ? "Brouillon"
                                : document.status}
                            </Badge>
                          </Tooltip>
                          <span className="text-sm text-muted">
                            {document.title}
                          </span>
                        </div>
                        {permissions.canViewDocuments && (
                          <Button asChild variant="outline">
                            <a
                              title="Ouvrir le compte rendu PDF dans un nouvel onglet"
                              href={`${base}/clinical-documents/${encodeURIComponent(document.id)}/pdf`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Télécharger le PDF
                            </a>
                          </Button>
                        )}
                        {permissions.canFinalize && !isFinalized && (
                          <Button
                            variant="success"
                            title="Verrouiller le bilan et le marquer comme finalisé"
                            onClick={() => setFinalizeConfirm(true)}
                          >
                            Finaliser le bilan
                          </Button>
                        )}
                        {document.status === "DRAFT" &&
                          permissions.canCreateDocuments && (
                            <Button
                              variant="destructive"
                              title="Supprimer définitivement le brouillon du compte rendu"
                              onClick={() =>
                                setPendingDelete({
                                  type: "document",
                                  id: document.id,
                                  title: document.title,
                                })
                              }
                            >
                              <Trash2 /> Supprimer le brouillon
                            </Button>
                          )}
                      </>
                    );
                  })()
                ) : (
                  <>
                    <EmptyState
                      icon={FileText}
                      title="Aucun compte rendu"
                      description="Générez un brouillon PDF à partir des informations saisies dans le bilan."
                    />
                    {permissions.canCreateDocuments && (
                      <Button
                        disabled={isTabLoading}
                        title="Créer un compte rendu PDF à partir des informations saisies dans le bilan"
                        onClick={generateDocument}
                      >
                        {isTabLoading && (
                          <LoaderCircle
                            className="animate-spin"
                            aria-hidden="true"
                          />
                        )}
                        {isTabLoading
                          ? "Génération…"
                          : "Générer le compte rendu"}
                      </Button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {modal && (
        <Modal
          title={
            modalItemType === "session"
              ? "Lier une séance"
              : `${isEditingModal ? "Modifier" : "Ajouter"} ${
                  {
                    section: "une section",
                    test: "un test",
                    finding: "une observation",
                    diagnosis: "un diagnostic",
                  }[modalItemType]
                }`
          }
          onClose={() => !saving && setModal(null)}
        >
          <form className="space-y-4" onSubmit={submitModal}>
            <RequiredFieldsNotice />
            {error && <ErrorBanner message={error} />}
            <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ClipboardList className="size-4" aria-hidden="true" />
              </span>
              <p className="pt-1">
                {modalItemType === "finding"
                  ? "Consignez un fait clinique observé et associez-le, si utile, à un domaine ou une difficulté de référence."
                  : `Complétez les informations utiles pour ${modalItemType === "test" ? "documenter l’épreuve et ses résultats" : modalItemType === "section" ? "structurer le contenu qualitatif du bilan" : modalItemType === "diagnosis" ? "consigner une hypothèse ou une conclusion clinique" : "associer une séance au bilan"}.`}
              </p>
            </div>
            {modalItemType === "section" && (
              <>
                <label className="block space-y-1 text-sm">
                  <span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileText
                        className="size-4 text-muted"
                        aria-hidden="true"
                      />
                      Titre <RequiredMark />
                    </span>
                  </span>
                  <Input
                    placeholder="Ex. Langage oral"
                    value={form.title ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, title: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <AlignLeft
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Contenu
                  </span>
                  <textarea
                    placeholder="Ajoutez les éléments utiles pour cette section…"
                    className="min-h-32 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base placeholder:text-muted sm:text-sm"
                    value={form.content ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, content: event.target.value })
                    }
                  />
                </label>
              </>
            )}
            {modalItemType === "test" && (
              <>
                <label className="block space-y-1 text-sm">
                  <span>
                    <span className="inline-flex items-center gap-1.5">
                      <FlaskConical
                        className="size-4 text-muted"
                        aria-hidden="true"
                      />
                      Nom du test <RequiredMark />
                    </span>
                  </span>
                  <Input
                    placeholder="Ex. Épreuve de dénomination"
                    value={form.name ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                    required
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <BadgeCheck
                        className="size-4 text-muted"
                        aria-hidden="true"
                      />
                      Score
                    </span>
                    <Input
                      placeholder="Ex. 18"
                      inputMode="decimal"
                      value={form.score ?? ""}
                      onChange={(event) =>
                        setForm({ ...form, score: event.target.value })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <Hash className="size-4 text-muted" aria-hidden="true" />
                      Unité
                    </span>
                    <Input
                      placeholder="Ex. /20, percentile"
                      value={form.scoreUnit ?? ""}
                      onChange={(event) =>
                        setForm({ ...form, scoreUnit: event.target.value })
                      }
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Date de passation
                  </span>
                  <Input
                    type="date"
                    value={form.administeredAt ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, administeredAt: event.target.value })
                    }
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <AlignLeft
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Interprétation
                  </span>
                  <textarea
                    placeholder="Contexte, résultats et interprétation clinique…"
                    className="min-h-24 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base placeholder:text-muted sm:text-sm"
                    value={form.interpretation ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, interpretation: event.target.value })
                    }
                  />
                </label>
              </>
            )}
            {modalItemType === "finding" && (
              <>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <Tags className="size-4 text-muted" aria-hidden="true" />
                    Type
                  </span>
                  <select
                    className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2"
                    value={form.findingType ?? "DIFFICULTY"}
                    onChange={(event) =>
                      setForm({ ...form, findingType: event.target.value })
                    }
                  >
                    <option value="DIFFICULTY">Difficulté</option>
                    <option value="STRENGTH">Force</option>
                    <option value="OBSERVATION">Observation</option>
                  </select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <BadgeCheck
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Statut clinique
                  </span>
                  <select
                    className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2"
                    value={form.clinicalStatus ?? "HYPOTHESIS"}
                    onChange={(event) =>
                      setForm({ ...form, clinicalStatus: event.target.value })
                    }
                  >
                    {Object.entries(clinicalStatusLabels).map(
                      ([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <PanelsTopLeft
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Domaine clinique
                  </span>
                  <SearchableSelect
                    id="assessment-finding-domain"
                    label="Domaine clinique"
                    options={domainOptions}
                    value={form.domainId ?? ""}
                    placeholder="Rechercher un domaine…"
                    emptyOptionLabel="Aucun domaine renseigné"
                    onChange={(value) =>
                      setForm({
                        ...form,
                        domainId: value || null,
                        difficultyId: null,
                        skillId: null,
                      })
                    }
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <Tags className="size-4 text-muted" aria-hidden="true" />
                    Difficulté clinique
                  </span>
                  <SearchableSelect
                    id="assessment-finding-difficulty"
                    label="Difficulté clinique"
                    options={difficultyOptions}
                    value={form.difficultyId ?? ""}
                    placeholder="Rechercher une difficulté…"
                    emptyOptionLabel="Aucune difficulté renseignée"
                    onChange={(value) =>
                      setForm({ ...form, difficultyId: value || null })
                    }
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>
                    <span className="inline-flex items-center gap-1.5">
                      <Activity
                        className="size-4 text-muted"
                        aria-hidden="true"
                      />
                      Observation <RequiredMark />
                    </span>
                  </span>
                  <textarea
                    placeholder="Décrivez un fait observé, avec son contexte si utile…"
                    className="min-h-24 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base placeholder:text-muted sm:text-sm"
                    value={form.freeText ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, freeText: event.target.value })
                    }
                    required
                  />
                </label>
              </>
            )}
            {modalItemType === "diagnosis" && (
              <>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <Hash className="size-4 text-muted" aria-hidden="true" />
                    Code (facultatif)
                  </span>
                  <Input
                    placeholder="Ex. F80.2"
                    value={form.diagnosisCode ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, diagnosisCode: event.target.value })
                    }
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>Statut clinique</span>
                  <select
                    className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2"
                    value={form.clinicalStatus ?? "HYPOTHESIS"}
                    onChange={(event) =>
                      setForm({ ...form, clinicalStatus: event.target.value })
                    }
                  >
                    {Object.entries(clinicalStatusLabels).map(
                      ([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span>
                    <span className="inline-flex items-center gap-1.5">
                      <Stethoscope
                        className="size-4 text-muted"
                        aria-hidden="true"
                      />
                      Diagnostic <RequiredMark />
                    </span>
                  </span>
                  <Input
                    placeholder="Intitulé du diagnostic ou de l’hypothèse"
                    value={form.diagnosisLabel ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, diagnosisLabel: event.target.value })
                    }
                    required
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <AlignLeft
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Justification
                  </span>
                  <textarea
                    placeholder="Éléments cliniques qui motivent cette conclusion…"
                    className="min-h-24 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base placeholder:text-muted sm:text-sm"
                    value={form.rationale ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, rationale: event.target.value })
                    }
                  />
                </label>
              </>
            )}
            {modalItemType === "session" && (
              <>
                <label className="block space-y-1 text-sm">
                  <span>
                    <span className="inline-flex items-center gap-1.5">
                      <UserRound
                        className="size-4 text-muted"
                        aria-hidden="true"
                      />
                      Séance <RequiredMark />
                    </span>
                  </span>
                  <select
                    className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2"
                    value={form.sessionId ?? ""}
                    onChange={(event) =>
                      setForm({ ...form, sessionId: event.target.value })
                    }
                    required
                  >
                    <option value="">Choisir une séance…</option>
                    {sessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        Séance de type{" "}
                        {sessionKindLabels[session.kind] ?? "Autre"}, le{" "}
                        {formatDateTime(session.startedAt)}, terminée après{" "}
                        {formatSessionDuration(session.durationMinutes)}
                        {session.appointment
                          ? `, rendez-vous ${session.appointment.type === "ASSESSMENT_SESSION" ? "bilan" : session.appointment.type === "INITIAL_CONSULTATION" ? "consultation initiale" : session.appointment.type === "FOLLOW_UP" ? "suivi" : "autre"}`
                          : ", sans rendez-vous"}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound
                      className="size-4 text-muted"
                      aria-hidden="true"
                    />
                    Rôle dans le bilan
                  </span>
                  <select
                    className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2"
                    value={form.role ?? "TESTING"}
                    onChange={(event) =>
                      setForm({ ...form, role: event.target.value })
                    }
                  >
                    <option value="INITIAL_INTERVIEW">Entretien initial</option>
                    <option value="TESTING">Test</option>
                    <option value="OBSERVATION">Observation</option>
                    <option value="FOLLOW_UP">Suivi</option>
                    <option value="OTHER">Autre</option>
                  </select>
                </label>
              </>
            )}
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModal(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {saving
                  ? "Enregistrement…"
                  : isEditingModal
                    ? "Enregistrer"
                    : "Ajouter"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {finalizeConfirm && (
        <ConfirmDialog
          title="Finaliser le bilan"
          description="Le bilan ne pourra plus être modifié après sa finalisation."
          confirmLabel="Finaliser"
          variant="success"
          onConfirm={finalizeAssessment}
          onCancel={() => setFinalizeConfirm(false)}
          isLoading={saving}
        />
      )}
      {pendingUnlink && (
        <ConfirmDialog
          title="Dissocier cette séance ?"
          description={`La séance du ${formatDateTime(pendingUnlink.session.startedAt)} sera retirée de ce bilan. La séance elle-même sera conservée.`}
          confirmLabel="Dissocier"
          variant="destructive"
          onConfirm={() => unlinkSession(pendingUnlink.sessionId)}
          onCancel={() => setPendingUnlink(null)}
          isLoading={unlinking}
        />
      )}
      {pendingDelete && (
        <ConfirmDialog
          title={
            pendingDelete.type === "document"
              ? "Supprimer ce brouillon ?"
              : "Supprimer cet élément ?"
          }
          description={
            pendingDelete.type === "document"
              ? `Le brouillon « ${pendingDelete.title} » sera supprimé et ne sera plus accessible.`
              : `« ${pendingDelete.title} » sera supprimé définitivement du bilan. Cette action est irréversible.`
          }
          confirmLabel="Supprimer"
          variant="destructive"
          onConfirm={deleteItem}
          onCancel={() => setPendingDelete(null)}
          isLoading={isTabLoading}
        />
      )}
      {selectedSessionId && (
        <SessionDetail
          base={base}
          sessionId={selectedSessionId}
          permissions={permissions}
          onClose={() => setSelectedSessionId(null)}
        />
      )}
    </section>
  );
}

function TabLoading({ isLoading }) {
  if (!isLoading) return null;
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-muted">
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      Mise à jour en cours…
    </div>
  );
}

function InfoAlert({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-info/10 p-3 text-sm text-info">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {children}
    </div>
  );
}

function FormField({ id, label, Icon, required = false, error, children }) {
  return (
    <div className="space-y-1.5">
      <RequiredLabel htmlFor={id} required={required}>
        <span className="inline-flex items-center gap-1.5">
          {Icon && <Icon className="size-4 text-muted" aria-hidden="true" />}
          {label}
        </span>
      </RequiredLabel>
      {children}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line px-5 py-9 text-center">
      <Icon className="mb-3 size-10 text-muted/60" aria-hidden="true" />
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{description}</p>
    </div>
  );
}

function RequiredMark() {
  return (
    <span
      className="text-danger"
      aria-label="obligatoire"
      title="Champ obligatoire"
    >
      *
    </span>
  );
}

function formatSessionDuration(minutes) {
  if (minutes == null) return "durée indisponible";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (remainder === 0) return `${hours} h`;
  return `${hours} h ${remainder} min`;
}

function SessionMeta({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}
