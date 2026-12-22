"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  Archive,
  BadgeCheck,
  ChevronRight,
  CircleCheck,
  CircleMinus,
  Search,
  UserRound,
  UsersRound,
  Loader2,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { DataTable } from "@/components/shared/data-table";
import { formatPatientAge } from "@/lib/patient-format";
import { GuardianCreateFields, PatientFormModal, PatientIdentityFields } from "@/components/cabinet/patient-create-fields";
import {
  FieldError,
  getFieldError,
  RequiredLabel,
} from "@/components/shared/form-fields";
import {
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  apiRequest,
  formatDate,
  formatDateTime,
  notifyToast,
} from "@/components/owner/shared";

const emptyCreateForm = {
  guardian: {
    firstName: "",
    lastName: "",
    relationship: "",
    phonePrimary: "",
    phoneSecondary: "",
    email: "",
    address: "",
    notes: "",
  },
  firstName: "",
  lastName: "",
  gender: "",
  birthDate: "",
  birthDateApprox: false,
  notes: "",
};

const patientStatuses = {
  ACTIVE: {
    label: "Actif",
    variant: "success",
    description: "Le dossier est actif et peut être utilisé pour le suivi du patient.",
  },
  INACTIVE: {
    label: "Inactif",
    variant: "warning",
    description: "Le dossier est conservé, mais le patient n’est pas actuellement suivi.",
  },
  ARCHIVED: {
    label: "Archivé",
    variant: "secondary",
    description: "Le dossier est archivé et n’apparaît plus parmi les patients actifs.",
  },
};

const patientStatistics = [
  {
    key: "total",
    label: "Total",
    Icon: UsersRound,
    iconClass: "bg-success/10 text-success",
    description: "Nombre total de dossiers patients du cabinet, tous statuts confondus.",
  },
  {
    key: "active",
    label: "Actifs",
    Icon: CircleCheck,
    iconClass: "bg-success/20 text-success",
    description: "Dossiers actifs, disponibles pour le suivi courant.",
  },
  {
    key: "inactive",
    label: "Inactifs",
    Icon: CircleMinus,
    iconClass: "bg-warning/20 text-warning",
    description: "Dossiers conservés avec le statut inactif.",
  },
  {
    key: "archived",
    label: "Archivés",
    Icon: Archive,
    iconClass: "bg-surface-soft text-muted",
    description: "Dossiers archivés, conservés dans le cabinet.",
  },
];

