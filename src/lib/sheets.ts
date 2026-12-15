import "server-only";
import { parse } from "csv-parse/sync";
import { readSheet } from "read-excel-file/node";
import writeExcelFile from "write-excel-file/node";
import { label } from "./constants";
import type { EntityName } from "./entities";
import { formFields, type Field } from "./fields";
import { ApiError } from "./http";
import { isImportable, type Importable } from "./importable";
import { fieldErrors, schemas } from "./schemas";
import type { Invoice, Quote, Shipment } from "./types";

type Cell = string | number | null | undefined;
type Column = { header: string; value: (row: Record<string, unknown>) => Cell };
const column = <T>(header: string, value: (row: T) => Cell): Column => ({ header, value: value as Column["value"] });

// ------------------------------------------------------------------ export

/** Tables you can import use their form labels as headers, so an exported file can be imported again. */
function exportColumns(name: EntityName): Column[] {
  if (isImportable(name)) {
    return formFields[name]().map((field) => ({
      header: field.label,
      value: (row) => {
        const value = row[field.name] as Cell;
        return field.options?.find((o) => o.value === value)?.label ?? value;
      },
    }));
  }
  if (name === "shipments") {
    return [
      column<Shipment>("Tracking number", (s) => s.tracking_number), column<Shipment>("Customer", (s) => s.customer.company),
      column<Shipment>("Origin", (s) => s.origin), column<Shipment>("Destination", (s) => s.destination), column<Shipment>("Carrier", (s) => s.carrier),
      column<Shipment>("Driver", (s) => s.driver?.name), column<Shipment>("Vehicle", (s) => s.vehicle?.vehicle_number),
      column<Shipment>("Pickup date", (s) => s.pickup_date), column<Shipment>("Delivery date", (s) => s.delivery_date),
      column<Shipment>("Delivered at", (s) => s.delivered_at), column<Shipment>("Weight (kg)", (s) => s.weight_kg),
      column<Shipment>("Price before GST", (s) => s.price), column<Shipment>("Status", (s) => label(s.status)), column<Shipment>("Notes", (s) => s.notes),
    ];
  }
  if (name === "quotes") {
    return [
      column<Quote>("Quote", (q) => q.quote_number), column<Quote>("For", (q) => q.customer?.company ?? q.lead?.company),
      column<Quote>("Origin", (q) => q.origin), column<Quote>("Destination", (q) => q.destination), column<Quote>("Vehicle type", (q) => label(q.vehicle_type)),
      column<Quote>("Weight (kg)", (q) => q.weight_kg), column<Quote>("Price before GST", (q) => q.price),
      column<Quote>("Valid until", (q) => q.valid_until), column<Quote>("Status", (q) => label(q.status)),
    ];
  }
  return [
    column<Invoice>("Invoice", (i) => i.invoice_number), column<Invoice>("Customer", (i) => i.buyer.name), column<Invoice>("Customer GSTIN", (i) => i.buyer.gstin),
    column<Invoice>("Issue date", (i) => i.issue_date), column<Invoice>("Due date", (i) => i.due_date), column<Invoice>("Amount before GST", (i) => i.taxable_amount),
    column<Invoice>("GST rate", (i) => i.gst_rate), column<Invoice>("CGST", (i) => i.cgst), column<Invoice>("SGST", (i) => i.sgst), column<Invoice>("IGST", (i) => i.igst),
    column<Invoice>("Total", (i) => i.total), column<Invoice>("Status", (i) => label(i.status)), column<Invoice>("Paid on", (i) => i.paid_on),
  ];
}

function csvCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  // Excel runs text that starts with = + - @ as a formula. A leading ' stops that. Import removes it again.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(name: EntityName, rows: Record<string, unknown>[]): string {
  const columns = exportColumns(name);
  const lines = [columns.map((c) => csvCell(c.header)), ...rows.map((row) => columns.map((c) => csvCell(c.value(row))))];
  // The first character (BOM) tells Excel that the file is UTF-8.
  return `﻿${lines.map((line) => line.join(",")).join("\r\n")}\r\n`;
}

