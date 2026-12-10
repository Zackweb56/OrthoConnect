"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Coins,
  CreditCard,
  Eye,
  Info,
  Layers,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingUp,
  User,
  Wallet,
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

export function formatDH(amount) {
  if (amount == null || isNaN(Number(amount))) return "0 DH";
  return `${Number(amount).toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} DH`;
}

export const packageStatuses = {
  ACTIVE: {
    label: "Actif",
    variant: "success",
    description:
      "Le forfait est actif et peut être utilisé pour déduire des séances.",
  },
  EXHAUSTED: {
    label: "Épuisé",
    variant: "secondary",
    description:
      "Toutes les séances incluses dans ce forfait ont été consommées.",
  },
  EXPIRED: {
    label: "Expiré",
    variant: "danger",
    description: "La date limite de validité du forfait est dépassée.",
  },
  SUSPENDED: {
    label: "Suspendu",
    variant: "warning",
    description: "Le forfait est temporairement suspendu.",
  },
};

export const packagePaymentStatuses = {
  UNPAID: {
    label: "Impayé",
    variant: "danger",
    description: "Aucun versement n’a été enregistré pour ce forfait.",
  },
  PARTIAL: {
    label: "Partiel",
    variant: "warning",
    description: "Un montant partiel a été réglé, un solde reste dû.",
  },
  PAID: {
    label: "Payé",
    variant: "success",
    description: "La totalité du prix convenu a été réglée.",
  },
};

export const paymentMethods = {
  CASH: "Espèces",
  CARD: "Carte bancaire",
  TRANSFER: "Virement",
  CHECK: "Chèque",
};

export const transactionTypeLabels = {
  PURCHASE: "Souscription initiale",
  CONSUMPTION: "Séance déduite",
  ADJUSTMENT: "Ajustement",
  EXPIRY: "Expiration",
  REFUND: "Restitution de séance",
};

const emptyPackageForm = {
  name: "",
  description: "",
  sessionCount: "10",
  price: "2000",
  validityDays: "",
  isActive: true,
};

