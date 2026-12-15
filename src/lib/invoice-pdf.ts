import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { stateName } from "./constants";
import { formatDate, formatNumber } from "./format";
import type { Invoice, Party } from "./types";
import { amountInWords } from "./words";

const INK = rgb(0.08, 0.15, 0.12);
const GREY = rgb(0.35, 0.42, 0.39);
const LINE = rgb(0.81, 0.85, 0.82);
const LEFT = 48;
const RIGHT = 547; // A4 is 595 points wide

/** The built-in PDF fonts only know Latin letters. Show anything else (for example Hindi or the rupee sign) as "?". */
const safe = (font: PDFFont, text: string) => {
  const known = new Set(font.getCharacterSet());
  return [...text].map((c) => (known.has(c.codePointAt(0)!) ? c : "?")).join("");
};

const twoDecimals = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rupees = (n: number) => `Rs. ${twoDecimals.format(Number(n))}`;

/** Breaks long text into lines that fit, cutting words that are longer than a line. */
function wrap(font: PDFFont, text: string, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const part of text.split(/\r?\n/)) {
    let line = "";
    for (let word of safe(font, part).split(/\s+/)) {
      if (line && font.widthOfTextAtSize(`${line} ${word}`, size) > width) { lines.push(line); line = ""; }
      while (font.widthOfTextAtSize(word, size) > width) {
        let cut = word.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > width) cut--;
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = line ? `${line} ${word}` : word;
    }
    lines.push(line);
  }
  return lines;
}

export async function invoicePdf(invoice: Invoice): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${invoice.invoice_number}`);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([595, 842]);
  let y = 790;

  /** Writes wrapped text at x and returns the y position below it. */
  const write = (text: string, x: number, top: number, { size = 10, font = regular, color = INK, width = RIGHT - x } = {}) => {
    for (const line of wrap(font, text, size, width)) {
      page.drawText(line, { x, y: top, size, font, color });
      top -= size * 1.4;
    }
    return top;
  };
  const writeRight = (text: string, top: number, font = regular, size = 10) => {
    const clean = safe(font, text);
    page.drawText(clean, { x: RIGHT - font.widthOfTextAtSize(clean, size), y: top, size, font, color: INK });
  };
  const rule = (top: number) => page.drawLine({ start: { x: LEFT, y: top }, end: { x: RIGHT, y: top }, thickness: 0.8, color: LINE });
  const party = (p: Party, x: number, top: number) => {
    top = write(p.name, x, top, { font: bold, size: 11, width: 235 });
    const lines = [p.address, p.gstin && `GSTIN: ${p.gstin}`, p.state_code && `State: ${stateName(p.state_code)}`, p.phone && `Phone: ${p.phone}`, p.email];
    for (const line of lines) if (line) top = write(line, x, top, { size: 9, color: GREY, width: 235 });
    return top;
  };

  write(invoice.seller.gstin ? "Tax Invoice" : "Invoice", LEFT, y, { size: 22, font: bold });
  writeRight(invoice.invoice_number, y + 4, bold, 13);
  y -= 34;
  rule(y + 10);

  write("From", LEFT, y - 8, { size: 8, color: GREY });
  write("Bill to", 305, y - 8, { size: 8, color: GREY });
  y = Math.min(party(invoice.seller, LEFT, y - 24), party(invoice.buyer, 305, y - 24)) - 10;

  const facts: [string, string | null][] = [
    ["Issue date", formatDate(invoice.issue_date)],
    ["Due date", formatDate(invoice.due_date)],
    ["Place of supply", stateName(invoice.buyer.state_code)],
    ["Tracking number", invoice.shipment?.tracking_number ?? null],
  ];
  for (const [name, value] of facts) {
    if (!value) continue;
    write(name, LEFT, y, { size: 9, color: GREY });
    y = write(value, 150, y, { size: 9 });
  }
  y -= 12;

  rule(y + 14);
  write("Description", LEFT, y, { size: 9, font: bold });
  write("SAC", 360, y, { size: 9, font: bold });
  writeRight("Amount", y, bold, 9);
  y -= 8;
  rule(y);
  y -= 18;
  const below = write(invoice.description, LEFT, y, { width: 290 });
  write("9965", 360, y);
  writeRight(rupees(invoice.taxable_amount), y);
  y = below - 4;
  rule(y);
  y -= 20;

  const half = formatNumber(Number(invoice.gst_rate) / 2);
  const totals: [string, number][] = [["Amount before GST", invoice.taxable_amount]];
  if (Number(invoice.cgst) > 0) totals.push([`CGST ${half}%`, invoice.cgst], [`SGST ${half}%`, invoice.sgst]);
  if (Number(invoice.igst) > 0) totals.push([`IGST ${formatNumber(invoice.gst_rate)}%`, invoice.igst]);
  for (const [name, value] of totals) {
    write(name, 340, y);
    writeRight(rupees(value), y);
    y -= 18;
  }
  write("Total", 340, y, { font: bold, size: 12 });
  writeRight(rupees(invoice.total), y, bold, 12);
  y -= 30;

  y = write(`Amount in words: ${amountInWords(Number(invoice.total))}`, LEFT, y, { size: 9 });
  if (invoice.paid_on) y = write(`Paid on ${formatDate(invoice.paid_on)}`, LEFT, y - 6, { size: 10, font: bold });
  if (invoice.notes) {
    for (const line of wrap(regular, invoice.notes, 9, RIGHT - LEFT)) {
      if (y < 90) { page = doc.addPage([595, 842]); y = 790; }
      y = write(line || " ", LEFT, y - 2, { size: 9, color: GREY });
    }
  }
  write("This invoice was made by a computer and needs no signature.", LEFT, 48, { size: 8, color: GREY });
  return doc.save();
}