export async function toXlsx(name: EntityName, rows: Record<string, unknown>[]): Promise<Uint8Array> {
  const columns = exportColumns(name);
  const header = columns.map((c) => ({ value: c.header, fontWeight: "bold" as const }));
  const body = rows.map((row) => columns.map((c) => {
    const value = c.value(row);
    if (value === null || value === undefined) return null;
    return typeof value === "number" ? { value, type: Number } : { value: String(value), type: String };
  }));
  return new Uint8Array(await writeExcelFile([header, ...body], { columns: columns.map(() => ({ width: 20 })) }).toBuffer());
}

// ------------------------------------------------------------------ import

export const MAX_IMPORT_ROWS = 1000;

async function readRows(bytes: Uint8Array): Promise<unknown[][]> {
  try {
    const isExcel = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK": .xlsx files are zip files
    if (isExcel) return await readSheet(Buffer.from(bytes));
    return parse(Buffer.from(bytes), { bom: true, relax_column_count: true, skip_empty_lines: true, trim: true });
  } catch {
    throw new ApiError(422, "unreadable_file", "This file cannot be read. Save it as .csv or .xlsx and try again.");
  }
}

/** One cell -> the JSON value the API schema expects. */
function readCell(field: Field, cell: unknown): unknown {
  if (cell === null || cell === undefined || cell === "") return null;
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  const text = String(cell).trim().replace(/^'(?=[=+\-@])/, "");
  if (text === "") return null;
  if (field.type === "number") return Number(text.replaceAll(",", ""));
  // Dropdowns accept the label ("Mini truck") or the stored value ("mini_truck").
  if (field.options) return field.options.find((o) => [o.label, o.value].some((v) => v.toLowerCase() === text.toLowerCase()))?.value ?? text;
  return text;
}

/** Checks every row first. If one row is wrong, nothing is imported. */
export async function parseImport(name: Importable, bytes: Uint8Array): Promise<Record<string, unknown>[]> {
  const [header, ...rows] = await readRows(bytes);
  const fields = formFields[name]();
  const titles = (header ?? []).map((h) => String(h ?? "").trim().toLowerCase());
  const position = (field: Field) => titles.findIndex((t) => t === field.label.toLowerCase() || t === field.name);

  const missing = fields.filter((f) => f.required && f.initial === undefined && position(f) === -1);
  if (missing.length) {
    throw new ApiError(422, "missing_columns", `These columns are missing: ${missing.map((f) => f.label).join(", ")}`);
  }
  const filled = rows.map((cells, index) => ({ cells, line: index + 2 })).filter(({ cells }) => cells.some((c) => c !== null && c !== ""));
  if (filled.length === 0) throw new ApiError(422, "empty_file", "The file has no rows");
  if (filled.length > MAX_IMPORT_ROWS) throw new ApiError(422, "too_many_rows", `Import at most ${MAX_IMPORT_ROWS} rows at a time`);

  const problems: Record<string, string> = {};
  const records = filled.map(({ cells, line }) => {
    const input = Object.fromEntries(fields.flatMap((field) => {
      const at = position(field);
      const value = (at === -1 ? null : readCell(field, cells[at])) ?? field.initial ?? null;
      return [[field.name, value]];
    }));
    const result = schemas[name].create.safeParse(input);
    if (result.success) return result.data as Record<string, unknown>;
    for (const [key, message] of Object.entries(fieldErrors(result.error))) {
      problems[`Row ${line}, ${fields.find((f) => f.name === key)?.label ?? key}`] = message;
    }
    return {};
  });
  const count = Object.keys(problems).length;
  if (count) {
    throw new ApiError(422, "validation_error", `Nothing was imported. ${count} value${count === 1 ? " needs" : "s need"} fixing.`,
      Object.fromEntries(Object.entries(problems).slice(0, 50)));
  }
  return records;
}