export function PatientsManagement({ clinicSlug, permissions }) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}`;
  const [isSearchingGuardian, setIsSearchingGuardian] = useState(false);
  const [patients, setPatients] = useState([]);
  const [total, setTotal] = useState(0);
  const [statistics, setStatistics] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [refresh, setRefresh] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [form, setForm] = useState(emptyCreateForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [selectedGuardian, setSelectedGuardian] = useState(null);
  const [guardianSearch, setGuardianSearch] = useState("");
  const [guardianMatches, setGuardianMatches] = useState([]);
  const [guardianLookupError, setGuardianLookupError] = useState("");

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      page: String(page),
      pageSize: "10",
      search,
      status,
    });
    apiRequest(`${base}/patients?${query}`)
      .then((data) => {
        if (!active) return;
        setPatients(data.patients);
        setTotal(data.total);
        setStatistics(data.statistics);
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
  }, [base, page, refresh, search, status]);

  useEffect(() => {
    if (!dialog || dialog.mode !== "create" || guardianSearch.trim().length < 2) {
      return undefined;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams({ search: guardianSearch.trim() });
      apiRequest(`${base}/guardians?${query}`)
        .then(({ guardians }) => {
          if (active) {
            setGuardianMatches(guardians);
            setGuardianLookupError("");
          }
        })
        .catch((requestError) => {
          if (active) setGuardianLookupError(requestError.message);
        })
        .finally(() => {
          if (active) setIsSearchingGuardian(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [base, dialog, guardianSearch]);

  function reload() {
    setError("");
    setIsLoading(true);
    setRefresh((value) => value + 1);
  }

  function openCreate() {
    setError("");
    setFieldErrors({});
    setForm(emptyCreateForm);
    setSelectedGuardian(null);
    setGuardianSearch("");
    setGuardianMatches([]);
    setGuardianLookupError("");
    setDialog({ mode: "create" });
  }

  function openEdit(patient) {
    setError("");
    setFieldErrors({});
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
    setDialog({ mode: "edit", patient });
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateGuardianForm(field, value) {
    setForm((current) => ({
      ...current,
      guardian: { ...current.guardian, [field]: value },
    }));
  }

  async function savePatient(event) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    setIsSaving(true);
    try {
      if (dialog.mode === "create") {
        const { guardian, ...patientForm } = form;
        const payload = {
          ...patientForm,
          gender: form.gender || null,
          birthDate: form.birthDate || null,
          ...(selectedGuardian
            ? { existingGuardianId: selectedGuardian.id }
            : { guardian }),
        };
        await apiRequest(`${base}/patients`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notifyToast("Le patient a été créé.");
        setDialog(null);
        setStatus("all");
        setSearch("");
        setPage(1);
        reload();
      } else {
        await apiRequest(`${base}/patients/${dialog.patient.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...form,
            gender: form.gender || null,
            birthDate: form.birthDate || null,
          }),
        });
        notifyToast("Le patient a été mis à jour.");
        setDialog(null);
        reload();
      }
    } catch (requestError) {
      setError(requestError.message);
      setFieldErrors(requestError.fieldErrors ?? {});
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setIsSaving(true);
    setError("");
    try {
      await apiRequest(`${base}/patients/${pendingDelete.id}`, {
        method: "DELETE",
      });
      notifyToast("Le patient a été supprimé.");
      setPendingDelete(null);
      if (patients.length === 1 && page > 1) {
        setIsLoading(true);
        setPage((value) => value - 1);
      }
      else reload();
    } catch (requestError) {
      setError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  const columns = [
    {
      key: "patientCode",
      label: "Code",
      render: (patient) => (
        <Tooltip
          content={`Identifiant unique du dossier patient : ${patient.patientCode}.`}
          side="top"
        >
          <span tabIndex={0} className="block max-w-28 truncate">{patient.patientCode}</span>
        </Tooltip>
      ),
    },
    {
      key: "name",
      label: "Patient",
      render: (patient) => (
        <Tooltip
          content={`Ouvrir le dossier de ${patient.firstName} ${patient.lastName}. Tuteur associé : ${patient.guardian.firstName} ${patient.guardian.lastName}.`}
          side="top"
        >
          <div className="flex max-w-64 min-w-0 items-center gap-3">
            <Image
              src={`/images/patients/${patient.gender === "MALE" ? "male" : patient.gender === "FEMALE" ? "female" : "neutral"}.jpeg`}
              alt={patient.gender === "MALE" ? "Avatar masculin" : patient.gender === "FEMALE" ? "Avatar féminin" : "Avatar neutre"}
              width={40}
              height={40}
              className="size-10 shrink-0 rounded-full border border-line bg-surface-soft object-cover"
            />
            <div className="min-w-0">
              <Link
                href={`/${encodeURIComponent(clinicSlug)}/patients/${patient.id}`}
                className="block truncate font-semibold text-primary hover:underline"
              >
                {patient.firstName} {patient.lastName}
              </Link>
              <p className="truncate text-xs text-muted">
                <span className="font-medium">Tuteur :</span> {patient.guardian.firstName} {patient.guardian.lastName}
              </p>
            </div>
          </div>
        </Tooltip>
      ),
    },
    {
      key: "guardianPhone",
      label: "Téléphone du tuteur",
      render: (patient) => (
        <Tooltip
          content={
            patient.guardian.phonePrimary
              ? `Téléphone principal du tuteur ${patient.guardian.firstName} ${patient.guardian.lastName}.`
              : `Aucun téléphone principal n’est renseigné pour le tuteur ${patient.guardian.firstName} ${patient.guardian.lastName}.`
          }
          side="top"
        >
          <span tabIndex={0} className="block max-w-40 truncate">
            {patient.guardian.phonePrimary || "—"}
          </span>
        </Tooltip>
      ),
    },
    {
      key: "birthDate",
      label: "Date de naissance",
      render: (patient) => (
        <Tooltip
          content={
            patient.birthDate
              ? `Date de naissance ${patient.birthDateApprox ? "approximative" : "enregistrée"} ; âge calculé : ${formatPatientAge(patient.birthDate)}.`
              : "Aucune date de naissance n’est renseignée pour ce patient."
          }
          side="top"
        >
          <div className="space-y-1">
            <p className="font-medium">{formatDate(patient.birthDate)}</p>
            {patient.birthDate && (
              <p className="text-xs text-muted">
                {patient.birthDateApprox ? "Âge estimé · " : ""}
                {formatPatientAge(patient.birthDate)}
              </p>
            )}
          </div>
        </Tooltip>
      ),
    },
    {
      key: "createdAt",
      label: "Créé le",
      render: (patient) => (
        <Tooltip content="Date et heure de création de ce dossier dans le cabinet." side="top">
          <span tabIndex={0}>{formatDateTime(patient.createdAt)}</span>
        </Tooltip>
      ),
    },
    {
      key: "status",
      label: "Statut",
      render: (patient) => (
        <Badge
          variant={patientStatuses[patient.status]?.variant ?? "secondary"}
          title={
            patientStatuses[patient.status]?.description ??
            `Statut actuel du dossier : ${patient.status}.`
          }
        >
          {patientStatuses[patient.status]?.label ?? patient.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (patient) => (
        <div className="flex items-center gap-1">
          {permissions.canUpdate && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Modifier ${patient.firstName} ${patient.lastName}`}
              title={`Modifier les informations du dossier de ${patient.firstName} ${patient.lastName}`}
              onClick={() => openEdit(patient)}
            >
              <Pencil aria-hidden="true" />
            </Button>
          )}
          {permissions.canDelete && (
            <Button
              type="button"
              size="icon"
              variant="destructive"
              aria-label={`Supprimer ${patient.firstName} ${patient.lastName}`}
              title={`Supprimer le dossier de ${patient.firstName} ${patient.lastName}`}
              onClick={() => setPendingDelete(patient)}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold sm:text-2xl">Patients</h2>
          <p className="mt-1 text-sm text-muted">
            Gérez les dossiers des patients et de leurs tuteurs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            title="Recharger la liste et les statistiques des patients du cabinet"
            onClick={reload}
          >
            <RefreshCw aria-hidden="true" />
            Actualiser
          </Button>
          {permissions.canCreate && (
            <Button
              type="button"
              title="Créer un nouveau dossier patient et renseigner ou sélectionner son tuteur"
              onClick={openCreate}
            >
              <Plus aria-hidden="true" />
              Nouveau patient
            </Button>
          )}
        </div>
      </header>

      <ErrorBanner message={error} />

      <section className="space-y-3" aria-label="Statistiques des patients">
        {/* <div>
          <h3 className="text-sm font-semibold">Vue d’ensemble</h3>
          <p className="mt-1 text-xs text-muted">
            Nombre de dossiers patients, répartis selon leur statut.
          </p>
        </div> */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {patientStatistics.map((item) => {
            const Icon = item.Icon;
            return (
              <article
                key={item.key}
                title={item.description}
                className="flex min-h-24 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3 sm:p-4"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-muted">{item.label}</span>
                  <span className="mt-1 block text-2xl font-semibold tabular-nums">
                    {statistics?.[item.key]?.toLocaleString("fr-FR") ?? "—"}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full ${item.iconClass}`}
                >
                  <Icon className="size-5" />
                </span>
              </article>
            );
          })}
        </div>
      </section>

      <div className="rounded-xl border border-line bg-surface p-3 sm:p-4">
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="min-w-0 space-y-1.5 text-sm font-medium">
            Rechercher un patient
            <div className="relative">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                aria-label="Rechercher par nom, code patient ou téléphone du tuteur"
                title="Rechercher un patient par son nom, son code de dossier ou le téléphone de son tuteur."
                value={search}
                onChange={(event) => {
                  setIsLoading(true);
                  setSearch(event.target.value);
                  setPage(1);
                }}
                className="ps-9"
                placeholder="Nom, code patient ou téléphone du tuteur…"
              />
            </div>
          </label>
          <label className="min-w-0 space-y-1.5 text-sm font-medium">
            Statut du patient
            <select
              value={status}
              title="Filtrer la liste selon le statut actuel des dossiers patients."
              onChange={(event) => {
                setIsLoading(true);
                setStatus(event.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              <option value="all">Tous les statuts</option>
              <option value="ACTIVE">Actif</option>
              <option value="INACTIVE">Inactif</option>
              <option value="ARCHIVED">Archivé</option>
            </select>
          </label>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Liste des patients</CardTitle>
          <p className="text-sm text-muted">
            {total.toLocaleString("fr-FR")} résultat{total === 1 ? "" : "s"} pour les filtres actuels.
          </p>
        </CardHeader>
        <CardContent>
          {isLoading && patients.length === 0 ? (
            <LoadingState />
          ) : (
            <DataTable
              columns={columns}
              rows={patients}
              total={total}
              page={page}
              pageSize={10}
              search={search}
              showSearch={false}
              comfortable
              sortBy="createdAt"
              sortDirection="desc"
              onSearch={(value) => {
                setIsLoading(true);
                setSearch(value);
                setPage(1);
              }}
              onSort={() => {}}
              onPageChange={(value) => {
                setIsLoading(true);
                setPage(value);
              }}
              isLoading={isLoading}
              emptyMessage="Aucun patient trouvé."
            />
          )}
        </CardContent>
      </Card>

      {dialog && (
        <PatientFormModal
          title={dialog.mode === "create" ? "Nouveau patient" : "Modifier le patient"}
          onClose={() => setDialog(null)}
          onSubmit={savePatient}
          isSaving={isSaving}
          error={error}
          submitLabel={dialog.mode === "create" ? "Créer le patient" : "Enregistrer"}
        >
            {dialog.mode === "create" ? (
              <>
                <fieldset className="space-y-4 rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50/80 via-surface to-surface p-4 shadow-sm sm:p-5">
                  <legend className="sr-only">Tuteur</legend>
                   <div className="flex items-start gap-3 border-b border-sky-200/60 pb-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
                      <UserRound aria-hidden="true" className="size-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold">1. Informations du tuteur</h3>
                      <p className="mt-0.5 text-sm text-muted">Choisissez un tuteur déjà enregistré ou ajoutez ses coordonnées.</p>
                    </div>
                  </div>
                  {selectedGuardian ? (
                    <div className="overflow-hidden rounded-xl border border-primary/30 bg-primary/5">
                      <div className="flex items-start gap-3 p-4">
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <UserRound aria-hidden="true" className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">
                              {selectedGuardian.firstName} {selectedGuardian.lastName}
                            </p>
                            <Tooltip content="Tuteur existant sélectionné ; le nouveau dossier patient sera associé à ce compte.">
                              <span
                                tabIndex={0}
                                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                              >
                                <BadgeCheck aria-hidden="true" className="size-3.5" />
                                Tuteur sélectionné
                              </span>
                            </Tooltip>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                            <Tooltip
                              content={`Téléphone principal du tuteur ${selectedGuardian.firstName} ${selectedGuardian.lastName}.`}
                            >
                              <span tabIndex={0} className="inline-flex items-center gap-1.5">
                                <Phone aria-hidden="true" className="size-3.5" />
                                {selectedGuardian.phonePrimary}
                              </span>
                            </Tooltip>
                            {selectedGuardian.relationship && (
                              <Tooltip
                                content={`Lien déclaré entre le tuteur et le patient : ${selectedGuardian.relationship}.`}
                              >
                                <span tabIndex={0}>{selectedGuardian.relationship}</span>
                              </Tooltip>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-primary/15 bg-surface/70 px-4 py-3">
                        <p className="text-xs text-muted">
                          Ce patient sera rattaché à ce tuteur.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          title="Désélectionner ce tuteur afin d’en rechercher un autre ou d’en créer un nouveau"
                          onClick={() => {
                            setSelectedGuardian(null);
                            setGuardianSearch("");
                            setError("");
                            setFieldErrors({});
                          }}
                        >
                          Changer de tuteur
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <RequiredLabel htmlFor="guardianSearch">
                          Utiliser un tuteur existant
                        </RequiredLabel>
                        <div className="relative">
                          <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                          />
                          <Input
                            id="guardianSearch"
                            className="ps-9 pe-9"
                            title="Rechercher un tuteur déjà enregistré par son nom ou son numéro de téléphone"
                            value={guardianSearch}
                            onChange={(event) => {
                              const value = event.target.value;
                              setGuardianSearch(value);
                              if (value.trim().length < 2) {
                                setGuardianMatches([]);
                                setGuardianLookupError("");
                                setIsSearchingGuardian(false);
                              } else {
                                setIsSearchingGuardian(true);
                              }
                            }}
                            placeholder="Rechercher par nom ou téléphone"
                          />
                          {isSearchingGuardian && (
                            <Loader2
                              aria-hidden="true"
                              className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted"
                            />
                          )}
                        </div>
                        <ErrorBanner message={guardianLookupError} />
                          {guardianMatches.length > 0 && (
                            <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
                              <p className="border-b border-line bg-surface-soft px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted">
                                {guardianMatches.length} tuteur{guardianMatches.length > 1 ? "s" : ""} trouvé
                                {guardianMatches.length > 1 ? "s" : ""} · Cliquez pour sélectionner
                              </p>
                              <ul className="max-h-48 divide-y divide-line overflow-y-auto">
                                {guardianMatches.map((guardian) => (
                                  <li key={guardian.id}>
                                    <button
                                      type="button"
                                      title={`Sélectionner ${guardian.firstName} ${guardian.lastName} comme tuteur du nouveau patient`}
                                      className="group flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-start text-sm transition-colors hover:bg-surface-soft focus-visible:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50"
                                      onClick={() => {
                                        setSelectedGuardian(guardian);
                                        setGuardianMatches([]);
                                        setError("");
                                        setFieldErrors({});
                                      }}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-soft text-muted transition-colors group-hover:bg-primary group-hover:text-primary-fg"
                                      >
                                        <UserRound className="size-4" />
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        <span className="block truncate font-medium">
                                          {guardian.firstName} {guardian.lastName}
                                        </span>
                                        <span className="block truncate text-xs text-muted">
                                          {guardian.phonePrimary}
                                          {guardian.relationship ? ` · ${guardian.relationship}` : ""}
                                        </span>
                                      </span>
                                      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted transition-colors group-hover:text-primary">
                                        <span className="hidden sm:inline">Sélectionner</span>
                                        <ChevronRight
                                          aria-hidden="true"
                                          className="size-4 transition-transform group-hover:translate-x-0.5"
                                        />
                                      </span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                      </div>
                      <GuardianCreateFields
                        guardian={form.guardian}
                        errors={fieldErrors}
                        update={updateGuardianForm}
                        idPrefix="patient-create-guardian"
                      />
                    </>
                  )}
                </fieldset>
                 <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/80 via-surface to-surface p-4 shadow-sm sm:p-5">
                  <div className="mb-4 flex items-start gap-3 border-b border-violet-200/60 pb-4">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-800">
                      <UsersRound aria-hidden="true" className="size-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold">2. Informations du patient</h3>
                      <p className="mt-0.5 text-sm text-muted">Renseignez l’identité et les informations utiles au suivi du patient.</p>
                    </div>
                  </div>
                  <PatientFields
                    form={form}
                    errors={fieldErrors}
                    update={updateForm}
                    includeStatus={false}
                  />
                </div>
              </>
            ) : (
              <PatientFields
                form={form}
                errors={fieldErrors}
                update={updateForm}
                includeStatus
              />
            )}
        </PatientFormModal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Supprimer le patient"
          description={`Voulez-vous supprimer le dossier de ${pendingDelete.firstName} ${pendingDelete.lastName} ?`}
          confirmLabel="Supprimer"
          variant="destructive"
          isLoading={isSaving}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  );
}

function PatientFields({ form, errors, update, includeStatus }) {
  return <PatientIdentityFields form={form} update={update} errors={errors} includeStatus={includeStatus} idPrefix="patient-record" />;
}

function FormField({
  id,
  label,
  value,
  onChange,
  required = false,
  type = "text",
  error,
}) {
  return (
    <div className="space-y-2">
      <RequiredLabel htmlFor={id} required={required}>
        {label}
      </RequiredLabel>
      <Input
        id={id}
        type={type}
        value={value ?? ""}
        required={required}
        placeholder={type === "date" ? undefined : `Saisir ${label.toLocaleLowerCase("fr-FR")}`}
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError>{error}</FieldError>
    </div>
  );
}
