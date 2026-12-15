import { getRecord } from "@/lib/data";
import { api, STAFF } from "@/lib/http";
import { invoicePdf } from "@/lib/invoice-pdf";
import type { Invoice } from "@/lib/types";

export const GET = api(STAFF, async ({ db, params }) => {
  const invoice = await getRecord<Invoice>(db, "invoices", params.id);
  const pdf = await invoicePdf(invoice);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.invoice_number.replaceAll("/", "-")}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
});
