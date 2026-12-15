import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireStaff } from "@/lib/auth";
import { findRecord, loadOptions } from "@/lib/data";
import type { EntityName } from "@/lib/entities";
import { formFields, type Lookups } from "@/lib/fields";
import { RecordForm } from "./RecordForm";
import { PageHeader } from "./ui";

async function loadLookups(db: SupabaseClient, entity: EntityName): Promise<Lookups> {
  if (entity !== "shipments") return {};
  const [customers, drivers, vehicles] = await Promise.all([
    loadOptions(db, "customers", "company"), loadOptions(db, "drivers", "name"), loadOptions(db, "vehicles", "vehicle_number"),
  ]);
  return { customers, drivers, vehicles };
}

export async function NewPage({ entity, title, values }: { entity: EntityName; title: string; values?: Record<string, unknown> }) {
  const { db } = await requireStaff();
  return (
    <>
      <PageHeader title={title} back={{ href: `/${entity}`, label: "Back to list" }} />
      <RecordForm entity={entity} fields={formFields[entity](await loadLookups(db, entity))} values={values} />
    </>
  );
}

export async function EditPage({ entity, id, title }: { entity: EntityName; id: string; title: string }) {
  const { db } = await requireStaff();
  const record = await findRecord<Record<string, unknown>>(db, entity, id);
  if (!record) notFound();
  return (
    <>
      <PageHeader title={title} back={{ href: `/${entity}/${id}`, label: "Back" }} />
      <RecordForm entity={entity} id={id} values={record} fields={formFields[entity](await loadLookups(db, entity))} />
    </>
  );
}
