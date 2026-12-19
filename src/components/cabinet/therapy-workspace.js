"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlignLeft,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FileClock,
  Info,
  MessageSquareText,
  Pencil,
  Plus,
  RefreshCw,
  Target,
  Tags,
  Trash2,
  User,
  LoaderCircle,
  Eye,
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
  SearchableSelect,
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
import { flattenActivities, findActivity } from "@/lib/activities-library";

const planStatuses = {
  DRAFT: {
    label: "Brouillon",
    variant: "secondary",
    description:
      "Brouillon : Plan en préparation, la prise en charge n’a pas encore commencé.",
  },
  ACTIVE: {
    label: "Actif",
    variant: "teal",
    description:
      "Actif : La rééducation est actuellement en cours selon ce plan thérapeutique.",
  },
  PAUSED: {
    label: "En pause",
    variant: "info",
    description:
      "En pause : Prise en charge temporairement suspendue (ex. vacances, indisponibilité).",
  },
  COMPLETED: {
    label: "Terminé",
    variant: "olive",
    description: "Terminé : Les objectifs du plan thérapeutique sont achevés.",
  },
  CANCELLED: {
    label: "Annulé",
    variant: "coral",
    description: "Annulé : Ce plan a été arrêté avant son terme.",
  },
};

const assessmentStatusLabels = {
  DRAFT: "Brouillon",
  IN_PROGRESS: "En cours",
  AWAITING_INFORMATION: "En attente d’informations",
  ANALYSIS: "En analyse",
  FINALIZED: "Finalisé",
  CANCELLED: "Annulé",
};

const goalStatuses = {
  NOT_STARTED: {
    label: "À commencer",
    variant: "secondary",
    description:
      "À commencer : Cet objectif n’a pas encore été abordé en séance.",
  },
  IN_PROGRESS: {
    label: "En cours",
    variant: "teal",
    description: "En cours : La thérapie pour cet objectif est active.",
  },
  ACHIEVED: {
    label: "Atteint",
    variant: "success",
    description:
      "Atteint : L’objectif fixé a été pleinement acquis en rééducation.",
  },
  PARTIALLY_ACHIEVED: {
    label: "Partiellement atteint",
    variant: "info",
    description:
      "Partiellement atteint : Des progrès sont observés, mais l’objectif reste à consolider.",
  },
  ABANDONED: {
    label: "Abandonné",
    variant: "coral",
    description:
      "Abandonné : Cet objectif a été retiré ou jugé non prioritaire pour la suite du suivi.",
  },
};

const emptyPlanForm = {
  title: "",
  status: "DRAFT",
  startDate: "",
  endDate: "",
  summary: "",
  assessmentId: "",
};

const emptyGoalForm = {
  title: "",
  description: "",
  status: "NOT_STARTED",
  targetDate: "",
  skillId: "",
  difficultyId: "",
};

