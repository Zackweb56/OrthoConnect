"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArchiveX,
  Check,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Modal,
  ConfirmDialog,
  ErrorBanner,
  LoadingState,
  apiRequest,
  notifyToast,
} from "@/components/owner/shared";

const TABS = [
  { id: "domains", label: "Domaines" },
  { id: "difficulties", label: "Difficultés" },
  { id: "skills", label: "Compétences" },
];

export function ClinicalSettings({ clinicSlug, clinicId, canManage }) {
  const base = `/api/clinic/${encodeURIComponent(clinicSlug)}/clinical-references`;
  const [domains, setDomains] = useState([]);
  const [kind, setKind] = useState("domains");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [saving, setSaving] = useState(false);
  const [changingStatus, setChangingStatus] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // list filters
  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState("all");
  const [showInactive, setShowInactive] = useState(false);

  useEffect(() => {
    let active = true;
    async function fetchReferences() {
      try {
        const payload = await apiRequest(base);
        if (active) {
          setDomains(payload.domains);
          setError("");
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchReferences();
    return () => {
      active = false;
    };
  }, [base, refreshKey]);

  // silent reload (no full-screen loader flicker after save/delete)
  const reload = () => setRefreshKey((key) => key + 1);

  function changeKind(nextKind) {
    setKind(nextKind);
    setQuery("");
    setDomainFilter("all");
  }

  function openCreate() {
    setForm({
      code: "",
      label: "",
      domainId: domainFilter !== "all" ? domainFilter : (domains[0]?.id ?? ""),
      order: 0,
    });
    setEditing({ mode: "create" });
  }

  function openEdit(item) {
    setForm({
      code: item.code,
      label: item.label,
      domainId: item.domainId ?? "",
      order: item.order ?? 0,
      isActive: item.isActive,
    });
    setEditing({ mode: "edit", item });
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const method = editing.mode === "edit" ? "PATCH" : "POST";
      const url =
        editing.mode === "edit"
          ? `${base}/${kind}/${editing.item.id}`
          : `${base}/${kind}`;
      const payload =
        kind === "domains"
          ? {
              code: form.code,
              label: form.label,
              ...(editing.mode === "edit"
                ? { isActive: form.isActive, order: form.order }
                : { order: form.order }),
            }
          : {
              code: form.code,
              label: form.label,
              domainId: form.domainId || null,
              ...(editing.mode === "edit" ? { isActive: form.isActive } : {}),
            };
      await apiRequest(url, { method, body: JSON.stringify(payload) });
      notifyToast("Référentiel clinique enregistré.");
      setEditing(null);
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(item, isActive) {
    setChangingStatus(item.id);
    try {
      await apiRequest(`${base}/${kind}/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      });
      notifyToast(
        isActive ? "L’élément a été activé." : "L’élément a été désactivé.",
      );
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setChangingStatus(null);
    }
  }

  async function deleteItem(item) {
    setDeleting(true);
    try {
      await apiRequest(`${base}/${kind}/${item.id}`, { method: "DELETE" });
      notifyToast("L’élément a été supprimé.");
      setPendingDelete(null);
      reload();
    } catch (requestError) {
      notifyToast(requestError.message, "error");
    } finally {
      setDeleting(false);
    }
  }

  // all rows per tab (used for counts)
  const allRows = useMemo(
    () => ({
      domains,
      difficulties: domains.flatMap((d) =>
        d.difficulties.map((i) => ({ ...i, domainLabel: d.label })),
      ),
      skills: domains.flatMap((d) =>
        d.skills.map((i) => ({ ...i, domainLabel: d.label })),
      ),
    }),
    [domains],
  );

  // rows after search / filters
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows[kind].filter((item) => {
      if (showInactive ? item.isActive !== false : item.isActive === false)
        return false;
      if (
        kind !== "domains" &&
        domainFilter !== "all" &&
        item.domainId !== domainFilter
      )
        return false;
      if (!q) return true;
      return `${item.label} ${item.code} ${item.domainLabel ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [allRows, kind, query, domainFilter, showInactive]);

  const hasFilters = query || domainFilter !== "all" || showInactive;

  if (loading) return <LoadingState />;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>Référentiel clinique</CardTitle>
        {canManage && (
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus aria-hidden="true" /> Ajouter
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <ErrorBanner message={error} />

        {/* Tabs with counts */}
        <nav
          className="flex gap-1 rounded-xl bg-surface-soft p-1"
          aria-label="Catégories du référentiel clinique"
        >
          {TABS.map(({ id, label }) => {
            const selected = kind === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={selected ? "page" : undefined}
                onClick={() => changeKind(id)}
                className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selected
                    ? "bg-surface text-foreground shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {label}
                <span className="rounded-full bg-line/60 px-2 py-0.5 text-xs tabular-nums">
                  {allRows[id].filter((i) => i.isActive !== false).length}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Toolbar: search + domain filter + inactive toggle */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher par libellé ou code"
              aria-label="Rechercher dans le référentiel"
              className="pl-9"
            />
          </div>

          {kind !== "domains" && (
            <select
              value={domainFilter}
              onChange={(event) => setDomainFilter(event.target.value)}
              aria-label="Filtrer par domaine"
              className="min-h-10 rounded-lg border border-line bg-surface px-3 py-2 text-sm sm:w-48"
            >
              <option value="all">Tous les domaines</option>
              {domains.map((domain) => (
                <option key={domain.id} value={domain.id}>
                  {domain.label}
                </option>
              ))}
            </select>
          )}

          <label className="flex items-center gap-2 whitespace-nowrap text-sm text-muted">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={showInactive}
              onChange={(event) => setShowInactive(event.target.checked)}
            />
            Afficher les inactifs
          </label>
        </div>

        {/* Scrollable grid */}
        <div className="rounded-xl border border-line bg-surface-soft/40">
          <ul className="grid max-h-[55vh] grid-cols-1 gap-3 overflow-y-auto overscroll-contain p-3 sm:grid-cols-2 2xl:grid-cols-3">
            {rows.map((item) => {
              const inactive = item.isActive === false;
              const editable = canManage && item.clinicId === clinicId;
              const statusPending = changingStatus === item.id;
              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-3 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className={`min-w-0 ${inactive ? "opacity-60" : ""}`}>
                      <p className="truncate font-medium" title={item.label}>
                        {item.label}
                      </p>
                      <p
                        className="truncate text-xs text-muted"
                        title={item.code}
                      >
                        {item.domainLabel ? `${item.domainLabel} · ` : ""}
                        {item.code}
                      </p>
                    </div>

                    {editable && (
                      <div className="-mr-1 -mt-1 gap-1 flex shrink-0 items-center">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Modifier ${item.label}`}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="text-danger hover:text-danger"
                          aria-label={`Supprimer ${item.label}`}
                          onClick={() => setPendingDelete(item)}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    {editable ? (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!inactive}
                        aria-label={`${inactive ? "Activer" : "Désactiver"} ${item.label}`}
                        disabled={statusPending}
                        onClick={() => changeStatus(item, inactive)}
                        className={`inline-flex min-h-8 items-center gap-2 rounded-full px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 ${inactive ? "bg-line/60 text-muted" : "bg-success/15 text-success"}`}
                      >
                        {statusPending ? (
                          <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className={`relative h-4 w-7 rounded-full ${inactive ? "bg-muted/40" : "bg-success"}`}
                          >
                            <span
                              className={`absolute top-0.5 size-3 rounded-full bg-surface transition-transform ${inactive ? "left-0.5" : "left-3.5"}`}
                            />
                          </span>
                        )}
                        {inactive ? "Inactif" : "Actif"}
                      </button>
                    ) : (
                      <Badge variant={inactive ? "secondary" : "success"}>
                        {inactive ? "Inactif" : "Actif"}
                      </Badge>
                    )}
                    {item.clinicId === null && (
                      <Badge variant="outline">Système</Badge>
                    )}
                  </div>
                </li>
              );
            })}

            {rows.length === 0 && (
              <li className="col-span-full flex flex-col items-center gap-2 px-4 py-10 text-center">
                {showInactive &&
                  !allRows[kind].some((item) => item.isActive === false) && (
                    <ArchiveX
                      className="size-8 text-muted"
                      aria-hidden="true"
                    />
                  )}
                <p className="font-medium">
                  {showInactive &&
                  !allRows[kind].some((item) => item.isActive === false)
                    ? "Aucun élément inactif"
                    : hasFilters
                      ? "Aucun résultat"
                      : "Aucun élément pour le moment"}
                </p>
                <p className="text-sm text-muted">
                  {showInactive &&
                  !allRows[kind].some((item) => item.isActive === false)
                    ? "Tous les éléments de cette catégorie sont actifs."
                    : hasFilters
                      ? "Essayez un autre mot-clé ou retirez les filtres."
                      : "Ajoutez un premier élément pour commencer."}
                </p>
                {hasFilters &&
                  !(
                    showInactive &&
                    !allRows[kind].some((item) => item.isActive === false)
                  ) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setQuery("");
                        setDomainFilter("all");
                        setShowInactive(false);
                      }}
                    >
                      <X aria-hidden="true" /> Réinitialiser les filtres
                    </Button>
                  )}
              </li>
            )}
          </ul>
        </div>

        <p className="text-xs text-muted" aria-live="polite">
          {rows.length} élément{rows.length > 1 ? "s" : ""} affiché
          {rows.length > 1 ? "s" : ""}
        </p>
      </CardContent>

      {/* Create / edit modal */}
      {editing && (
        <Modal
          title={
            editing.mode === "edit"
              ? "Modifier le référentiel"
              : "Ajouter au référentiel"
          }
          onClose={() => setEditing(null)}
        >
          <form className="space-y-4" onSubmit={save}>
            {kind !== "domains" && (
              <label className="block space-y-1 text-sm">
                <span>Domaine</span>
                <select
                  className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2"
                  value={form.domainId}
                  onChange={(event) =>
                    setForm({ ...form, domainId: event.target.value || null })
                  }
                >
                  <option value="">Aucun</option>
                  {domains.map((domain) => (
                    <option key={domain.id} value={domain.id}>
                      {domain.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block space-y-1 text-sm">
              <span>
                Code <RequiredMark />
              </span>
              <Input
                placeholder="Ex. LANGAGE_ORAL"
                autoCapitalize="characters"
                value={form.code}
                onChange={(event) =>
                  setForm({ ...form, code: event.target.value })
                }
                required
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>
                Libellé <RequiredMark />
              </span>
              <Input
                placeholder="Ex. Langage oral"
                value={form.label}
                onChange={(event) =>
                  setForm({ ...form, label: event.target.value })
                }
                required
              />
            </label>
            {kind === "domains" && (
              <label className="block space-y-1 text-sm">
                <span>Ordre</span>
                <Input
                  type="number"
                  value={form.order}
                  onChange={(event) =>
                    setForm({ ...form, order: Number(event.target.value) })
                  }
                />
              </label>
            )}
            {editing.mode === "edit" && (
              <label className="flex items-center gap-2 text-sm">
                Statut : {form.isActive ? "Actif" : "Inactif"}
              </label>
            )}
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setEditing(null)}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <Check aria-hidden="true" />
                )}
                {saving ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Moved outside the edit modal so it actually shows when clicking the trash icon */}
      {pendingDelete && (
        <ConfirmDialog
          title="Supprimer cet élément ?"
          description={`« ${pendingDelete.label} » sera définitivement supprimé. Cette action est possible uniquement s’il n’est utilisé dans aucun bilan.`}
          confirmLabel="Supprimer"
          variant="destructive"
          isLoading={deleting}
          onConfirm={() => deleteItem(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </Card>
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
