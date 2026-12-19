"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CircleCheck,
  ExternalLink,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataTable } from "@/components/shared/data-table";
import { generateStrongPassword } from "@/components/shared/form-fields";
import {
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  Modal,
  PasswordInput,
  RequiredFieldsNotice,
  RequiredLabel,
  StatusBadge,
  apiRequest,
  formatDateTime,
  notifyToast,
} from "./shared";

const emptyResult = { rows: [], total: 0, page: 1, pageSize: 10 };
const emptyClinic = { name: "", phone: "", city: "" };
const emptyAdmin = { name: "", email: "", password: "" };

export function OwnerClinics() {
  const [result, setResult] = useState(emptyResult);
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [planId, setPlanId] = useState("all");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDirection, setSortDirection] = useState("desc");
  const [isClinicOpen, setIsClinicOpen] = useState(false);
  const [adminClinic, setAdminClinic] = useState(null);
  const [usersModal, setUsersModal] = useState(null);
  const [clinicForm, setClinicForm] = useState(emptyClinic);
  const [adminForm, setAdminForm] = useState(emptyAdmin);
  const [pendingAction, setPendingAction] = useState(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [loadedRequestKey, setLoadedRequestKey] = useState(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const loadClinics = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      search,
      status,
      planId: planId === "all" ? "" : planId,
      sortBy,
      sortDirection,
    });
    return apiRequest(`/api/owner/clinics?${params}`);
  }, [page, planId, search, sortBy, sortDirection, status]);

  const requestKey = JSON.stringify([
    page,
    search,
    status,
    planId,
    sortBy,
    sortDirection,
    refresh,
  ]);
  const isLoading = loadedRequestKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    loadClinics()
      .then((data) => {
        if (!cancelled) {
          setResult(data);
          setPlans(data.plans ?? []);
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setLoadedRequestKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [loadClinics, refresh, requestKey]);

  async function submitClinic(event) {
    event.preventDefault();
    setFormError("");
    setIsConfirming(true);
    try {
      await apiRequest("/api/owner/clinics", {
        method: "POST",
        body: JSON.stringify(clinicForm),
      });
      setIsClinicOpen(false);
      setClinicForm(emptyClinic);
      setRefresh((value) => value + 1);
      notifyToast("Le cabinet a été créé.");
    } catch (requestError) {
      setFormError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsConfirming(false);
    }
  }

  async function submitAdmin(event) {
    event.preventDefault();
    setFormError("");
    setIsConfirming(true);
    try {
      await apiRequest(`/api/owner/clinics/${adminClinic.id}/admin`, {
        method: "POST",
        body: JSON.stringify(adminForm),
      });
      setAdminClinic(null);
      setAdminForm(emptyAdmin);
      setRefresh((value) => value + 1);
      notifyToast("Le compte administrateur a été créé.");
    } catch (requestError) {
      setFormError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsConfirming(false);
    }
  }

  async function confirmAction() {
    if (!pendingAction) return;
    await updateClinicStatus(pendingAction.clinic);
  }

  async function updateClinicStatus(clinic) {
    setIsConfirming(true);
    setFormError("");
    try {
      await apiRequest(`/api/owner/clinics/${clinic.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !clinic.isActive }),
      });
      notifyToast(
        clinic.isActive
          ? "Le cabinet a été suspendu."
          : "Le cabinet a été réactivé.",
      );
      setPendingAction(null);
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setFormError(requestError.message);
      notifyToast(requestError.message, "error");
    } finally {
      setIsConfirming(false);
    }
  }

  async function openUsers(clinic) {
    setUsersModal({ clinic, users: [], isLoading: true, error: "" });
    try {
      const { users } = await apiRequest(
        `/api/owner/clinics/${clinic.id}/users`,
      );
      setUsersModal((current) =>
        current?.clinic.id === clinic.id
          ? { ...current, users, isLoading: false }
          : current,
      );
    } catch (requestError) {
      setUsersModal((current) =>
        current?.clinic.id === clinic.id
          ? { ...current, isLoading: false, error: requestError.message }
          : current,
      );
    }
  }

  const columns = [
    {
      key: "name",
      label: "Cabinet",
      sortable: true,
      render: (clinic) => (
        <Link
          href={`/owner/clinics/${clinic.slug}`}
          title={`Ouvrir les détails du cabinet ${clinic.name}`}
          className="font-semibold text-primary hover:underline"
        >
          {clinic.name}
        </Link>
      ),
    },
    { key: "city", label: "Ville", sortable: true },
    { key: "phone", label: "Téléphone" },
    {
      key: "subscriptions",
      label: "Abonnement",
      render: (clinic) => {
        const subscription = clinic.subscriptions[0];
        if (!subscription) return "Aucun";
        const variant = {
          active: "success",
          trialing: "info",
          past_due: "danger",
          cancelled: "danger",
          canceled: "danger",
          expired: "warning",
        }[subscription.status] ?? "secondary";
        const statusLabel = {
          active: "Actif",
          trialing: "En essai",
          past_due: "En retard",
          cancelled: "Annulé",
          canceled: "Annulé",
          expired: "Expiré",
        }[subscription.status] ?? subscription.status;
        return (
          <Badge variant={variant}>
            {subscription.plan.name} - {statusLabel}
          </Badge>
        );
      },
    },
    {
      key: "isActive",
      label: "Statut",
      sortable: true,
      render: (clinic) => (
        <StatusBadge status={clinic.isActive ? "active" : "suspended"} />
      ),
    },
    {
      key: "createdAt",
      label: "Créé le",
      sortable: true,
      render: (clinic) => formatDateTime(clinic.createdAt),
    },
    {
      key: "actions",
      label: "Actions",
      render: (clinic) => (
        <div className="flex items-center gap-1">
          <Button
            asChild
            type="button"
            size="icon-lg"
            variant="outline"
            aria-label={`Ouvrir les détails du cabinet ${clinic.name}`}
            title={`Ouvrir les détails du cabinet ${clinic.name}`}
          >
            <Link href={`/owner/clinics/${clinic.slug}`}>
              <ExternalLink aria-hidden="true" />
            </Link>
          </Button>
          <Button
            type="button"
            size="icon-lg"
            variant="outline"
            aria-label={`Afficher les utilisateurs, rôles et permissions de ${clinic.name}`}
            title={`Afficher les membres de ${clinic.name}, leurs rôles et les permissions associées`}
            onClick={() => openUsers(clinic)}
          >
            <UsersRound aria-hidden="true" />
          </Button>
          {!clinic.users?.length && (
            <Button
              type="button"
              size="icon-lg"
              variant="outline"
              aria-label={`Créer un administrateur pour ${clinic.name}`}
              title={`Créer le compte administrateur principal de ${clinic.name}`}
              onClick={() => {
                setAdminClinic(clinic);
                setAdminForm(emptyAdmin);
                setFormError("");
              }}
            >
              <UserPlus aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            size="icon-lg"
            variant={clinic.isActive ? "destructive" : "secondary"}
            disabled={isConfirming}
            aria-label={
              clinic.isActive
                ? `Suspendre ${clinic.name}`
                : `Réactiver ${clinic.name}`
            }
            title={
              clinic.isActive
                ? `Suspendre l’accès de ${clinic.name} à son espace cabinet`
                : `Rétablir l’accès de ${clinic.name} à son espace cabinet`
            }
            onClick={() => {
              setFormError("");
              if (clinic.isActive) {
                setPendingAction({ type: "status", clinic });
              } else {
                updateClinicStatus(clinic);
              }
            }}
          >
            {clinic.isActive ? (
              <PauseCircle aria-hidden="true" />
            ) : (
              <CircleCheck aria-hidden="true" />
            )}
          </Button>
        </div>
      ),
    },
  ];

  function sort(column) {
    setSortDirection((direction) =>
      sortBy === column && direction === "asc" ? "desc" : "asc",
    );
    setSortBy(column);
    setPage(1);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold sm:text-2xl">Cabinets</h2>
          <p className="text-sm text-muted">Gestion des cabinets clients.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isLoading}
            title="Recharger la liste et récupérer les dernières données des cabinets"
            onClick={() => {
              setError("");
              setRefresh((value) => value + 1);
            }}
          >
            <RefreshCw className={isLoading ? "animate-spin" : ""} aria-hidden="true" />
            Actualiser
          </Button>
          <Button
            type="button"
            title="Créer un nouvel espace cabinet dans la plateforme"
            onClick={() => {
              setClinicForm(emptyClinic);
              setFormError("");
              setIsClinicOpen(true);
            }}
          >
            <Plus aria-hidden="true" />
            Créer un cabinet
          </Button>
        </div>
      </div>
      <ErrorBanner message={error || formError} />
      <div className="rounded-xl border border-line bg-surface p-3 sm:p-4">
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="clinic-search">Rechercher un cabinet</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="clinic-search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                className="ps-9"
                placeholder="Nom, ville ou téléphone…"
              />
            </div>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="clinic-status-filter">
            Statut du cabinet
            </Label>
            <select
              id="clinic-status-filter"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              <option value="all">Tous les statuts</option>
              <option value="active">Actif</option>
              <option value="suspended">Suspendu</option>
            </select>
          </div>
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="clinic-plan-filter">Plan d’abonnement actuel</Label>
            <select
              id="clinic-plan-filter"
              value={planId}
              onChange={(event) => {
                setPlanId(event.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"
            >
              <option value="all">Tous les plans</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={result.rows}
        total={result.total}
        page={result.page}
        pageSize={result.pageSize}
        search=""
        sortBy={sortBy}
        sortDirection={sortDirection}
        isLoading={isLoading}
        showSearch={false}
        onSearch={() => {}}
        onSort={sort}
        onPageChange={setPage}
      />
      {usersModal && (
        <Modal
          title={`Utilisateurs et accès — ${usersModal.clinic.name}`}
          onClose={() => setUsersModal(null)}
        >
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Membres associés au cabinet, leur rôle et les permissions accordées à ce rôle.
            </p>
            <ErrorBanner message={usersModal.error} />
            {usersModal.isLoading ? (
              <div className="rounded-lg border border-line bg-surface">
                <LoadingState label="Chargement des utilisateurs et de leurs permissions…" />
              </div>
            ) : usersModal.users.length ? (
              <ul className="max-h-[65vh] space-y-3 overflow-y-auto pe-1">
                {usersModal.users.map((user) => {
                  const permissionGroups = groupPermissions(user.permissions);
                  return (
                    <li
                      key={user.id}
                      className="space-y-3 rounded-xl border border-line bg-surface p-3 sm:p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words font-semibold">{user.name}</p>
                          <p className="break-all text-sm text-muted">{user.email}</p>
                        </div>
                        <StatusBadge status={user.isActive ? "active" : "inactive"} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                        <span className="text-sm text-muted">Rôle :</span>
                        <Badge
                          variant="secondary"
                          title="Rôle attribué à ce membre dans ce cabinet."
                        >
                          {user.role}
                        </Badge>
                      </div>
                      <details className="group rounded-lg bg-surface-muted/50 p-3">
                        <summary className="cursor-pointer text-sm font-medium marker:text-primary">
                          Permissions ({user.permissions.length}) — afficher ou masquer
                        </summary>
                        {permissionGroups.length ? (
                          <div className="mt-3 space-y-3">
                            {permissionGroups.map(([group, permissions]) => (
                              <div key={group} className="space-y-1.5">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                                  {group}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {permissions.map((permission) => (
                                    <Badge
                                      key={permission.name}
                                      variant="outline"
                                      title={`Cette autorisation permet au membre d’accéder à la fonctionnalité « ${permission.name} » dans ce cabinet.`}
                                    >
                                      {permission.name}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-3 text-sm text-muted">
                            Aucune permission n’est définie pour ce rôle.
                          </p>
                        )}
                      </details>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-lg border border-dashed border-line p-5 text-center text-sm text-muted">
                Aucun utilisateur n’est associé à ce cabinet.
              </p>
            )}
          </div>
        </Modal>
      )}
      {isClinicOpen && (
        <Modal
          title="Créer un cabinet"
          onClose={() => {
            setIsClinicOpen(false);
            setFormError("");
          }}
        >
          <form
            className="space-y-4"
            onSubmit={submitClinic}
            onChange={() => setFormError("")}
          >
            <RequiredFieldsNotice />
            <FormField
              label="Nom du cabinet"
              name="name"
              required
              placeholder="Ex. Cabinet Horizon"
              value={clinicForm.name}
              onChange={updateForm(setClinicForm)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Téléphone"
                name="phone"
                placeholder="Ex. +212 6 00 00 00 00"
                value={clinicForm.phone}
                onChange={updateForm(setClinicForm)}
              />
              <FormField
                label="Ville"
                name="city"
                placeholder="Ex. Casablanca"
                value={clinicForm.city}
                onChange={updateForm(setClinicForm)}
              />
            </div>
            <ErrorBanner message={formError} />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsClinicOpen(false)}
              >
                <X aria-hidden="true" />
                Annuler
              </Button>
              <Button type="submit" disabled={isConfirming}>
                <Building2 aria-hidden="true" />
                {isConfirming ? "Création…" : "Créer le cabinet"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {adminClinic && (
        <Modal
          title={`Créer l’administrateur de ${adminClinic.name}`}
          onClose={() => {
            setAdminClinic(null);
            setFormError("");
          }}
        >
          <form
            className="space-y-4"
            onSubmit={submitAdmin}
            onChange={() => setFormError("")}
          >
            <RequiredFieldsNotice />
            <FormField
              label="Nom complet"
              name="name"
              required
              placeholder="Ex. Salma El Amrani"
              value={adminForm.name}
              onChange={updateForm(setAdminForm)}
            />
            <FormField
              label="Adresse e-mail"
              name="email"
              type="email"
              required
              placeholder="nom@cabinet.ma"
              value={adminForm.email}
              onChange={updateForm(setAdminForm)}
            />
            <div className="space-y-2">
              <RequiredLabel htmlFor="admin-password" required>
                Mot de passe
              </RequiredLabel>
              <PasswordInput
                id="admin-password"
                required
                minLength={12}
                autoComplete="new-password"
                placeholder="12 caractères minimum"
                value={adminForm.password}
                onChange={updateForm(setAdminForm, "password")}
                onGenerate={() =>
                  setAdminForm((current) => ({
                    ...current,
                    password: generateStrongPassword(),
                  }))
                }
              />
              <p className="text-xs text-muted">
                Au moins 12 caractères, avec majuscule, minuscule, chiffre et symbole.
              </p>
            </div>
            <ErrorBanner message={formError} />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdminClinic(null)}
              >
                <X aria-hidden="true" />
                Annuler
              </Button>
              <Button type="submit" disabled={isConfirming}>
                <UserPlus aria-hidden="true" />
                {isConfirming ? "Création…" : "Créer le compte"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {pendingAction?.type === "status" && (
        <ConfirmDialog
          title="Confirmer la suspension"
          description={`Le cabinet « ${pendingAction.clinic.name} » sera suspendu.`}
          confirmLabel="Suspendre"
          variant="destructive"
          onCancel={() => setPendingAction(null)}
          onConfirm={confirmAction}
          isLoading={isConfirming}
        />
      )}
    </section>
  );
}

function updateForm(setForm, fieldName) {
  return (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [fieldName || name]: value }));
  };
}

function groupPermissions(permissions = []) {
  const groups = new Map();
  for (const permission of permissions) {
    const group = permission.group || "Autres";
    groups.set(group, [...(groups.get(group) ?? []), permission]);
  }
  return [...groups.entries()];
}

function FormField({ label, name, onChange, required = false, ...props }) {
  const id = `clinic-${name}`;
  return (
    <div className="space-y-2">
      <RequiredLabel htmlFor={id} required={required}>
        {label}
      </RequiredLabel>
      <Input id={id} name={name} onChange={onChange} {...props} />
    </div>
  );
}
