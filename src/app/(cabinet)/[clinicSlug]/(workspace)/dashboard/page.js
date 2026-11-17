import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

const accessMessages = {
  "clinic-unavailable":
    "Vous ne pouvez pas accéder à ce cabinet. Vous avez été redirigé vers votre espace habituel.",
  "patients-permission":
    "Votre rôle ne vous autorise pas à consulter les dossiers patients. Contactez l’administrateur de votre cabinet pour vérifier vos permissions.",
  "patient-unavailable":
    "Ce dossier patient est introuvable ou n’est pas accessible depuis votre cabinet.",
};

export default async function ClinicDashboardPage({ searchParams }) {
  const query = await searchParams;
  const accessMessage = Object.hasOwn(accessMessages, query?.access)
    ? accessMessages[query.access]
    : null;

  return (
    <section className="space-y-6">
      {accessMessage && (
        <p
          role="alert"
          className="rounded-lg border border-danger/25 bg-danger/10 p-4 text-sm text-danger"
        >
          {accessMessage}
        </p>
      )}
      <div className="space-y-2">
        <Badge variant="outline">Phase 2</Badge>
        <h2 className="text-xl font-semibold sm:text-2xl">Tableau de bord</h2>
        <p className="text-muted">
          Votre espace de travail — le contenu métier sera ajouté plus tard.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Bienvenue dans votre cabinet</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted">
            Patients, rendez-vous et suivi seront disponibles dans les phases
            suivantes.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
