"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { callApi } from "@/lib/client";
import type { SchemaName } from "@/lib/entities";
import type { Field } from "@/lib/fields";
import { fieldErrors, schemas } from "@/lib/schemas";

type Values = Record<string, unknown>;

/** Form text -> the JSON types the API expects. Empty boxes become null. */
function readValues(form: HTMLFormElement, fields: Field[]): Values {
  const data = new FormData(form);
  return Object.fromEntries(fields.map((field) => {
    const text = String(data.get(field.name) ?? "").trim();
    if (text === "") return [field.name, null];
    return [field.name, field.type === "number" || field.numeric ? Number(text) : text];
  }));
}

/** One form for every table. With an id it edits (PATCH), without an id it creates (POST). */
export function RecordForm({ entity, fields: allFields, id, values = {}, returnTo, submitLabel, noCancel }: {
  entity: SchemaName; fields: Field[]; id?: string; values?: Values; returnTo?: string; submitLabel?: string; noCancel?: boolean;
}) {
  const fields = allFields.filter((field) => !(id && field.onlyNew));
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  function showErrors(next: Record<string, string>, text: string) {
    setErrors(next);
    setMessage(text);
    const firstBad = fields.find((field) => next[field.name]);
    if (firstBad) form.current?.querySelector<HTMLElement>(`[name="${firstBad.name}"]`)?.focus();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = readValues(event.currentTarget, fields);
    // Check in the browser first for a fast answer. The server checks again.
    const checked = (id ? schemas[entity].update : schemas[entity].create).safeParse(input);
    if (!checked.success) return showErrors(fieldErrors(checked.error), "Please fix the fields below");

    setSaving(true);
    setErrors({});
    setMessage("");
    const result = await callApi<{ id: string }>(id ? "PATCH" : "POST", id ? `/api/${entity}/${id}` : `/api/${entity}`, input);
    if (!result.ok) {
      setSaving(false);
      return showErrors(result.fields, result.message);
    }
    router.push(returnTo ?? `/${entity}/${result.data.id}`);
    router.refresh();
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="card grid max-w-3xl gap-x-5 gap-y-4 sm:grid-cols-2">
      {message && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 sm:col-span-2">{message}</p>}
      {fields.map((field) => {
        if (field.type === "hidden") return <input key={field.name} type="hidden" name={field.name} defaultValue={String(values[field.name] ?? "")} />;
        const error = errors[field.name];
        const common = {
          id: field.name,
          name: field.name,
          className: "input",
          defaultValue: String(values[field.name] ?? (id ? "" : field.initial ?? "")),
          "aria-invalid": Boolean(error),
          "aria-required": field.required,
          "aria-describedby": error ? `${field.name}-error` : field.hint ? `${field.name}-hint` : undefined,
        };
        return (
          <div key={field.name} className={field.type === "textarea" ? "sm:col-span-2" : undefined}>
            <label htmlFor={field.name} className="mb-1 block text-sm font-medium">
              {field.label}{!field.required && <span className="font-normal text-ink-600"> (optional)</span>}
            </label>
            {field.type === "textarea" ? <textarea rows={3} {...common} />
              : field.type === "select" ? (
                <select {...common}>
                  {(!field.required || field.initial === undefined) && <option value="">{field.required ? "Choose…" : "None"}</option>}
                  {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : <input type={field.type ?? "text"} step={field.type === "number" ? "any" : undefined} {...common} />}
            {error ? <p id={`${field.name}-error`} className="mt-1 text-sm text-red-700">{error}</p>
              : field.hint && <p id={`${field.name}-hint`} className="mt-1 text-xs text-ink-600">{field.hint}</p>}
          </div>
        );
      })}
      <div className="flex gap-3 sm:col-span-2">
        <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : submitLabel ?? (id ? "Save changes" : "Create")}</button>
        {!noCancel && <button type="button" className="btn" onClick={() => router.back()}>Cancel</button>}
      </div>
    </form>
  );
}
