"use client";

import { CalendarRange, CreditCard, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  ErrorBanner,
  LoadingState,
  Modal,
  PaymentMethodBadge,
  StatusBadge,
  formatDate,
  formatDateTime,
  formatMad,
} from "./shared";

export function SubscriptionTimelineModal({
  clinicName,
  subscriptions = [],
  isLoading = false,
  error = "",
  onClose,
}) {
  const periods = subscriptions
    .flatMap((subscription) => {
      if (subscription.payments?.length) {
        return subscription.payments.map((payment) => ({
          id: payment.id,
          subscription,
          payment,
          startsAt: payment.periodStartsAt,
          endsAt: payment.periodEndsAt,
        }));
      }

      let startsAt = subscription.startsAt ?? subscription.createdAt;
      if (subscription.trialEndsAt && !subscription.startsAt) {
        startsAt = new Date(subscription.trialEndsAt);
        startsAt.setUTCDate(
          startsAt.getUTCDate() - (subscription.plan.trialDays ?? 0),
        );
      }
      return [{
        id: subscription.id,
        subscription,
        payment: null,
        startsAt,
        endsAt: subscription.trialEndsAt ?? subscription.endsAt,
      }];
    })
    .sort((left, right) => {
      const leftDate = new Date(left.startsAt ?? left.subscription.createdAt).getTime();
      const rightDate = new Date(right.startsAt ?? right.subscription.createdAt).getTime();
      return leftDate - rightDate;
    });

  return (
    <Modal
      title={`Historique des périodes — ${clinicName}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Abonnements, périodes facturées et état de paiement, classés de la plus
          ancienne à la plus récente.
        </p>
        <ErrorBanner message={error} />
        {isLoading ? (
          <div className="rounded-lg border border-line bg-surface">
            <LoadingState label="Chargement de l’historique des abonnements…" />
          </div>
        ) : periods.length ? (
          <ol className="max-h-[65vh] space-y-4 overflow-y-auto pe-1">
            {periods.map(({ id, subscription, payment, startsAt, endsAt }) => (
              <li key={id} className="relative border-s-2 border-primary/25 ps-4 sm:ps-5">
                <span
                  aria-hidden="true"
                  className="absolute -start-[5px] top-1 size-2 rounded-full bg-primary"
                />
                <article className="space-y-3 rounded-xl border border-line bg-surface p-3 sm:p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{subscription.plan.name}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                        <CalendarRange className="size-3.5" aria-hidden="true" />
                        {formatDate(startsAt)} – {formatDate(endsAt)}
                      </p>
                    </div>
                    <StatusBadge status={payment?.status ?? subscription.status} />
                  </div>
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-line pt-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted">Abonnement créé le</dt>
                      <dd className="mt-1 font-medium">
                        {formatDateTime(subscription.createdAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Périodicité</dt>
                      <dd className="mt-1 font-medium">
                        {subscription.plan.billingInterval === "yearly" ? "Annuelle" : "Mensuelle"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Montant de la facture</dt>
                      <dd className="mt-1 flex items-center gap-1.5 font-medium">
                        <CreditCard className="size-3.5 text-muted" aria-hidden="true" />
                        {payment ? formatMad(payment.amount) : "Aucune facture enregistrée"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Mode de paiement</dt>
                      <dd className="mt-1">
                        {payment ? (
                          <PaymentMethodBadge method={payment.method} />
                        ) : (
                          <Badge
                            variant="info"
                            title="Cette période ne possède pas de facture enregistrée."
                          >
                            Période sans facture
                          </Badge>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Paiement enregistré le</dt>
                      <dd className="mt-1 font-medium">{formatDateTime(payment?.paidAt)}</dd>
                    </div>
                    {payment?.reference && (
                      <div>
                        <dt className="text-xs text-muted">Référence</dt>
                        <dd className="mt-1 break-all font-medium">{payment.reference}</dd>
                      </div>
                    )}
                    {payment?.createdAt && (
                      <div>
                        <dt className="text-xs text-muted">Facture créée le</dt>
                        <dd className="mt-1 font-medium">{formatDateTime(payment.createdAt)}</dd>
                      </div>
                    )}
                    {subscription.cancelledAt && (
                      <div>
                        <dt className="text-xs text-muted">Abonnement annulé le</dt>
                        <dd className="mt-1 font-medium">
                          {formatDateTime(subscription.cancelledAt)}
                        </dd>
                      </div>
                    )}
                    {payment?.notes && (
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-muted">Note de paiement</dt>
                        <dd className="mt-1 flex items-start gap-1.5 whitespace-pre-wrap">
                          <FileText className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden="true" />
                          {payment.notes}
                        </dd>
                      </div>
                    )}
                  </dl>
                </article>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-lg border border-dashed border-line p-5 text-center text-sm text-muted">
            Aucun historique d’abonnement ou de période disponible pour ce cabinet.
          </p>
        )}
      </div>
    </Modal>
  );
}
