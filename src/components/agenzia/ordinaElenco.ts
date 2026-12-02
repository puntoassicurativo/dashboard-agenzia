/**
 * Sorting of the lists behind the numbers (owner 02/12/2026: "every list must be sortable"). A click on a column heading
 * sorts by that column, a second click reverses it, a third goes back to the order the list came with.
 * Amounts and dates start from the largest / most recent, text from A to Z. Empty cells always go last.
 * While a list is sorted its subtotal rows (first cell starting with "=") are hidden: sorted, they mean nothing.
 * The first `fisse` rows (e.g. "Saldo al 31/12") stay on top.
 */
import type { Cella } from "./Spiega";

export type Verso = "giu" | "su";
export interface Ordine {
  colonna: number;
  verso: Verso;
}

const MESI = [
  "gennaio",
  "febbraio",
  "marzo",
  "aprile",
  "maggio",
  "giugno",
  "luglio",
  "agosto",
  "settembre",
  "ottobre",
  "novembre",
  "dicembre",
];

/** What a cell is sorted by: amounts as numbers, dates (31/12/2026, 31/12, 2026-12-31, "dicembre 2026") as
 * numbers that grow with time, any other text as itself. */
export const chiave = (c: Cella): number | string | null => {
  if (c == null) return null;
  if (typeof c === "number") return c;
  const s = c.trim();
  if (s === "") return null;
  let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?!\d)/);
  if (m) return Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?!\d)/);
  if (m) return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})(?![\d/])/);
  if (m) return Number(m[2]) * 100 + Number(m[1]);
  const basso = s.toLowerCase();
  const i = MESI.findIndex((x) => basso.startsWith(x));
  if (i >= 0) {
    const anno = basso.match(/\b(\d{4})\b/);
    return (anno ? Number(anno[1]) : 0) * 100 + i + 1;
  }
  return s;
};

const confronta = (a: number | string, b: number | string): number => {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number") return -1;
  if (typeof b === "number") return 1;
  return a.localeCompare(b, "it", { numeric: true, sensitivity: "base" });
};

const subtotale = (r: Cella[]) =>
  typeof r[0] === "string" && r[0].startsWith("=");

/** A column of amounts or dates starts from the largest; a column of text from A to Z. */
export const primoVerso = (righe: Cella[][], colonna: number): Verso => {
  for (const r of righe) {
    const k = chiave(r[colonna] ?? null);
    if (k !== null) return typeof k === "number" ? "giu" : "su";
  }
  return "su";
};

/** Heading clicked: first click its first direction, second the other one, third back to the list's own order. */
export const prossimoOrdine = (
  attuale: Ordine | null,
  colonna: number,
  righe: Cella[][],
): Ordine | null =>
  prossimoOrdineCon(attuale, colonna, primoVerso(righe, colonna));

/** Any list of items (invoices, clients...) sorted by the value `valore` gives for the chosen column. */
export const ordinaOggetti = <T>(
  xs: T[],
  valore: (x: T, colonna: number) => Cella,
  ordine: Ordine | null,
): T[] => {
  if (!ordine) return xs;
  const conChiave = xs.map((x, i) => ({
    x,
    i,
    k: chiave(valore(x, ordine.colonna)),
  }));
  conChiave.sort((a, b) => {
    if (a.k === null || b.k === null) {
      if (a.k === b.k) return a.i - b.i;
      return a.k === null ? 1 : -1; // empty cells last, in both directions
    }
    const c = confronta(a.k, b.k);
    if (c === 0) return a.i - b.i; // same value: keep the list's own order
    return ordine.verso === "su" ? c : -c;
  });
  return conChiave.map((y) => y.x);
};

export const ordinaRighe = (
  righe: Cella[][],
  ordine: Ordine | null,
  fisse = 0,
): Cella[][] => {
  if (!ordine) return righe;
  const corpo = righe.slice(fisse).filter((r) => !subtotale(r));
  return [
    ...righe.slice(0, fisse),
    ...ordinaOggetti(corpo, (r, j) => r[j] ?? null, ordine),
  ];
};

/** Heading of a page table with its own first direction (amounts and dates "giu", text "su"). */
export const prossimoOrdineCon = (
  attuale: Ordine | null,
  colonna: number,
  primo: Verso,
): Ordine | null => {
  if (!attuale || attuale.colonna !== colonna) return { colonna, verso: primo };
  if (attuale.verso === primo)
    return { colonna, verso: primo === "giu" ? "su" : "giu" };
  return null;
};
