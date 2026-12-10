import { FieldError, getFieldError, RequiredFieldsNotice, RequiredLabel } from "@/components/shared/form-fields";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Check, Loader2 } from "lucide-react";
import { ErrorBanner, Modal } from "@/components/owner/shared";

export function PatientFormModal({ title, onClose, onSubmit, isSaving, error, submitLabel, children }) {
  return (
    <Modal title={title} onClose={() => !isSaving && onClose()}>
      <form className="space-y-5" onSubmit={onSubmit}>
        <ErrorBanner message={error} />
        <RequiredFieldsNotice />
        {children}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={isSaving} onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={isSaving}>{isSaving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}{isSaving ? "Enregistrement…" : submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function GuardianCreateFields({ guardian, update, errors = {}, idPrefix = "guardian" }) {
  const fields = [
    ["firstName", "Prénom", "text", true, "Ex. Amina"],
    ["lastName", "Nom", "text", true, "Ex. El Amrani"],
    ["phonePrimary", "Téléphone principal", "tel", true, "Ex. 06 12 34 56 78"],
    ["phoneSecondary", "Téléphone secondaire", "tel", false, "Ex. 05 22 12 34 56"],
    ["relationship", "Lien avec le patient", "text", false, "Ex. Mère, père, tuteur"],
    ["email", "Adresse e-mail", "email", false, "Ex. nom@exemple.ma"],
    ["address", "Adresse", "text", false, "Adresse du tuteur"],
    ["notes", "Notes sur le tuteur", "text", false, "Informations utiles sur le tuteur"],
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map(([name, label, type, required, placeholder]) => {
        const id = `${idPrefix}-${name}`;
        const error = getFieldError(errors, `guardian.${name}`);
        return (
          <div key={name} className="space-y-2">
            <RequiredLabel htmlFor={id} required={required}>{label}</RequiredLabel>
            <Input id={id} type={type} value={guardian?.[name] ?? ""} required={required} placeholder={placeholder} aria-invalid={Boolean(error)} onChange={(event) => update(name, event.target.value)} />
            <FieldError>{error}</FieldError>
          </div>
        );
      })}
    </div>
  );
}

export function PatientIdentityFields({ form, update, errors = {}, includeStatus = false, idPrefix = "patient" }) {
  const fields = [
    ["firstName", "Prénom", true, "Ex. Lina"],
    ["lastName", "Nom", true, "Ex. El Amrani"],
  ];
  return (
    <fieldset className="space-y-4 border-b border-line pb-5 last:border-b-0 last:pb-0">
      <legend className="text-base font-semibold">Patient</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([name, label, required, placeholder]) => {
          const id = `${idPrefix}-${name}`;
          const error = getFieldError(errors, name);
          return (
            <div key={name} className="space-y-2">
              <RequiredLabel htmlFor={id} required={required}>{label}</RequiredLabel>
              <Input id={id} value={form[name] ?? ""} required={required} placeholder={placeholder} aria-invalid={Boolean(error)} onChange={(event) => update(name, event.target.value)} />
              <FieldError>{error}</FieldError>
            </div>
          );
        })}
        <div className="space-y-2">
          <RequiredLabel htmlFor={`${idPrefix}-gender`}>Genre</RequiredLabel>
          <select id={`${idPrefix}-gender`} value={form.gender ?? ""} onChange={(event) => update("gender", event.target.value)} className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm">
            <option value="">Non renseigné</option><option value="FEMALE">Féminin</option><option value="MALE">Masculin</option><option value="OTHER">Autre</option>
          </select>
          <FieldError>{getFieldError(errors, "gender")}</FieldError>
        </div>
        <div className="space-y-2">
          <RequiredLabel htmlFor={`${idPrefix}-birthDate`}>Date de naissance</RequiredLabel>
          <Input id={`${idPrefix}-birthDate`} type="date" value={form.birthDate ?? ""} aria-invalid={Boolean(getFieldError(errors, "birthDate"))} onChange={(event) => update("birthDate", event.target.value)} />
          <FieldError>{getFieldError(errors, "birthDate")}</FieldError>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={Boolean(form.birthDateApprox)} onChange={(event) => update("birthDateApprox", event.target.checked)} className="size-4 accent-primary" />Date de naissance approximative</label>
        {includeStatus && (
          <div className="space-y-2">
            <RequiredLabel htmlFor={`${idPrefix}-status`}>Statut</RequiredLabel>
            <select id={`${idPrefix}-status`} value={form.status ?? "ACTIVE"} onChange={(event) => update("status", event.target.value)} className="h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm"><option value="ACTIVE">Actif</option><option value="INACTIVE">Inactif</option><option value="ARCHIVED">Archivé</option></select>
          </div>
        )}
        <div className="space-y-2 sm:col-span-2">
          <RequiredLabel htmlFor={`${idPrefix}-notes`}>Notes</RequiredLabel>
          <textarea id={`${idPrefix}-notes`} className="min-h-20 w-full rounded-lg border border-line bg-surface p-3 text-sm placeholder:text-muted" value={form.notes ?? ""} placeholder="Ajouter des informations utiles sur le patient" onChange={(event) => update("notes", event.target.value)} />
        </div>
      </div>
    </fieldset>
  );
}