export function TherapyWorkspace({
  clinicSlug,
  patientId,
  planId,
  permissions,
}) {
  const router = useRouter();
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const planBase = `${base}/therapy-plans/${encodeURIComponent(planId)}`;
  const [plan, setPlan] = useState(null);
  const [references, setReferences] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [planModal, setPlanModal] = useState(false);
  const [goalModal, setGoalModal] = useState(null);
  const [planForm, setPlanForm] = useState(emptyPlanForm);
  const [goalForm, setGoalForm] = useState(emptyGoalForm);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [expandedRevision, setExpandedRevision] = useState(null);
  const [statusModal, setStatusModal] = useState(false);
  const [statusForm, setStatusForm] = useState({
    status: "",
    changeReason: "",
  });
  const [goalAssignments, setGoalAssignments] = useState([]);
  const [goalAssignmentModal, setGoalAssignmentModal] = useState(null);
  const [goalAssignmentForm, setGoalAssignmentForm] = useState({
    activityKey: "",
    repetitions: "",
    dueDate: "",
    specificNotes: "",
  });

  useEffect(() => {
    let active = true;
    async function loadWorkspace() {
      const requests = [
        apiRequest(planBase),
        apiRequest(`${base}/clinical-references`),
        permissions.canViewAssessments
          ? apiRequest(
              `${base}/assessments?patientId=${encodeURIComponent(patientId)}`,
            )
          : Promise.resolve({ assessments: [] }),
      ];
      const results = await Promise.allSettled(requests);
      if (!active) return;
      const [planResult, referencesResult, assessmentsResult] = results;
      if (planResult.status === "fulfilled") {
        setPlan(planResult.value.therapyPlan);
        setError("");
      } else {
        setError(planResult.reason.message);
      }
      if (referencesResult.status === "fulfilled") {
        setReferences(referencesResult.value.domains);
      } else if (permissions.canManageGoals) {
        setError(referencesResult.reason.message);
      }
      if (assessmentsResult.status === "fulfilled") {
        setAssessments(assessmentsResult.value.assessments);
      } else if (permissions.canViewAssessments) {
        setError(assessmentsResult.reason.message);
      }
      setLoading(false);
    }
    loadWorkspace();
    return () => {
      active = false;
    };
  }, [
    base,
    patientId,
    permissions.canManageGoals,
    permissions.canViewAssessments,
    planBase,
    refresh,
  ]);

  useEffect(() => {
    if (!permissions.canViewActivities) return undefined;
    let active = true;
    apiRequest(
      `${base}/activities/assignments?patientId=${encodeURIComponent(patientId)}`,
    )
      .then(({ assignments }) => {
        if (active) setGoalAssignments(assignments);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [base, patientId, permissions.canViewActivities, refresh]);

  const skillOptions = useMemo(
    () =>
      references
        .filter((domain) => domain.isActive !== false)
        .flatMap((domain) =>
          (domain.skills ?? [])
            .filter((skill) => skill.isActive)
            .map((skill) => ({
              value: skill.id,
              label: skill.label,
              group: domain.label,
            })),
        ),
    [references],
  );
  const difficultyOptions = useMemo(
    () =>
      references
        .filter((domain) => domain.isActive !== false)
        .flatMap((domain) =>
          (domain.difficulties ?? [])
            .filter((difficulty) => difficulty.isActive)
            .map((difficulty) => ({
              value: difficulty.id,
              label: difficulty.label,
              group: domain.label,
            })),
        ),
    [references],
  );

  function openPlanEditor() {
    setFieldErrors({});
    setPlanForm({
      title: plan.title ?? "",
      status: plan.status,
      startDate: plan.startDate
        ? new Date(plan.startDate).toISOString().slice(0, 10)
        : "",
      endDate: plan.endDate
        ? new Date(plan.endDate).toISOString().slice(0, 10)
        : "",
      summary: plan.summary ?? "",
      assessmentId: plan.assessmentId ?? "",
    });
    setPlanModal(true);
  }

  function openStatusModal() {
    setFieldErrors({});
    setStatusForm({ status: plan.status, changeReason: "" });
    setStatusModal(true);
  }

  async function saveStatus(event) {
    event.preventDefault();
    if (statusForm.status === plan.status) {
      setStatusModal(false);
      return;
    }
    const requiresReason =
      statusForm.status === "PAUSED" || statusForm.status === "CANCELLED";
    if (requiresReason && !statusForm.changeReason.trim()) {
      setFieldErrors({
        changeReason: "La raison du changement est requise pour ce statut.",
      });
      return;
    }
    setIsSaving(true);
    setFieldErrors({});
    try {
      await apiRequest(planBase, {
        method: "PATCH",
        body: JSON.stringify({
          status: statusForm.status,
          changeReason: statusForm.changeReason || null,
        }),
      });
      setStatusModal(false);
      setRefresh((value) => value + 1);
      notifyToast("Le statut du plan a été mis à jour.");
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.details ?? {});
    } finally {
      setIsSaving(false);
    }
  }

  function openGoalEditor(goal = null) {
    setFieldErrors({});
    setGoalForm(
      goal
        ? {
            title: goal.title,
            description: goal.description ?? "",
            status: goal.status,
            targetDate: goal.targetDate
              ? new Date(goal.targetDate).toISOString().slice(0, 10)
              : "",
            skillId: goal.skillId ?? "",
            difficultyId: goal.difficultyId ?? "",
          }
        : emptyGoalForm,
    );
    setGoalModal(goal ?? true);
  }

  async function savePlan(event) {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    try {
      await apiRequest(planBase, {
        method: "PATCH",
        body: JSON.stringify({
          title: planForm.title,
          status: planForm.status,
          startDate: planForm.startDate || null,
          endDate: planForm.endDate || null,
          summary: planForm.summary || null,
          assessmentId: planForm.assessmentId || null,
        }),
      });
      setPlanModal(false);
      setRefresh((value) => value + 1);
      notifyToast("Le plan thérapeutique a été enregistré.");
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.details ?? {});
    } finally {
      setIsSaving(false);
    }
  }

  async function saveGoal(event) {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    const editing = typeof goalModal === "object";
    try {
      await apiRequest(
        editing
          ? `${planBase}/goals/${encodeURIComponent(goalModal.id)}`
          : `${planBase}/goals`,
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({
            title: goalForm.title,
            description: goalForm.description || null,
            status: goalForm.status,
            targetDate: goalForm.targetDate || null,
            skillId: goalForm.skillId || null,
            difficultyId: goalForm.difficultyId || null,
          }),
        },
      );
      setGoalModal(null);
      setRefresh((value) => value + 1);
      notifyToast(
        editing ? "L’objectif a été modifié." : "L’objectif a été ajouté.",
      );
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.details ?? {});
    } finally {
      setIsSaving(false);
    }
  }

  async function saveGoalActivity(event) {
    event.preventDefault();
    if (!goalAssignmentModal || !goalAssignmentForm.activityKey) return;
    const activity = findActivity(goalAssignmentForm.activityKey);
    setIsSaving(true);
    try {
      await apiRequest(`${base}/activities/assignments`, {
        method: "POST",
        body: JSON.stringify({
          patientId,
          activityKey: goalAssignmentForm.activityKey,
          therapyGoalId: goalAssignmentModal.id,
          repetitions:
            activity?.assignmentConfig?.askRepetitions &&
            goalAssignmentForm.repetitions
              ? Number(goalAssignmentForm.repetitions)
              : null,
          dueDate: goalAssignmentForm.dueDate || null,
          specificNotes: goalAssignmentForm.specificNotes || null,
        }),
      });
      setGoalAssignmentModal(null);
      setRefresh((value) => value + 1);
      notifyToast("Activité assignée à l’objectif.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function changeGoalStatus(goal) {
    const status = goal.status === "NOT_STARTED" ? "IN_PROGRESS" : "ACHIEVED";
    setIsSaving(true);
    try {
      await apiRequest(`${planBase}/goals/${encodeURIComponent(goal.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRefresh((value) => value + 1);
      notifyToast(
        `Objectif marqué « ${goalStatuses[status]?.label ?? status} ».`,
      );
    } catch (requestError) {
      setError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setIsSaving(true);
    try {
      const url =
        pendingDelete.type === "plan"
          ? planBase
          : `${planBase}/goals/${encodeURIComponent(pendingDelete.item.id)}`;
      await apiRequest(url, { method: "DELETE" });
      if (pendingDelete.type === "plan") {
        notifyToast("Le plan thérapeutique a été supprimé.");
        router.push(
          `/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}?tab=plans`,
        );
      } else {
        notifyToast("L’objectif a été supprimé.");
        setRefresh((value) => value + 1);
      }
      setPendingDelete(null);
    } catch (requestError) {
      setError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  if (loading && !plan) return <LoadingState />;
  if (!plan)
    return (
      <section className="space-y-4">
        <ErrorBanner message={error || "Plan thérapeutique introuvable."} />
      </section>
    );

  const status = planStatuses[plan.status] ?? {
    label: "Statut inconnu",
    variant: "secondary",
  };
  const patientName = `${plan.patient.firstName} ${plan.patient.lastName}`;

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ClipboardList className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <Tooltip
              content={`Patient concerné par ce plan thérapeutique : ${patientName}`}
            >
              <span className="block truncate text-sm text-muted">
                {patientName}
              </span>
            </Tooltip>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold sm:text-2xl">
                <Tooltip
                  content={`Intitulé du plan thérapeutique : ${plan.title}`}
                >
                  <span>{plan.title}</span>
                </Tooltip>
              </h1>
              <Badge
                variant={status.variant}
                title={
                  plan.changeReason
                    ? `${status.description} Raison actuelle : ${plan.changeReason}`
                    : status.description
                }
              >
                {status.label}
              </Badge>
            </div>
          </div>
        </div>
        <Button asChild variant="outline" className="w-full sm:w-auto">
          <Link
            href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}?tab=plans`}
          >
            <ArrowLeft aria-hidden="true" />
            Retour au dossier
          </Link>
        </Button>
      </header>

      <ErrorBanner message={error} />

      <div className="grid gap-5 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav
          className="flex snap-x gap-1 overflow-x-auto rounded-xl bg-surface-soft p-1 lg:flex-col lg:overflow-visible"
          aria-label="Sections du plan thérapeutique"
        >
          {[
            {
              id: "overview",
              label: "Synthèse",
              Icon: ClipboardList,
              detail:
                "Vue d’ensemble : dates, statut, motif et bilan orthophonique lié",
            },
            {
              id: "goals",
              label: "Objectifs",
              Icon: Target,
              detail:
                "Objectifs cliniques mesurables associés au référentiel de prise en charge",
            },
            {
              id: "revisions",
              label: "Historique",
              Icon: FileClock,
              detail:
                "Journal complet des modifications et évolutions de statut pour la traçabilité",
            },
          ].map(({ id, label, Icon, detail }) => {
            const selected = activeTab === id;
            return (
              <div
                key={id}
                className="shrink-0 snap-start lg:shrink [&>*]:w-full"
              >
                <Tooltip content={detail}>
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
          {activeTab === "overview" && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Synthèse du plan</CardTitle>
                {permissions.canUpdatePlan && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      title="Mettre à jour uniquement le statut du plan (ex. Actif, En pause, Terminé) et consigner un motif dans l’historique"
                      onClick={openStatusModal}
                    >
                      <RefreshCw aria-hidden="true" />
                      Changer le statut
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      title="Modifier le titre, les dates, le résumé ou le bilan lié à ce plan thérapeutique"
                      onClick={openPlanEditor}
                    >
                      <Pencil aria-hidden="true" />
                      Modifier le plan
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-5">
                <InfoAlert>
                  Définissez le cadre général de la prise en charge. Vous pouvez
                  lier ce plan à un bilan ou le créer directement.
                </InfoAlert>
                <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">
                        Statut actuel :
                      </span>
                      <Badge
                        variant={status.variant}
                        title={status.description}
                      >
                        {status.label}
                      </Badge>
                    </div>
                    {plan.changeReason && (
                      <Tooltip content="Motif enregistré lors du dernier changement de statut pour ce plan">
                        <p className="inline-flex items-center gap-1.5 text-sm text-muted italic">
                          <MessageSquareText
                            className="size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Raison : {plan.changeReason}</span>
                        </p>
                      </Tooltip>
                    )}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <DataPoint
                    label="Date de début"
                    value={formatDate(plan.startDate)}
                    icon={CalendarDays}
                    tooltip="Date prévue pour le démarrage effectif de la rééducation"
                  />
                  <DataPoint
                    label="Date de fin"
                    value={formatDate(plan.endDate)}
                    icon={CalendarDays}
                    tooltip="Date prévisionnelle de réévaluation ou de fin de prise en charge"
                  />
                </div>
                <div className="rounded-xl border border-line p-4">
                  <p className="mb-2 text-sm font-medium">Résumé</p>
                  <p className="whitespace-pre-wrap text-sm text-muted">
                    {plan.summary || "Aucun résumé renseigné."}
                  </p>
                </div>
                <div className="rounded-xl border border-line p-4">
                  <p className="mb-2 text-sm font-medium">Bilan associé</p>
                  {plan.assessment ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <Tooltip content="Bilan orthophonique sur lequel s’appuie ce plan thérapeutique">
                        <span className="min-w-0 truncate text-sm text-muted">
                          {formatDate(plan.assessment.startedAt)} —{" "}
                          {plan.assessment.title || "Bilan sans titre"} (
                          {assessmentStatusLabels[plan.assessment.status] ??
                            "Statut inconnu"}
                          )
                        </span>
                      </Tooltip>
                      <Button asChild variant="outline" size="sm">
                        <Link
                          href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(patientId)}/assessments/${encodeURIComponent(plan.assessment.id)}`}
                        >
                          Ouvrir le bilan
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm text-muted">
                      Aucun bilan associé à ce plan.
                    </p>
                  )}
                </div>
                {permissions.canDeletePlan && (
                  <div className="flex justify-end border-t border-line pt-4">
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() =>
                        setPendingDelete({ type: "plan", item: plan })
                      }
                    >
                      <Trash2 aria-hidden="true" />
                      Supprimer le plan
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "goals" && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>Objectifs thérapeutiques</CardTitle>
                {permissions.canManageGoals && (
                  <Button type="button" onClick={() => openGoalEditor()}>
                    <Plus aria-hidden="true" />
                    Ajouter un objectif
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <InfoAlert>
                  Les objectifs sont les étapes mesurables de la rééducation.
                  Vous pouvez les lier au référentiel clinique.
                </InfoAlert>
                {plan.goals.length ? (
                  <div className="space-y-3">
                    {plan.goals.map((goal) => {
                      const goalStatus = goalStatuses[goal.status] ?? {
                        label: "Statut inconnu",
                        variant: "secondary",
                        description: "Statut de l’objectif inconnu.",
                      };
                      return (
                        <article
                          key={goal.id}
                          className="grid gap-4 rounded-xl border border-line p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                        >
                          <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold">{goal.title}</h3>
                              <Badge
                                variant={goalStatus.variant}
                                title={goalStatus.description}
                              >
                                {goalStatus.label}
                              </Badge>
                            </div>
                            {goal.description && (
                              <p className="whitespace-pre-wrap text-sm text-muted">
                                {goal.description}
                              </p>
                            )}
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                              <Tooltip content="Date cible visée pour atteindre ou réévaluer cet objectif thérapeutique">
                                <span className="inline-flex items-center gap-1">
                                  <CalendarDays
                                    className="size-4"
                                    aria-hidden="true"
                                  />
                                  {formatDate(goal.targetDate)}
                                </span>
                              </Tooltip>
                              {goal.skill && (
                                <Tooltip content="Compétence du référentiel clinique travaillée à travers cet objectif">
                                  <span>Compétence : {goal.skill.label}</span>
                                </Tooltip>
                              )}
                              {goal.difficulty && (
                                <Tooltip content="Difficulté clinique identifiée lors du bilan et ciblée par cet objectif">
                                  <span>
                                    Difficulté : {goal.difficulty.label}
                                  </span>
                                </Tooltip>
                              )}
                            </div>
                          </div>
                          {permissions.canViewActivities && (
                            <div className="sm:col-span-2 rounded-lg bg-surface-soft p-3">
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                  <p className="text-sm font-medium">
                                    Activités assignées
                                  </p>
                                  {goalAssignments.filter(
                                    (assignment) =>
                                      assignment.therapyGoalId === goal.id,
                                  ).length ? (
                                    <div className="flex flex-wrap gap-2">
                                      {goalAssignments
                                        .filter(
                                          (assignment) =>
                                            assignment.therapyGoalId ===
                                            goal.id,
                                        )
                                        .map((assignment) => (
                                          <Badge
                                            key={assignment.id}
                                            variant="outline"
                                          >
                                            {findActivity(
                                              assignment.activityKey,
                                            )?.title_fr ??
                                              assignment.activityKey}
                                          </Badge>
                                        ))}
                                    </div>
                                  ) : (
                                    <p className="text-sm text-muted">
                                      Aucune activité liée à cet objectif.
                                    </p>
                                  )}
                                </div>
                                {permissions.canAssignActivities && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => {
                                      setGoalAssignmentModal(goal);
                                      setGoalAssignmentForm({
                                        activityKey: "",
                                        repetitions: "",
                                        dueDate: "",
                                        specificNotes: "",
                                      });
                                    }}
                                  >
                                    <Plus aria-hidden="true" />
                                    Assigner une activité
                                  </Button>
                                )}
                              </div>
                            </div>
                          )}
                          {permissions.canManageGoals && (
                            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label="Modifier l’objectif"
                                title="Modifier le titre, la description, la date cible ou les références cliniques de cet objectif"
                                onClick={() => openGoalEditor(goal)}
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                title={
                                  goal.status === "NOT_STARTED"
                                    ? "Passer cet objectif en statut « En cours »"
                                    : "Valider cet objectif comme « Atteint »"
                                }
                                disabled={
                                  isSaving ||
                                  goal.status === "ACHIEVED" ||
                                  goal.status === "ABANDONED"
                                }
                                onClick={() => changeGoalStatus(goal)}
                              >
                                {isSaving && (
                                  <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                  />
                                )}
                                {goal.status === "NOT_STARTED"
                                  ? "Démarrer"
                                  : "Marquer atteint"}
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon"
                                aria-label="Supprimer l’objectif"
                                title="Supprimer définitivement cet objectif du plan (une trace sera conservée dans l’historique)"
                                onClick={() =>
                                  setPendingDelete({ type: "goal", item: goal })
                                }
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    Icon={Target}
                    title="Aucun objectif défini"
                    subtitle="Ajoutez des objectifs pour guider la thérapie."
                  />
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "revisions" && (
            <Card>
              <CardHeader>
                <CardTitle>Historique des modifications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <InfoAlert>
                  L’historique conserve les modifications apportées au plan pour
                  assurer la traçabilité.
                </InfoAlert>
                {plan.revisions.length ? (
                  <div className="space-y-3">
                    {plan.revisions.map((revision) => {
                      const summaryText = formatRevisionSummary(
                        revision.changeSummary,
                      );
                      const authorName =
                        revision.createdBy?.name ?? "Utilisateur inconnu";
                      return (
                        <article
                          key={revision.id}
                          className="rounded-xl border border-line p-4"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 space-y-1.5">
                              <p className="font-semibold text-fg">
                                {summaryText}
                                {revision.changeReason && (
                                  <span className="ms-1.5 font-normal text-muted">
                                    (Raison : {revision.changeReason})
                                  </span>
                                )}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                                <Tooltip
                                  content={`Modification enregistrée le ${formatDateTime(revision.createdAt)}`}
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <CalendarDays
                                      className="size-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    {formatDateTime(revision.createdAt)}
                                  </span>
                                </Tooltip>
                                <Tooltip
                                  content={`Modification effectuée par ${authorName}`}
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    <User
                                      className="size-3.5 shrink-0"
                                      aria-hidden="true"
                                    />
                                    {authorName}
                                  </span>
                                </Tooltip>
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              title={
                                expandedRevision === revision.id
                                  ? "Masquer l’état enregistré avant cette modification"
                                  : "Afficher l’état du plan tel qu’il était juste avant cette modification"
                              }
                              onClick={() =>
                                setExpandedRevision(
                                  expandedRevision === revision.id
                                    ? null
                                    : revision.id,
                                )
                              }
                            >
                              <Eye aria-hidden="true" />
                              {expandedRevision === revision.id
                                ? "Masquer le détail"
                                : "Voir le détail"}
                            </Button>
                          </div>
                          {expandedRevision === revision.id && (
                            <RevisionSnapshotDetail revision={revision} />
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    Icon={FileClock}
                    title="Aucune modification enregistrée"
                    subtitle="Les changements apportés au plan apparaîtront ici."
                  />
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {planModal && (
        <Modal
          title="Modifier le plan thérapeutique"
          onClose={() => !isSaving && setPlanModal(false)}
        >
          <form onSubmit={savePlan} className="space-y-4">
            <ModalIntro
              Icon={ClipboardList}
              text="Modifiez le cadre et les informations générales de ce plan."
            />
            <FormField
              id="therapy-plan-title"
              label="Titre"
              Icon={FileText}
              required
              error={getFieldError(fieldErrors, "title")}
            >
              <Input
                id="therapy-plan-title"
                placeholder="Ex. Plan de rééducation du langage oral"
                value={planForm.title}
                required
                maxLength={191}
                onChange={(event) =>
                  setPlanForm({ ...planForm, title: event.target.value })
                }
              />
            </FormField>
            <FormField
              id="therapy-plan-status"
              label="Statut"
              Icon={BadgeCheck}
            >
              <select
                id="therapy-plan-status"
                className={selectClass}
                value={planForm.status}
                onChange={(event) =>
                  setPlanForm({ ...planForm, status: event.target.value })
                }
              >
                {Object.entries(planStatuses).map(([value, option]) => (
                  <option key={value} value={value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="therapy-plan-start"
                label="Date de début"
                Icon={CalendarDays}
                error={getFieldError(fieldErrors, "startDate")}
              >
                <Input
                  id="therapy-plan-start"
                  type="date"
                  value={planForm.startDate}
                  onChange={(event) =>
                    setPlanForm({ ...planForm, startDate: event.target.value })
                  }
                />
              </FormField>
              <FormField
                id="therapy-plan-end"
                label="Date de fin"
                Icon={CalendarDays}
                error={getFieldError(fieldErrors, "endDate")}
              >
                <Input
                  id="therapy-plan-end"
                  type="date"
                  value={planForm.endDate}
                  onChange={(event) =>
                    setPlanForm({ ...planForm, endDate: event.target.value })
                  }
                />
              </FormField>
            </div>
            {permissions.canViewAssessments && (
              <FormField
                id="therapy-plan-assessment"
                label="Bilan associé"
                Icon={ClipboardCheck}
              >
                <select
                  id="therapy-plan-assessment"
                  className={selectClass}
                  value={planForm.assessmentId}
                  onChange={(event) =>
                    setPlanForm({
                      ...planForm,
                      assessmentId: event.target.value,
                    })
                  }
                >
                  <option value="">Aucun bilan</option>
                  {assessments.map((assessment) => (
                    <option key={assessment.id} value={assessment.id}>
                      {formatDate(assessment.startedAt)} —{" "}
                      {assessment.title || "Bilan sans titre"} (
                      {assessmentStatusLabels[assessment.status] ??
                        "Statut inconnu"}
                      )
                    </option>
                  ))}
                </select>
              </FormField>
            )}
            <FormField
              id="therapy-plan-summary"
              label="Résumé"
              Icon={AlignLeft}
              error={getFieldError(fieldErrors, "summary")}
            >
              <textarea
                id="therapy-plan-summary"
                className={textareaClass}
                rows={4}
                maxLength={10000}
                placeholder="Décrivez les axes de prise en charge et les étapes prévues…"
                value={planForm.summary}
                onChange={(event) =>
                  setPlanForm({ ...planForm, summary: event.target.value })
                }
              />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setPlanModal(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {isSaving ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {statusModal && (
        <Modal
          title="Changer le statut du plan"
          onClose={() => !isSaving && setStatusModal(false)}
        >
          <form onSubmit={saveStatus} className="space-y-4">
            <ModalIntro
              Icon={RefreshCw}
              text="Sélectionnez le nouveau statut du plan. Une raison est requise pour « En pause » ou « Annulé »."
            />
            <FormField
              id="status-modal-status"
              label="Statut"
              Icon={BadgeCheck}
              required
            >
              <select
                id="status-modal-status"
                className={selectClass}
                value={statusForm.status}
                onChange={(event) =>
                  setStatusForm({ ...statusForm, status: event.target.value })
                }
              >
                {Object.entries(planStatuses).map(([value, option]) => (
                  <option key={value} value={value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField
              id="status-modal-reason"
              label="Raison du changement"
              Icon={MessageSquareText}
              required={
                statusForm.status === "PAUSED" ||
                statusForm.status === "CANCELLED"
              }
              error={getFieldError(fieldErrors, "changeReason")}
            >
              <textarea
                id="status-modal-reason"
                className={textareaClass}
                rows={3}
                maxLength={10000}
                placeholder="Ex. Vacances d'été, patient indisponible…"
                value={statusForm.changeReason}
                required={
                  statusForm.status === "PAUSED" ||
                  statusForm.status === "CANCELLED"
                }
                onChange={(event) =>
                  setStatusForm({
                    ...statusForm,
                    changeReason: event.target.value,
                  })
                }
              />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setStatusModal(false)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {isSaving ? "Mise à jour…" : "Mettre à jour le statut"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {goalAssignmentModal && (
        <Modal
          title="Assigner une activité"
          onClose={() => !isSaving && setGoalAssignmentModal(null)}
        >
          <form onSubmit={saveGoalActivity} className="space-y-4">
            <ModalIntro
              Icon={Target}
              text={`Activité liée à l’objectif « ${goalAssignmentModal.title} ».`}
            />
            <FormField id="goal-assignment-activity" label="Activité" required>
              <SearchableSelect
                id="goal-assignment-activity"
                label="Activité"
                options={flattenActivities().map((activity) => ({
                  value: activity.id,
                  label: activity.title_fr,
                  group: `${activity.domainLabel} — ${activity.skillLabel}`,
                }))}
                value={goalAssignmentForm.activityKey}
                onChange={(activityKey) =>
                  setGoalAssignmentForm((current) => ({
                    ...current,
                    activityKey,
                  }))
                }
                placeholder="Rechercher une activité…"
                emptyOptionLabel="Sélectionner une activité"
              />
            </FormField>
            {findActivity(goalAssignmentForm.activityKey)?.assignmentConfig
              ?.askRepetitions && (
              <FormField
                id="goal-assignment-repetitions"
                label="Répétitions"
                Icon={RefreshCw}
              >
                <Input
                  id="goal-assignment-repetitions"
                  type="number"
                  min="1"
                  value={goalAssignmentForm.repetitions}
                  onChange={(event) =>
                    setGoalAssignmentForm((current) => ({
                      ...current,
                      repetitions: event.target.value,
                    }))
                  }
                />
              </FormField>
            )}
            <FormField
              id="goal-assignment-due-date"
              label="Date d’échéance"
              Icon={CalendarDays}
            >
              <Input
                id="goal-assignment-due-date"
                type="date"
                value={goalAssignmentForm.dueDate}
                onChange={(event) =>
                  setGoalAssignmentForm((current) => ({
                    ...current,
                    dueDate: event.target.value,
                  }))
                }
              />
            </FormField>
            <FormField
              id="goal-assignment-notes"
              label="Notes spécifiques"
              Icon={AlignLeft}
            >
              <textarea
                id="goal-assignment-notes"
                className={textareaClass}
                rows={4}
                value={goalAssignmentForm.specificNotes}
                onChange={(event) =>
                  setGoalAssignmentForm((current) => ({
                    ...current,
                    specificNotes: event.target.value,
                  }))
                }
              />
            </FormField>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setGoalAssignmentModal(null)}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={isSaving || !goalAssignmentForm.activityKey}
              >
                {isSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                Assigner
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {goalModal !== null && (
        <Modal
          title={
            typeof goalModal === "object"
              ? "Modifier un objectif"
              : "Ajouter un objectif"
          }
          onClose={() => !isSaving && setGoalModal(null)}
        >
          <form onSubmit={saveGoal} className="space-y-4">
            <ModalIntro
              Icon={Target}
              text="Définissez un objectif concret et mesurable pour la thérapie."
            />
            <FormField
              id="therapy-goal-title"
              label="Titre"
              Icon={Target}
              required
              error={getFieldError(fieldErrors, "title")}
            >
              <Input
                id="therapy-goal-title"
                placeholder="Ex. Produire le son /R/ dans des phrases"
                value={goalForm.title}
                required
                maxLength={191}
                onChange={(event) =>
                  setGoalForm({ ...goalForm, title: event.target.value })
                }
              />
            </FormField>
            <FormField
              id="therapy-goal-description"
              label="Description"
              Icon={AlignLeft}
              error={getFieldError(fieldErrors, "description")}
            >
              <textarea
                id="therapy-goal-description"
                className={textareaClass}
                rows={3}
                maxLength={10000}
                placeholder="Précisez le critère de réussite ou les conditions de réalisation…"
                value={goalForm.description}
                onChange={(event) =>
                  setGoalForm({ ...goalForm, description: event.target.value })
                }
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="therapy-goal-status"
                label="Statut"
                Icon={CheckCircle2}
              >
                <select
                  id="therapy-goal-status"
                  className={selectClass}
                  value={goalForm.status}
                  onChange={(event) =>
                    setGoalForm({ ...goalForm, status: event.target.value })
                  }
                >
                  {Object.entries(goalStatuses).map(([value, option]) => (
                    <option key={value} value={value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField
                id="therapy-goal-date"
                label="Date cible"
                Icon={CalendarDays}
                error={getFieldError(fieldErrors, "targetDate")}
              >
                <Input
                  id="therapy-goal-date"
                  type="date"
                  value={goalForm.targetDate}
                  onChange={(event) =>
                    setGoalForm({ ...goalForm, targetDate: event.target.value })
                  }
                />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="therapy-goal-skill"
                label="Compétence clinique"
                Icon={Target}
              >
                <SearchableSelect
                  id="therapy-goal-skill"
                  label="Compétence clinique"
                  options={skillOptions}
                  value={goalForm.skillId}
                  onChange={(value) =>
                    setGoalForm({ ...goalForm, skillId: value })
                  }
                  placeholder="Rechercher une compétence…"
                  emptyOptionLabel="Aucune compétence"
                />
              </FormField>
              <FormField
                id="therapy-goal-difficulty"
                label="Difficulté clinique"
                Icon={Tags}
              >
                <SearchableSelect
                  id="therapy-goal-difficulty"
                  label="Difficulté clinique"
                  options={difficultyOptions}
                  value={goalForm.difficultyId}
                  onChange={(value) =>
                    setGoalForm({ ...goalForm, difficultyId: value })
                  }
                  placeholder="Rechercher une difficulté…"
                  emptyOptionLabel="Aucune difficulté"
                />
              </FormField>
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setGoalModal(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {isSaving ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={
            pendingDelete.type === "plan"
              ? "Supprimer le plan thérapeutique"
              : "Supprimer l’objectif"
          }
          description={
            pendingDelete.type === "plan"
              ? "Le plan sera retiré du dossier patient. Son historique restera conservé."
              : `L’objectif « ${pendingDelete.item.title} » sera supprimé définitivement.`
          }
          confirmLabel={
            pendingDelete.type === "plan"
              ? "Supprimer le plan"
              : "Supprimer l’objectif"
          }
          variant="destructive"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
          isLoading={isSaving}
        />
      )}
    </section>
  );
}

const selectClass =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 md:text-sm";
const textareaClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50";

function InfoAlert({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-info/15 px-3 py-3 text-sm text-info">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

function ModalIntro({ Icon, text }) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-primary/5 p-3 text-sm text-muted">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <p className="pt-1">{text}</p>
    </div>
  );
}

function formatRevisionSummary(summary) {
  if (!summary) return "Modification enregistrée";
  const legacyStatusMatch = summary.match(
    /^Statut modifié\s*:\s*([A-Z_]+)\s*→\s*([A-Z_]+)$/,
  );
  if (legacyStatusMatch) {
    const fromLabel =
      planStatuses[legacyStatusMatch[1]]?.label ?? legacyStatusMatch[1];
    const toLabel =
      planStatuses[legacyStatusMatch[2]]?.label ?? legacyStatusMatch[2];
    return `Statut du plan modifié de « ${fromLabel} » à « ${toLabel} »`;
  }
  return summary;
}

const hiddenSnapshotKeys = new Set([
  "id",
  "clinicId",
  "patientId",
  "assessmentId",
  "createdById",
  "deletedById",
  "deletedAt",
  "createdAt",
  "updatedAt",
  "patient",
  "createdBy",
]);

const snapshotFieldLabels = {
  title: "Titre du plan",
  status: "Statut",
  changeReason: "Raison du statut",
  startDate: "Date de début",
  endDate: "Date de fin",
  summary: "Résumé",
  assessment: "Bilan associé",
  goals: "Objectifs",
};

function RevisionSnapshotDetail({ revision }) {
  const snapshot = revision?.snapshotJson;
  if (!snapshot || typeof snapshot !== "object") {
    return (
      <p className="mt-4 rounded-lg bg-surface-soft p-3 text-sm text-muted">
        Aucun détail disponible pour cette modification.
      </p>
    );
  }

  const planStatus = planStatuses[snapshot.status] ?? {
    label: snapshot.status || "Statut inconnu",
    variant: "secondary",
    description: "Statut du plan avant cette modification.",
  };

  const goalMatch = revision.changeSummary?.match(/Objectif « (.+?) »/);
  const targetGoalTitle = goalMatch?.[1] ?? null;
  const goals = Array.isArray(snapshot.goals) ? snapshot.goals : [];

  const extraKeys = Object.keys(snapshot).filter(
    (key) => !hiddenSnapshotKeys.has(key) && !(key in snapshotFieldLabels),
  );

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-line/80 bg-surface-soft/70 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2">
        <p className="font-semibold text-fg">
          État du dossier avant la modification
        </p>
        <Tooltip content="Cette archive correspond aux données enregistrées juste avant l’application de la modification.">
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Info className="size-3.5" aria-hidden="true" />
            Instantané clinique
          </span>
        </Tooltip>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {snapshot.title && (
          <li>
            <span className="font-semibold text-fg">Titre du plan : </span>
            <span className="text-muted">{snapshot.title}</span>
          </li>
        )}
        {snapshot.status && (
          <li className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-fg">Statut précédent : </span>
            <Badge variant={planStatus.variant} title={planStatus.description}>
              {planStatus.label}
            </Badge>
          </li>
        )}
        {(snapshot.changeReason || revision.changeReason) && (
          <li className="sm:col-span-2">
            <span className="font-semibold text-fg">
              Raison du changement :{" "}
            </span>
            <span className="text-muted">
              {revision.changeReason || snapshot.changeReason}
            </span>
          </li>
        )}
        {(snapshot.startDate || snapshot.endDate) && (
          <li className="sm:col-span-2">
            <span className="font-semibold text-fg">Période : </span>
            <span className="text-muted">
              {snapshot.startDate
                ? `Du ${formatDate(snapshot.startDate)}`
                : "Début non renseigné"}
              {" · "}
              {snapshot.endDate
                ? `au ${formatDate(snapshot.endDate)}`
                : "fin non renseignée"}
            </span>
          </li>
        )}
        {snapshot.assessment && (
          <li className="sm:col-span-2">
            <span className="font-semibold text-fg">Bilan associé : </span>
            <span className="text-muted">
              {formatDate(snapshot.assessment.startedAt)} —{" "}
              {snapshot.assessment.title || "Bilan sans titre"} (
              {assessmentStatusLabels[snapshot.assessment.status] ??
                "Statut inconnu"}
              )
            </span>
          </li>
        )}
        {snapshot.summary && (
          <li className="sm:col-span-2">
            <span className="font-semibold text-fg">Résumé : </span>
            <span className="whitespace-pre-wrap text-muted">
              {snapshot.summary}
            </span>
          </li>
        )}
        {extraKeys.map((key) => (
          <li key={key}>
            <span className="font-semibold text-fg">
              {snapshotFieldLabels[key] ?? key} :{" "}
            </span>
            <span className="text-muted">
              {typeof snapshot[key] === "object"
                ? "Renseigné"
                : String(snapshot[key] ?? "Non renseigné")}
            </span>
          </li>
        ))}
      </ul>

      <div className="space-y-2 border-t border-line/70 pt-3">
        <p className="font-semibold text-fg">
          Objectifs enregistrés à cet instant ({goals.length})
        </p>
        {goals.length ? (
          <ul className="space-y-2">
            {goals.map((goal, index) => {
              const goalStatus = goalStatuses[goal.status] ?? {
                label: goal.status || "Statut inconnu",
                variant: "secondary",
                description: "Statut de l’objectif.",
              };
              const isConcerned =
                targetGoalTitle && goal.title === targetGoalTitle;
              return (
                <li
                  key={goal.id || index}
                  className={`rounded-lg border p-3 ${
                    isConcerned
                      ? "border-primary/40 bg-primary/5"
                      : "border-line bg-surface"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{goal.title}</span>
                    <Badge
                      variant={goalStatus.variant}
                      title={goalStatus.description}
                    >
                      {goalStatus.label}
                    </Badge>
                    {isConcerned && (
                      <Badge
                        variant="primary"
                        title="Objectif visé par cette entrée d’historique"
                      >
                        Objectif concerné
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      <strong className="text-fg">Date cible :</strong>{" "}
                      {goal.targetDate
                        ? formatDate(goal.targetDate)
                        : "Non renseignée"}
                    </span>
                    {goal.skill?.label && (
                      <span>
                        <strong className="text-fg">Compétence :</strong>{" "}
                        {goal.skill.label}
                      </span>
                    )}
                    {goal.difficulty?.label && (
                      <span>
                        <strong className="text-fg">Difficulté :</strong>{" "}
                        {goal.difficulty.label}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted">
            Aucun objectif n’était défini dans ce plan à ce moment.
          </p>
        )}
      </div>
    </div>
  );
}

function DataPoint({ label, value, icon: Icon, tooltip }) {
  return (
    <Tooltip
      content={tooltip || `${label} : ${value || "Non renseignée"}`}
      className="w-full"
    >
      <span className="flex items-center gap-3 rounded-xl border border-line p-4">
        <Icon className="size-5 text-muted" aria-hidden="true" />
        <span>
          <span className="block text-xs text-muted">{label}</span>
          <span className="block font-medium">{value || "Non renseignée"}</span>
        </span>
      </span>
    </Tooltip>
  );
}

function EmptyState({ Icon, title, subtitle }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center">
      <Icon className="mb-3 size-10 text-muted" aria-hidden="true" />
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{subtitle}</p>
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