export function BillingWorkspace({ clinicSlug, permissions }) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}/billing`;
  const [activeTab, setActiveTab] = useState(
    permissions.canViewPayments || permissions.canViewPatientPackages
      ? "overview"
      : "packages",
  );
  const [packages, setPackages] = useState([]);
  const [patientPackages, setPatientPackages] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  // Modals state
  const [packageModal, setPackageModal] = useState(null); // null, 'create', or package object
  const [packageForm, setPackageForm] = useState(emptyPackageForm);
  const [pendingDeletePackage, setPendingDeletePackage] = useState(null);
  const [selectedLedgerPackage, setSelectedLedgerPackage] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      const requests = [
        permissions.canViewPackages
          ? apiRequest(`${base}/packages`)
          : Promise.resolve({ packages: [] }),
        permissions.canViewPatientPackages
          ? apiRequest(`${base}/patient-packages`)
          : Promise.resolve({ patientPackages: [] }),
        permissions.canViewPayments
          ? apiRequest(`${base}/payments`)
          : Promise.resolve({ payments: [] }),
      ];

      const results = await Promise.allSettled(requests);
      if (!active) return;
      const [pkgsRes, patientPkgsRes, paymentsRes] = results;

      if (pkgsRes.status === "fulfilled") {
        setPackages(pkgsRes.value.packages || []);
      }
      if (patientPkgsRes.status === "fulfilled") {
        setPatientPackages(patientPkgsRes.value.patientPackages || []);
      }
      if (paymentsRes.status === "fulfilled") {
        setPayments(paymentsRes.value.payments || []);
      }

      setError("");
      setLoading(false);
    }
    loadData();
    return () => {
      active = false;
    };
  }, [
    base,
    permissions.canViewPackages,
    permissions.canViewPatientPackages,
    permissions.canViewPayments,
    refresh,
  ]);

  function openCreatePackage() {
    setFieldErrors({});
    setPackageForm(emptyPackageForm);
    setPackageModal("create");
  }

  function openEditPackage(pkg) {
    setFieldErrors({});
    setPackageForm({
      name: pkg.name,
      description: pkg.description || "",
      sessionCount: String(pkg.sessionCount),
      price: String(pkg.price),
      validityDays: pkg.validityDays != null ? String(pkg.validityDays) : "",
      isActive: pkg.isActive,
    });
    setPackageModal(pkg);
  }

  async function savePackage(event) {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    const isEditing = typeof packageModal === "object" && packageModal !== null;

    try {
      const url = isEditing
        ? `${base}/packages/${encodeURIComponent(packageModal.id)}`
        : `${base}/packages`;
      const method = isEditing ? "PATCH" : "POST";

      await apiRequest(url, {
        method,
        body: JSON.stringify({
          name: packageForm.name,
          description: packageForm.description || null,
          sessionCount: Number(packageForm.sessionCount),
          price: Number(packageForm.price),
          validityDays: packageForm.validityDays
            ? Number(packageForm.validityDays)
            : null,
          isActive: packageForm.isActive,
        }),
      });

      notifyToast(
        isEditing
          ? "Le forfait a été mis à jour."
          : "Le nouveau forfait a été créé.",
      );
      setPackageModal(null);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.details || {});
    } finally {
      setIsSaving(false);
    }
  }

  async function deletePackage() {
    if (!pendingDeletePackage) return;
    setIsSaving(true);
    try {
      await apiRequest(
        `${base}/packages/${encodeURIComponent(pendingDeletePackage.id)}`,
        { method: "DELETE" },
      );
      notifyToast("Le forfait a été supprimé.");
      setPendingDeletePackage(null);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err.message);
      notifyToast(err.message, "error");
    } finally {
      setIsSaving(false);
    }
  }

  // Statistiques pour la vue d'ensemble
  const totalEncaisse = useMemo(() => {
    return payments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  }, [payments]);

  const activePackagesCount = useMemo(() => {
    return patientPackages.filter((p) => p.status === "ACTIVE").length;
  }, [patientPackages]);

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Receipt className="size-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">
              Facturation &amp; Forfaits
            </h1>
            <p className="text-sm text-muted">
              Suivi financier, forfaits de prise en charge et règlements du
              cabinet.
            </p>
          </div>
        </div>
      </header>

      <ErrorBanner message={error} />

      <div className="flex items-start gap-2.5 rounded-lg bg-info/10 p-3.5 text-sm text-info">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          Gérez les forfaits de la clinique, les ventes et les encaissements.
        </p>
      </div>

      {/* Onglets principaux */}
      <nav
        className="flex snap-x gap-1 overflow-x-auto rounded-xl bg-surface-soft p-1"
        aria-label="Navigation de la facturation"
      >
        {(permissions.canViewPayments ||
          permissions.canViewPatientPackages) && (
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            aria-current={activeTab === "overview" ? "page" : undefined}
            className={`flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-lg px-3 py-2 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === "overview"
                ? "bg-surface text-primary shadow-sm"
                : "text-muted hover:bg-surface/60 hover:text-fg"
            }`}
          >
            <TrendingUp className="size-4" aria-hidden="true" />
            <span>Vue d’ensemble</span>
          </button>
        )}
        {permissions.canViewPackages && (
          <button
            type="button"
            onClick={() => setActiveTab("packages")}
            aria-current={activeTab === "packages" ? "page" : undefined}
            className={`flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-lg px-3 py-2 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activeTab === "packages"
                ? "bg-surface text-primary shadow-sm"
                : "text-muted hover:bg-surface/60 hover:text-fg"
            }`}
          >
            <Package className="size-4" aria-hidden="true" />
            <span>Forfaits (Catalogue)</span>
          </button>
        )}
      </nav>

      {loading ? (
        <LoadingState label="Chargement des données de facturation…" />
      ) : (
        <>
          {/* ONGLET 1 : VUE D'ENSEMBLE */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Cartes KPI */}
              <div className="grid gap-4 sm:grid-cols-3">
                <Card className="border border-line bg-surface">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Total encaissé récent
                      </p>
                      <span className="flex size-8 items-center justify-center rounded-lg bg-success/10 text-success">
                        <Coins className="size-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold">
                      {formatDH(totalEncaisse)}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {payments.length} règlement
                      {payments.length > 1 ? "s" : ""} enregistré
                      {payments.length > 1 ? "s" : ""}
                    </p>
                  </CardContent>
                </Card>

                <Card className="border border-line bg-surface">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Forfaits actifs
                      </p>
                      <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Layers className="size-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold">
                      {activePackagesCount}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      En cours de consommation
                    </p>
                  </CardContent>
                </Card>

                <Card className="border border-line bg-surface">
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        Forfaits souscrits
                      </p>
                      <span className="flex size-8 items-center justify-center rounded-lg bg-info/10 text-info">
                        <Receipt className="size-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold">
                      {patientPackages.length}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Ventes enregistrées au total
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Tableau 1 : Règlements récents */}
              <Card className="border border-line">
                <CardHeader>
                  <CardTitle className="text-base font-semibold sm:text-lg">
                    Règlements récents des patients
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {payments.length === 0 ? (
                    <EmptyState
                      Icon={Coins}
                      title="Aucun règlement enregistré"
                      subtitle="Les encaissements enregistrés auprès des patients apparaîtront ici."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-sm">
                        <thead className="border-b border-line bg-surface-soft text-xs font-semibold uppercase tracking-wider text-muted">
                          <tr>
                            <th className="px-4 py-3 text-start">Date</th>
                            <th className="px-4 py-3 text-start">Patient</th>
                            <th className="px-4 py-3 text-start">
                              Forfait lié
                            </th>
                            <th className="px-4 py-3 text-start">Montant</th>
                            <th className="px-4 py-3 text-start">
                              Moyen de paiement
                            </th>
                            <th className="px-4 py-3 text-start">
                              Enregistré par
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {payments.slice(0, 15).map((payment) => (
                            <tr
                              key={payment.id}
                              className="hover:bg-surface-soft/60"
                            >
                              <td className="whitespace-nowrap px-4 py-3 text-muted">
                                {formatDateTime(payment.paidAt)}
                              </td>
                              <td className="px-4 py-3 font-medium">
                                <Link
                                  href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(payment.patientId)}?tab=payments`}
                                  className="text-primary hover:underline"
                                >
                                  {payment.patient.firstName}{" "}
                                  {payment.patient.lastName}
                                </Link>
                              </td>
                              <td className="px-4 py-3 text-muted">
                                {payment.patientPackage?.package?.name ? (
                                  <span className="font-medium text-fg">
                                    {payment.patientPackage.package.name}
                                  </span>
                                ) : payment.patientPackage ? (
                                  <span>Forfait personnalisé</span>
                                ) : (
                                  <span className="text-xs italic text-muted">
                                    Hors forfait
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-semibold text-fg">
                                {formatDH(payment.amount)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <Badge variant="secondary">
                                  {paymentMethods[payment.method] ||
                                    payment.method}
                                </Badge>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-muted">
                                {payment.recordedBy?.name || "Cabinet"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Tableau 2 : Souscriptions récentes de forfaits */}
              <Card className="border border-line">
                <CardHeader>
                  <CardTitle className="text-base font-semibold sm:text-lg">
                    Souscriptions récentes de forfaits
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {patientPackages.length === 0 ? (
                    <EmptyState
                      Icon={Package}
                      title="Aucune souscription de forfait"
                      subtitle="Les forfaits attribués aux patients apparaîtront ici."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-sm">
                        <thead className="border-b border-line bg-surface-soft text-xs font-semibold uppercase tracking-wider text-muted">
                          <tr>
                            <th className="px-4 py-3 text-start">Date</th>
                            <th className="px-4 py-3 text-start">Patient</th>
                            <th className="px-4 py-3 text-start">Forfait</th>
                            <th className="px-4 py-3 text-start">Séances</th>
                            <th className="px-4 py-3 text-start">
                              Prix convenu
                            </th>
                            <th className="px-4 py-3 text-start">Statut</th>
                            <th className="px-4 py-3 text-start">Paiement</th>
                            <th className="px-4 py-3 text-end">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {patientPackages.slice(0, 15).map((pkg) => {
                            const pStatus =
                              packageStatuses[pkg.status] ||
                              packageStatuses.ACTIVE;
                            const payStatus =
                              packagePaymentStatuses[pkg.paymentStatus] ||
                              packagePaymentStatuses.UNPAID;
                            return (
                              <tr
                                key={pkg.id}
                                className="hover:bg-surface-soft/60"
                              >
                                <td className="whitespace-nowrap px-4 py-3 text-muted">
                                  {formatDate(pkg.purchasedAt)}
                                </td>
                                <td className="px-4 py-3 font-medium">
                                  <Link
                                    href={`/${encodeURIComponent(clinicSlug)}/patients/${encodeURIComponent(pkg.patientId)}?tab=payments`}
                                    className="text-primary hover:underline"
                                  >
                                    {pkg.patient.firstName}{" "}
                                    {pkg.patient.lastName}
                                  </Link>
                                </td>
                                <td className="px-4 py-3">
                                  {pkg.package?.name || "Forfait sur mesure"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <span className="font-semibold text-fg">
                                    {pkg.sessionsConsumed}
                                  </span>{" "}
                                  / {pkg.sessionsIncluded}
                                  {pkg.sessionsConsumed >
                                    pkg.sessionsIncluded && (
                                    <span className="ms-1.5 text-xs font-bold text-danger">
                                      (Solde négatif)
                                    </span>
                                  )}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 font-semibold text-fg">
                                  {formatDH(pkg.agreedPrice)}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <Badge
                                    variant={pStatus.variant}
                                    title={pStatus.description}
                                  >
                                    {pStatus.label}
                                  </Badge>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3">
                                  <Badge
                                    variant={payStatus.variant}
                                    title={payStatus.description}
                                  >
                                    {payStatus.label}
                                  </Badge>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-end">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    title="Consulter le journal des mouvements et séances déduites"
                                    onClick={() =>
                                      setSelectedLedgerPackage(pkg)
                                    }
                                  >
                                    <Eye aria-hidden="true" />
                                    Voir le détail
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ONGLET 2 : FORFAITS (CATALOGUE) */}
          {activeTab === "packages" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold">
                    Catalogue des forfaits
                  </h2>
                  <p className="text-sm text-muted">
                    Modèles de forfaits prédéfinis pour la vente aux patients.
                  </p>
                </div>
                {permissions.canCreatePackages && (
                  <Button type="button" onClick={openCreatePackage}>
                    <Plus aria-hidden="true" />
                    Nouveau forfait
                  </Button>
                )}
              </div>

              {packages.length === 0 ? (
                <Card className="border border-line bg-surface">
                  <CardContent className="p-3 sm:p-4">
                    <EmptyState
                      Icon={Package}
                      title="Aucun forfait dans le catalogue"
                      subtitle="Créez votre premier forfait (ex. Forfait 10 séances) pour standardiser vos tarifs."
                      className="min-h-64 border-0 bg-surface-soft/40 px-4 py-10"
                    />
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {packages.map((pkg) => (
                    <Card
                      key={pkg.id}
                      className={`relative flex flex-col justify-between border transition-all ${
                        pkg.isActive
                          ? "border-line bg-surface"
                          : "border-dashed border-line/60 bg-surface-soft/50 opacity-70"
                      }`}
                    >
                      <CardHeader className="space-y-2 pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-base font-bold text-fg">
                            {pkg.name}
                          </CardTitle>
                          <Badge
                            variant={pkg.isActive ? "success" : "secondary"}
                          >
                            {pkg.isActive ? "Actif" : "Inactif"}
                          </Badge>
                        </div>
                        {pkg.description && (
                          <p className="text-sm text-muted">
                            {pkg.description}
                          </p>
                        )}
                      </CardHeader>
                      <CardContent className="space-y-3 pt-2">
                        <div className="flex items-baseline justify-between border-t border-line/70 pt-2 text-sm">
                          <span className="text-muted">Séances incluses :</span>
                          <span className="font-semibold text-fg">
                            {pkg.sessionCount} séance
                            {pkg.sessionCount > 1 ? "s" : ""}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-sm">
                          <span className="text-muted">Tarif standard :</span>
                          <span className="text-lg font-bold text-primary">
                            {formatDH(pkg.price)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-sm">
                          <span className="text-muted">Validité :</span>
                          <span className="font-medium text-muted">
                            {pkg.validityDays
                              ? `${pkg.validityDays} jours`
                              : "Illimitée"}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between text-xs text-muted">
                          <span>Souscriptions totales :</span>
                          <span className="font-semibold">
                            {pkg._count?.patientPackages ?? 0}
                          </span>
                        </div>

                        {(permissions.canUpdatePackages ||
                          permissions.canDeletePackages) && (
                          <div className="flex items-center justify-end gap-2 border-t border-line/70 pt-3">
                            {permissions.canUpdatePackages && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                title="Modifier ce forfait"
                                onClick={() => openEditPackage(pkg)}
                              >
                                <Pencil aria-hidden="true" />
                                Modifier
                              </Button>
                            )}
                            {permissions.canDeletePackages && (
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                title="Supprimer ce forfait du catalogue"
                                disabled={pkg._count?.patientPackages > 0}
                                onClick={() => setPendingDeletePackage(pkg)}
                              >
                                <Trash2 aria-hidden="true" />
                                Supprimer
                              </Button>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* MODAL CRÉATION / ÉDITION FORFAIT CATALOGUE */}
      {packageModal && (
        <Modal
          title={
            packageModal === "create"
              ? "Nouveau forfait"
              : "Modifier le forfait"
          }
          onClose={() => !isSaving && setPackageModal(null)}
        >
          <form onSubmit={savePackage} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg bg-primary/5 p-3 text-sm text-muted">
              <Package
                className="mt-0.5 size-4 text-primary"
                aria-hidden="true"
              />
              <p>
                Définissez les caractéristiques du forfait pour votre cabinet.
              </p>
            </div>

            <div className="space-y-1.5">
              <RequiredLabel htmlFor="pkg-name" required>
                Nom du forfait
              </RequiredLabel>
              <Input
                id="pkg-name"
                placeholder="Ex. Forfait Rééducation Langage (10 séances)"
                required
                value={packageForm.name}
                onChange={(e) =>
                  setPackageForm({ ...packageForm, name: e.target.value })
                }
              />
              <FieldError id="pkg-name-error">
                {getFieldError(fieldErrors, "name")}
              </FieldError>
            </div>

            <div className="space-y-1.5">
              <RequiredLabel htmlFor="pkg-description">
                Description
              </RequiredLabel>
              <Input
                id="pkg-description"
                placeholder="Ex. Valable pour la rééducation articulatoire"
                value={packageForm.description}
                onChange={(e) =>
                  setPackageForm({
                    ...packageForm,
                    description: e.target.value,
                  })
                }
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <RequiredLabel htmlFor="pkg-sessionCount" required>
                  Nombre de séances
                </RequiredLabel>
                <Input
                  id="pkg-sessionCount"
                  type="number"
                  min="1"
                  required
                  value={packageForm.sessionCount}
                  onChange={(e) =>
                    setPackageForm({
                      ...packageForm,
                      sessionCount: e.target.value,
                    })
                  }
                />
                <FieldError id="pkg-sessionCount-error">
                  {getFieldError(fieldErrors, "sessionCount")}
                </FieldError>
              </div>

              <div className="space-y-1.5">
                <RequiredLabel htmlFor="pkg-price" required>
                  Prix (DH)
                </RequiredLabel>
                <Input
                  id="pkg-price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={packageForm.price}
                  onChange={(e) =>
                    setPackageForm({ ...packageForm, price: e.target.value })
                  }
                />
                <FieldError id="pkg-price-error">
                  {getFieldError(fieldErrors, "price")}
                </FieldError>
              </div>
            </div>

            <div className="space-y-1.5">
              <RequiredLabel htmlFor="pkg-validity">
                Durée de validité (jours, facultatif)
              </RequiredLabel>
              <Input
                id="pkg-validity"
                type="number"
                min="1"
                placeholder="Ex. 90 (laisser vide pour illimité)"
                value={packageForm.validityDays}
                onChange={(e) =>
                  setPackageForm({
                    ...packageForm,
                    validityDays: e.target.value,
                  })
                }
              />
            </div>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={packageForm.isActive}
                onChange={(e) =>
                  setPackageForm({ ...packageForm, isActive: e.target.checked })
                }
                className="size-4 accent-primary focus:ring-ring"
              />
              <span>Forfait actif et disponible à la souscription</span>
            </label>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setPackageModal(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {isSaving ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* CONFIRMATION SUPPRESSION FORFAIT */}
      {pendingDeletePackage && (
        <ConfirmDialog
          title="Supprimer le forfait"
          description={`Êtes-vous sûr de vouloir supprimer le forfait « ${pendingDeletePackage.name} » ?`}
          confirmLabel="Supprimer"
          variant="destructive"
          isLoading={isSaving}
          onConfirm={deletePackage}
          onCancel={() => setPendingDeletePackage(null)}
        />
      )}

      {/* MODAL DU JOURNAL DE FORFAIT (LEDGER) */}
      {selectedLedgerPackage && (
        <PackageLedgerModal
          patientPackage={selectedLedgerPackage}
          onClose={() => setSelectedLedgerPackage(null)}
        />
      )}
    </section>
  );
}

// Composant Modal réutilisable pour afficher le détail et l'historique des transactions d'un forfait
export function PackageLedgerModal({ patientPackage, onClose }) {
  const pStatus =
    packageStatuses[patientPackage.status] || packageStatuses.ACTIVE;
  const payStatus =
    packagePaymentStatuses[patientPackage.paymentStatus] ||
    packagePaymentStatuses.UNPAID;

  const totalPaymentsAmount = useMemo(() => {
    return (patientPackage.payments || []).reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0,
    );
  }, [patientPackage.payments]);

  const soldeDu = Math.max(
    0,
    Number(patientPackage.agreedPrice) - totalPaymentsAmount,
  );

  return (
    <Modal
      title={`Détail du forfait — ${patientPackage.package?.name || "Forfait sur mesure"}`}
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Résumé du forfait */}
        <div className="grid gap-3 rounded-xl border border-line bg-surface-soft p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Patient
            </p>
            <p className="mt-0.5 font-medium text-fg">
              {patientPackage.patient?.firstName}{" "}
              {patientPackage.patient?.lastName}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Souscription
            </p>
            <p className="mt-0.5 text-sm text-fg">
              {formatDate(patientPackage.purchasedAt)}
              {patientPackage.expiresAt && (
                <span className="text-muted">
                  {" "}
                  · Expiration le {formatDate(patientPackage.expiresAt)}
                </span>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Séances consommées
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-lg font-bold text-fg">
                {patientPackage.sessionsConsumed} /{" "}
                {patientPackage.sessionsIncluded}
              </span>
              <Badge variant={pStatus.variant} title={pStatus.description}>
                {pStatus.label}
              </Badge>
            </div>
            {patientPackage.sessionsConsumed >
              patientPackage.sessionsIncluded && (
              <p className="mt-1 text-xs font-bold text-danger">
                Attention : Solde de séances négatif !
              </p>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Situation financière
            </p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-lg font-bold text-primary">
                {formatDH(patientPackage.agreedPrice)}
              </span>
              <Badge variant={payStatus.variant} title={payStatus.description}>
                {payStatus.label}
              </Badge>
            </div>
            {soldeDu > 0 && (
              <p className="mt-1 text-xs text-muted">
                Reste à payer :{" "}
                <strong className="text-danger">{formatDH(soldeDu)}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Transactions / Déductions de séances */}
        <div>
          <h3 className="mb-2.5 text-sm font-semibold">
            Journal des mouvements de séances (
            {patientPackage.transactions?.length || 0})
          </h3>
          {!patientPackage.transactions ||
          patientPackage.transactions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line p-4 text-center text-sm text-muted">
              Aucune transaction enregistrée pour ce forfait.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {patientPackage.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg border border-line bg-surface p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-fg">
                      {transactionTypeLabels[tx.type] || tx.type}
                      {tx.notes && (
                        <span className="ms-1.5 font-normal text-muted">
                          — {tx.notes}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted">
                      {formatDateTime(tx.recordedAt)}
                      {tx.recordedBy?.name && ` · ${tx.recordedBy.name}`}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold ${
                      tx.deltaSessions > 0
                        ? "text-success"
                        : tx.deltaSessions < 0
                          ? "text-danger"
                          : "text-muted"
                    }`}
                  >
                    {tx.deltaSessions > 0
                      ? `+${tx.deltaSessions}`
                      : tx.deltaSessions}{" "}
                    séance
                    {Math.abs(tx.deltaSessions) > 1 ? "s" : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Historique des règlements associés */}
        <div>
          <h3 className="mb-2.5 text-sm font-semibold">
            Règlements reçus ({patientPackage.payments?.length || 0})
          </h3>
          {!patientPackage.payments || patientPackage.payments.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line p-4 text-center text-sm text-muted">
              Aucun versement enregistré.
            </p>
          ) : (
            <div className="space-y-2 max-h-44 overflow-y-auto">
              {patientPackage.payments.map((pm) => (
                <div
                  key={pm.id}
                  className="flex items-center justify-between rounded-lg border border-line bg-surface p-3 text-sm"
                >
                  <div>
                    <span className="font-semibold text-fg">
                      {formatDH(pm.amount)}
                    </span>
                    <Badge variant="secondary" className="ms-2">
                      {paymentMethods[pm.method] || pm.method}
                    </Badge>
                    <p className="text-xs text-muted">
                      {formatDateTime(pm.paidAt)}
                      {pm.notes && ` · ${pm.notes}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-line pt-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Fermer
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function EmptyState({ Icon, title, subtitle, className = "" }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-12 text-center ${className}`}
    >
      <Icon className="mb-3 size-10 text-muted" aria-hidden="true" />
      <h3 className="font-semibold text-fg">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{subtitle}</p>
    </div>
  );
}
