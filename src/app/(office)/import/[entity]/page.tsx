import { notFound } from "next/navigation";
import { UploadForm } from "@/components/UploadForm";
import { PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { label } from "@/lib/constants";
import { formFields } from "@/lib/fields";
import { isImportable } from "@/lib/importable";

export const metadata = { title: "Import" };

export default async function Page({ params }: PageProps<"/import/[entity]">) {
  const { entity } = await params;
  await requireStaff();
  if (!isImportable(entity)) notFound();
  return (
    <>
      <PageHeader title={`Import ${entity}`} back={{ href: `/${entity}`, label: label(entity) }} />
      <section className="card max-w-3xl">
        <UploadForm url={`/api/import/${entity}`} label="CSV or Excel file, up to 1000 rows" accept=".csv,.xlsx" button="Import" doneMessage={`{n} ${entity} imported`} />
        <h2 className="mt-7 mb-2">Columns</h2>
        <p className="mb-3 text-sm text-ink-600">The first row must hold these names. The order does not matter. If one row has a mistake, nothing is imported, so you can fix the file and try again.</p>
        <ul className="list-disc pl-5 text-sm">
          {formFields[entity]().map((f) => (
            <li key={f.name}>{f.label}{f.required && f.initial === undefined && <strong className="font-medium"> (required)</strong>}
              {f.options && f.name !== "state_code" && <span className="text-ink-600">: {f.options.map((o) => o.label).join(", ")}</span>}
              {f.type === "date" && <span className="text-ink-600">: like 2026-04-30</span>}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
