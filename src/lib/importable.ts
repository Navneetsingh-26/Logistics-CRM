import type { EntityName } from "./entities";

/** Tables that can be filled from a CSV or Excel file. */
export const IMPORTABLE = ["customers", "drivers", "vehicles", "leads"] as const;
export type Importable = (typeof IMPORTABLE)[number];
export const isImportable = (name: string): name is Importable => (IMPORTABLE as readonly string[]).includes(name);
export const isExportable = (name: string): name is EntityName =>
  ["customers", "drivers", "vehicles", "leads", "shipments", "quotes", "invoices"].includes(name);
