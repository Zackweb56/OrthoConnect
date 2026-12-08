"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CreditCard, Package, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorBanner, apiRequest, formatDate, formatDateTime } from "@/components/owner/shared";
import {
  formatDH,
  packagePaymentStatuses,
  packageStatuses,
  paymentMethods,
} from "@/components/cabinet/billing-workspace";
import {
  ChildSelector,
  GuardianEmptyState,
  GuardianInfoAlert,
  GuardianLoading,
} from "@/components/guardian/guardian-shared";

export function GuardianBilling() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPatientId = searchParams.get("patientId") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const url = requestedPatientId
      ? `/api/guardian/billing?patientId=${encodeURIComponent(requestedPatientId)}`
      : "/api/guardian/billing";

    apiRequest(url)
      .then((res) => {
        if (active) {
          setData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestedPatientId]);

  function handleSelectChild(childId) {
    setLoading(true);
    router.replace(`/guardian/billing?patientId=${encodeURIComponent(childId)}`);
  }

  if (loading && !data) {
    return <GuardianLoading label="Chargement des forfaits…" />;
  }

  if (error) {
    return <ErrorBanner message={error} />;
  }

  const { patients = [], activePatient, patientPackages = [], payments = [] } =
    data || {};

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-fg">Forfaits &amp; Paiements</h1>
        {activePatient && (
          <p className="text-sm text-muted">
            Suivi des séances incluses et reçus de règlement pour{" "}
            <strong className="text-fg">{activePatient.firstName}</strong>.
          </p>
        )}
      </div>

      <ChildSelector
        patients={patients}
        activePatientId={activePatient?.id}
        onSelect={handleSelectChild}
      />

      <GuardianInfoAlert>
        Consultez ici le nombre de séances restantes sur vos forfaits et l’historique de vos paiements (en DH).
      </GuardianInfoAlert>

      {/* Forfaits */}
      <Card className="rounded-3xl border-line bg-surface shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Package className="size-5" aria-hidden="true" />
            </span>
            Forfaits ({patientPackages.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {patientPackages.length === 0 ? (
            <GuardianEmptyState
              Icon={Package}
              title="Aucun forfait souscrit"
              subtitle="Les forfaits de séances attribués par le cabinet apparaîtront ici."
            />
          ) : (
            <div className="space-y-3">
              {patientPackages.map((pkg) => {
                const status = packageStatuses[pkg.status] ?? {
                  label: pkg.status,
                  variant: "secondary",
                };
                const payStatus = packagePaymentStatuses[pkg.paymentStatus] ?? {
                  label: pkg.paymentStatus,
                  variant: "secondary",
                };
                const remaining = pkg.sessionsIncluded - pkg.sessionsConsumed;
                const pct = Math.min(
                  100,
                  Math.round(
                    (pkg.sessionsConsumed / Math.max(1, pkg.sessionsIncluded)) *
                      100,
                  ),
                );

                return (
                  <div
                    key={pkg.id}
                    className="space-y-3 rounded-2xl border border-line bg-surface-soft/35 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-fg">
                          {pkg.package?.name || "Forfait sur mesure"}
                        </h3>
                        <p className="mt-0.5 text-xs text-muted">
                          Souscrit le {formatDate(pkg.purchasedAt)}
                          {pkg.expiresAt
                            ? ` · Expire le ${formatDate(pkg.expiresAt)}`
                            : " · Sans date d'expiration"}
                        </p>
                      </div>
                      <span className="text-base font-bold text-primary">
                        {formatDH(pkg.agreedPrice)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={status.variant}>{status.label}</Badge>
                      <Badge variant={payStatus.variant}>{payStatus.label}</Badge>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-medium">
                        <span className="text-fg">
                          {pkg.sessionsConsumed} / {pkg.sessionsIncluded} séances
                          utilisées
                        </span>
                        <span
                          className={
                            remaining < 0
                              ? "font-bold text-danger"
                              : "font-bold text-primary"
                          }
                        >
                          {remaining >= 0
                            ? `${remaining} restante${remaining > 1 ? "s" : ""}`
                            : `${remaining} séance(s)`}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-line/60">
                        <div
                          className={`h-full rounded-full transition-all ${
                            remaining < 0
                              ? "bg-danger"
                              : pct >= 100
                                ? "bg-muted"
                                : "bg-primary"
                          }`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Paiements / Reçus */}
      <Card className="rounded-3xl border-line bg-surface shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent-2/40 text-fg">
              <Receipt className="size-5" aria-hidden="true" />
            </span>
            Reçus de paiement ({payments.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <GuardianEmptyState
              Icon={CreditCard}
              title="Aucun paiement enregistré"
              subtitle="Vos reçus de règlement (espèces, virement, carte, chèque) apparaîtront ici."
            />
          ) : (
            <div className="space-y-2.5">
              {payments.map((pm) => (
                <div
                  key={pm.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-fg">
                        {formatDH(pm.amount)}
                      </span>
                      <Badge variant="secondary">
                        {paymentMethods[pm.method] || pm.method}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted">
                      {formatDateTime(pm.paidAt)}
                      {" · "}
                      {pm.patientPackage?.package?.name ||
                        (pm.patientPackage
                          ? "Forfait sur mesure"
                          : "Séance directe / Hors forfait")}
                    </p>
                    {pm.notes && (
                      <p className="text-xs text-muted italic">{pm.notes}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
