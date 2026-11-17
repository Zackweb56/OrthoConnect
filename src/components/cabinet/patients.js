"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BadgeCheck, ChevronRight, Search, UserRound, Loader2, Pencil, Phone, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/shared/data-table";
import { formatPatientAge } from "@/lib/patient-format";
import {
  FieldError,
  getFieldError,
  RequiredFieldsNotice,
  RequiredLabel,
} from "@/components/shared/form-fields";
import {
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  Modal,
  apiRequest,
  formatDate,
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
  ACTIVE: { label: "Actif", variant: "success" },
  INACTIVE: { label: "Inactif", variant: "warning" },
  ARCHIVED: { label: "Archivé", variant: "secondary" },
};

export function PatientsManagement({ clinicSlug, permissions }) {
  const router = useRouter();
  const [isSearchingGuardian, setIsSearchingGuardian] = useState(false);
  const [patients, setPatients] = useState([]);
  const [total, setTotal] = useState(0);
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
    apiRequest(`/api/cabinet/patients?${query}`)
      .then((data) => {
        if (!active) return;
        setPatients(data.patients);
        setTotal(data.total);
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
  }, [page, refresh, search, status]);

  useEffect(() => {
    if (!dialog || dialog.mode !== "create" || guardianSearch.trim().length < 2) {
      setIsSearchingGuardian(false);
      return undefined;
    }

    let active = true;
    setIsSearchingGuardian(true);
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams({ search: guardianSearch.trim() });
      apiRequest(`/api/cabinet/guardians?${query}`)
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
  }, [dialog, guardianSearch]);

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
        const { patient } = await apiRequest("/api/cabinet/patients", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notifyToast("Le patient a été créé.");
        setDialog(null);
        reload();
        router.push(`/${encodeURIComponent(clinicSlug)}/patients/${patient.id}`);
      } else {
        await apiRequest(`/api/cabinet/patients/${dialog.patient.id}`, {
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
      await apiRequest(`/api/cabinet/patients/${pendingDelete.id}`, {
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
    { key: "patientCode", label: "Code" },
    {
      key: "name",
      label: "Patient",
      render: (patient) => (
        <Link
          href={`/${encodeURIComponent(clinicSlug)}/patients/${patient.id}`}
          className="font-semibold text-primary hover:underline"
        >
          {patient.firstName} {patient.lastName}
        </Link>
      ),
    },
    {
      key: "guardian",
      label: "Tuteur",
      render: (patient) =>
        `${patient.guardian.firstName} ${patient.guardian.lastName}`,
    },
    {
      key: "guardianPhone",
      label: "Téléphone du tuteur",
      render: (patient) => patient.guardian.phonePrimary,
    },
    {
      key: "birthDate",
      label: "Date de naissance",
      render: (patient) => (
        <div className="space-y-0.5">
          <p className="font-medium">{formatDate(patient.birthDate)}</p>
          {patient.birthDate && (
            <p className="text-xs text-muted">
              {patient.birthDateApprox ? "Âge estimé · " : ""}
              {formatPatientAge(patient.birthDate)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      label: "Statut",
      render: (patient) => (
        <Badge variant={patientStatuses[patient.status]?.variant ?? "secondary"}>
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
          <Button type="button" variant="outline" onClick={reload}>
            <RefreshCw aria-hidden="true" />
            Actualiser
          </Button>
          {permissions.canCreate && (
            <Button type="button" onClick={openCreate}>
              <Plus aria-hidden="true" />
              Nouveau patient
            </Button>
          )}
        </div>
      </header>

      <ErrorBanner message={error} />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Liste des patients</CardTitle>
            <label className="flex items-center gap-2 text-sm font-medium">
              Statut
              <select
                value={status}
                onChange={(event) => {
                  setIsLoading(true);
                  setStatus(event.target.value);
                  setPage(1);
                }}
                className="h-10 rounded-lg border border-line bg-surface px-3 text-sm"
              >
                <option value="all">Tous</option>
                <option value="ACTIVE">Actif</option>
                <option value="INACTIVE">Inactif</option>
                <option value="ARCHIVED">Archivé</option>
              </select>
            </label>
          </div>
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
              sortBy="lastName"
              sortDirection="asc"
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
        <Modal
          title={dialog.mode === "create" ? "Nouveau patient" : "Modifier le patient"}
          onClose={() => !isSaving && setDialog(null)}
        >
          <form onSubmit={savePatient} className="space-y-5">
            <ErrorBanner message={error} />
            <RequiredFieldsNotice />
            {dialog.mode === "create" ? (
              <>
                <fieldset className="space-y-4">
                  <legend className="text-base font-semibold">Tuteur</legend>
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
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                              <BadgeCheck aria-hidden="true" className="size-3.5" />
                              Tuteur sélectionné
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                            <span className="inline-flex items-center gap-1.5">
                              <Phone aria-hidden="true" className="size-3.5" />
                              {selectedGuardian.phonePrimary}
                            </span>
                            {selectedGuardian.relationship && (
                              <span>{selectedGuardian.relationship}</span>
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
                            value={guardianSearch}
                            onChange={(event) => {
                              const value = event.target.value;
                              setGuardianSearch(value);
                              if (value.trim().length < 2) {
                                setGuardianMatches([]);
                                setGuardianLookupError("");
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
                      <div className="grid gap-3 sm:grid-cols-2">
                        <FormField
                          id="guardianFirstName"
                          label="Prénom"
                          required
                          value={form.guardian.firstName}
                          error={getFieldError(fieldErrors, "guardian.firstName")}
                          onChange={(value) => updateGuardianForm("firstName", value)}
                        />
                        <FormField
                          id="guardianLastName"
                          label="Nom"
                          required
                          value={form.guardian.lastName}
                          error={getFieldError(fieldErrors, "guardian.lastName")}
                          onChange={(value) => updateGuardianForm("lastName", value)}
                        />
                        <FormField
                          id="guardianPhonePrimary"
                          label="Téléphone principal"
                          required
                          type="tel"
                          value={form.guardian.phonePrimary}
                          error={getFieldError(fieldErrors, "guardian.phonePrimary")}
                          onChange={(value) => updateGuardianForm("phonePrimary", value)}
                        />
                        <FormField
                          id="guardianPhoneSecondary"
                          label="Téléphone secondaire"
                          type="tel"
                          value={form.guardian.phoneSecondary}
                          onChange={(value) => updateGuardianForm("phoneSecondary", value)}
                        />
                        <FormField
                          id="guardianRelationship"
                          label="Lien avec le patient"
                          value={form.guardian.relationship}
                          onChange={(value) => updateGuardianForm("relationship", value)}
                        />
                        <FormField
                          id="guardianEmail"
                          label="Adresse e-mail"
                          type="email"
                          value={form.guardian.email}
                          error={getFieldError(fieldErrors, "guardian.email")}
                          onChange={(value) => updateGuardianForm("email", value)}
                        />
                        <FormField
                          id="guardianAddress"
                          label="Adresse"
                          value={form.guardian.address}
                          onChange={(value) => updateGuardianForm("address", value)}
                        />
                        <FormField
                          id="guardianNotes"
                          label="Notes sur le tuteur"
                          value={form.guardian.notes}
                          onChange={(value) => updateGuardianForm("notes", value)}
                        />
                      </div>
                    </>
                  )}
                </fieldset>
                <PatientFields
                  form={form}
                  errors={fieldErrors}
                  update={updateForm}
                  includeStatus={false}
                />
              </>
            ) : (
              <PatientFields
                form={form}
                errors={fieldErrors}
                update={updateForm}
                includeStatus
              />
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setDialog(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {dialog.mode === "create" ? "Créer le patient" : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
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
  return (
    <fieldset className="space-y-4">
      <legend className="text-base font-semibold">Patient</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="patientFirstName"
          label="Prénom"
          required
          value={form.firstName}
          error={getFieldError(errors, "firstName")}
          onChange={(value) => update("firstName", value)}
        />
        <FormField
          id="patientLastName"
          label="Nom"
          required
          value={form.lastName}
          error={getFieldError(errors, "lastName")}
          onChange={(value) => update("lastName", value)}
        />
        <div className="space-y-2">
          <RequiredLabel htmlFor="patientGender">Genre</RequiredLabel>
          <select
            id="patientGender"
            value={form.gender}
            onChange={(event) => update("gender", event.target.value)}
            className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
          >
            <option value="">Non renseigné</option>
            <option value="FEMALE">Féminin</option>
            <option value="MALE">Masculin</option>
            <option value="OTHER">Autre</option>
          </select>
          <FieldError>{getFieldError(errors, "gender")}</FieldError>
        </div>
        <FormField
          id="patientBirthDate"
          label="Date de naissance"
          type="date"
          value={form.birthDate}
          error={getFieldError(errors, "birthDate")}
          onChange={(value) => update("birthDate", value)}
        />
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            checked={form.birthDateApprox}
            onChange={(event) => update("birthDateApprox", event.target.checked)}
            className="size-4 accent-primary"
          />
          Date de naissance approximative
        </label>
        {includeStatus && (
          <div className="space-y-2">
            <RequiredLabel htmlFor="patientStatus">Statut</RequiredLabel>
            <select
              id="patientStatus"
              value={form.status}
              onChange={(event) => update("status", event.target.value)}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              <option value="ACTIVE">Actif</option>
              <option value="INACTIVE">Inactif</option>
              <option value="ARCHIVED">Archivé</option>
            </select>
          </div>
        )}
        <FormField
          id="patientNotes"
          label="Notes"
          value={form.notes}
          onChange={(value) => update("notes", value)}
        />
      </div>
    </fieldset>
  );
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
        aria-invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
      />
      <FieldError>{error}</FieldError>
    </div>
  );
}
