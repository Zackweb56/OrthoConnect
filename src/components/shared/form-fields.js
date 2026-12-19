"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Eye, EyeOff, RefreshCw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function RequiredFieldsNotice() {
  return (
    <Alert variant="info" className="rounded-lg px-3 py-2">
      Les champs marqués d’une étoile <span className="font-bold text-danger">*</span> sont obligatoires.
    </Alert>
  );
}

export function RequiredLabel({ htmlFor, children, required = false }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {children}
      {required && (
        <span className="ms-1 text-danger" aria-hidden="true">
          *
        </span>
      )}
      {required && <span className="sr-only"> (obligatoire)</span>}
    </label>
  );
}

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-sm text-danger">
      {children}
    </p>
  );
}

export function getFieldError(fieldErrors, fieldName) {
  const directError = fieldErrors?.[fieldName];
  if (directError?.length) return directError[0];
  const nestedError = Object.entries(fieldErrors ?? {}).find(([name]) =>
    name.startsWith(`${fieldName}.`),
  )?.[1];
  return Array.isArray(nestedError) ? nestedError[0] : nestedError;
}

export function PasswordInput({
  id,
  value,
  onChange,
  required,
  autoComplete,
  placeholder = "Saisissez un mot de passe",
  onGenerate,
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        required={required}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="pe-20"
        {...props}
      />
      <div className="absolute inset-y-0 end-1 flex items-center">
        {onGenerate && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Générer un mot de passe sécurisé"
            title="Générer un mot de passe sécurisé"
            onClick={onGenerate}
          >
            <RefreshCw aria-hidden="true" />
          </Button>
        )}
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          title={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </Button>
      </div>
    </div>
  );
}

export function generateStrongPassword() {
  const groups = [
    "abcdefghijkmnopqrstuvwxyz",
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "23456789",
    "!@#$%^&*()-_=+[]{}",
  ];
  const allCharacters = groups.join("");
  const randomIndex = (length) => {
    const range = 0x100000000;
    const limit = Math.floor(range / length) * length;
    let value;
    do {
      value = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    } while (value >= limit);
    return value % length;
  };
  const characters = groups.map((group) => group[randomIndex(group.length)]);
  while (characters.length < 20) {
    characters.push(allCharacters[randomIndex(allCharacters.length)]);
  }
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1);
    [characters[index], characters[swapIndex]] = [
      characters[swapIndex],
      characters[index],
    ];
  }
  return characters.join("");
}

function normalizeSearchText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Lightweight searchable dropdown supporting grouped options without external dependencies.
 */
export function SearchableSelect({
  id,
  label,
  options = [],
  value = "",
  onChange,
  placeholder = "Rechercher ou sélectionner…",
  emptyOptionLabel = "Aucune sélection",
  disabled = false,
}) {
  const containerRef = useRef(null);
  const listboxRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) {
      listboxRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [open]);

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value) ?? null,
    [options, value],
  );

  useEffect(() => {
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const groupedOptions = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query);
    const filtered = normalizedQuery
      ? options.filter((option) => {
          const matchLabel = normalizeSearchText(option.label).includes(normalizedQuery);
          const matchGroup = option.group
            ? normalizeSearchText(option.group).includes(normalizedQuery)
            : false;
          return matchLabel || matchGroup;
        })
      : options;

    const groups = [];
    const groupMap = new Map();
    for (const option of filtered) {
      const groupName = option.group || "";
      if (!groupMap.has(groupName)) {
        const entry = { group: groupName, items: [] };
        groupMap.set(groupName, entry);
        groups.push(entry);
      }
      groupMap.get(groupName).items.push(option);
    }
    return groups;
  }, [options, query]);

  const inputValue = open ? query : (selectedOption?.label ?? "");

  function selectValue(nextValue) {
    onChange(nextValue);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <Input
          id={id}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          placeholder={selectedOption ? selectedOption.label : placeholder}
          value={inputValue}
          className="ps-9 pe-16"
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onClick={() => {
            if (!open) {
              setOpen(true);
              setQuery("");
            }
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              setQuery("");
            }
          }}
        />
        <div className="absolute inset-y-0 end-1 flex items-center gap-0.5">
          {(value || (open && query)) && !disabled && (
            <button
              type="button"
              aria-label="Effacer la sélection"
              title="Effacer la sélection"
              className="flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-soft hover:text-fg"
              onClick={() => {
                if (open && query) {
                  setQuery("");
                } else {
                  selectValue("");
                }
              }}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            aria-label={open ? "Fermer la liste" : "Ouvrir la liste"}
            className="flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-soft hover:text-fg disabled:opacity-50"
            onClick={() => {
              setOpen((current) => {
                const next = !current;
                if (next) setQuery("");
                return next;
              });
            }}
          >
            <ChevronDown
              className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {open && (
        <div
          ref={listboxRef}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1.5 max-h-52 w-full overflow-y-auto rounded-lg border border-line bg-surface shadow-lg"
        >
          <button
            type="button"
            role="option"
            aria-selected={!value}
            className={`flex min-h-10 w-full items-center px-3 py-2 text-start text-sm transition-colors hover:bg-surface-soft ${
              !value ? "bg-primary/5 font-medium text-primary" : "text-muted"
            }`}
            onClick={() => selectValue("")}
          >
            {emptyOptionLabel}
          </button>

          {groupedOptions.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-muted">
              Aucun résultat pour « {query} ».
            </p>
          ) : (
            groupedOptions.map(({ group, items }) => (
              <div key={group || "__ungrouped__"} className="border-t border-line/60">
                {group && (
                  <div className="sticky top-0 bg-surface-soft px-3 py-1.5 text-xs font-semibold tracking-wide text-muted">
                    {group}
                  </div>
                )}
                {items.map((option) => {
                  const selected = option.value === value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`flex min-h-10 w-full items-center px-3 py-2 text-start text-sm transition-colors hover:bg-surface-soft ${
                        selected
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-fg"
                      }`}
                      onClick={() => selectValue(option.value)}
                    >
                      <span className="truncate">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
