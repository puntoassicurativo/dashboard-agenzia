/**
 * Plan v5 block 12 (05/12/2026): one export piece for every list. Pure helpers: the rows to export (from the data of a
 * list or read from a table on the page, in the order and with the filters the user sees), the CSV that Excel opens
 * (Italian Excel: ";" between cells, comma for decimals, BOM so the accents survive), the plain text for "Condividi"
 * and the file name. A real .xlsx needs a new npm package: question for the owner, the CSV meanwhile.
 */
import type { Cella } from "./Spiega";

/** What gets exported: the list as the user sees it, plus what is needed on the printed page. */
export interface DatiEsporta {
  titolo: string;
  colonne: string[];
  righe: Cella[][];
  totale?: Cella[];
  /** filters in use, said in words ("novembre 2026, solo un subagente"); on the printed page under the title */
  filtri?: string;
  /** line above the table ("Importi in euro.") */
  unita?: string;
  nota?: string;
}

const SEP = ";";
const BOM = "﻿";

/** Sort arrows of TitoloOrdina and the U+FE0E that keeps them as text: not part of the heading. */
const FRECCE = /↕|↑|↓|︎/g;

/**
 * "1.234,56 €", "-12,30", "1.234" (an Italian number as the page shows it), with or without the euro sign. Never a
 * code with leading zeros ("0000136688", a policy number) or a long one: Excel would drop the zeros or round it.
 */
const NUMERO_IT =
  /^[-+−]?[1-9]\d{0,2}(\.\d{3})+(,\d+)?(\s?€)?$|^[-+−]?(0|[1-9]\d{0,11})(,\d+)?(\s?€)?$/;

/** Text of a cell as the page shows it, without the euro sign (said once above the table). */
export const testoCella = (c: Cella): string => {
  if (c == null) return "";
  if (typeof c === "number")
    // "always": Italian otherwise writes 5237,91 but 28.627,75 (no dot under 10.000)
    return c.toLocaleString("it-IT", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: "always",
    } as unknown as Intl.NumberFormatOptions);
  return c;
};

/** A column of figures (every filled cell a number, or a number written by the page): right aligned on paper. */
export const colonneNumeriche = (d: DatiEsporta): boolean[] =>
  d.colonne.map((_, j) => {
    const piene = [...d.righe, ...(d.totale ? [d.totale] : [])]
      .map((r) => r[j])
      .filter((c): c is string | number => c != null && c !== "" && j > 0);
    return (
      piene.length > 0 &&
      piene.every(
        (c) =>
          typeof c === "number" ||
          NUMERO_IT.test(c.trim()) ||
          /^[-+−]?\d+(,\d+)?\s?%$/.test(c.trim()),
      )
    );
  });

/**
 * A cell for Excel: numbers with the comma and without the thousands dot, so Italian Excel reads them as numbers and
 * the sums work; text as it is. Numbers already written as text by the page ("1.234,56 €") are turned back too.
 */
export const cellaCsv = (c: Cella): string => {
  if (c == null) return "";
  if (typeof c === "number")
    return Number.isFinite(c) ? c.toFixed(2).replace(".", ",") : "";
  const t = c.trim();
  if (NUMERO_IT.test(t))
    return t.replace(/\s?€$/, "").replace(/\./g, "").replace("−", "-");
  return t;
};

const virgolette = (s: string): string =>
  /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;

/** The CSV: heading, rows, total. Starts with the BOM (Excel otherwise reads the accents wrong). */
export const csvDa = (d: DatiEsporta): string => {
  const riga = (celle: Cella[]): string =>
    celle.map((c) => virgolette(cellaCsv(c))).join(SEP);
  const righe = [
    d.colonne.map((c) => virgolette(c)).join(SEP),
    ...d.righe.map(riga),
    ...(d.totale ? [riga(d.totale)] : []),
  ];
  return BOM + righe.join("\r\n") + "\r\n";
};

/** Plain text for WhatsApp or a mail, when the phone cannot share a file: one line per row. */
export const testoDa = (d: DatiEsporta): string => {
  const riga = (celle: Cella[]): string =>
    celle
      .map(testoCella)
      .filter((t) => t !== "")
      .join(" · ");
  return [
    d.titolo,
    ...(d.filtri ? [d.filtri] : []),
    "",
    d.colonne.join(" · "),
    ...d.righe.map(riga),
    ...(d.totale ? [`${riga(d.totale)}`] : []),
  ].join("\n");
};

/** "Fatture da pagare" + 05/12/2026 -> "fatture-da-pagare_2026-12-05.csv" (no accents, no spaces). */
export const nomeFile = (titolo: string, est: string, oggi: Date): string => {
  const base =
    titolo
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "elenco";
  const g = (n: number) => String(n).padStart(2, "0");
  return `${base}_${oggi.getFullYear()}-${g(oggi.getMonth() + 1)}-${g(oggi.getDate())}.${est}`;
};

/** "05/12/2026" */
export const dataIt = (d: Date): string =>
  d.toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

const testoDi = (el: Element): string =>
  (el.textContent ?? "").replace(FRECCE, "").replace(/\s+/g, " ").trim();

/**
 * Reads a table on the page: the heading from the last row of thead (or the first row when there is no thead), the
 * rows of tbody in the order shown (so the sort chosen by the user is kept), the total from tfoot. A cell spanning
 * several columns is repeated empty after it, so the columns stay aligned.
 */
export const datiDaTabella = (
  tabella: HTMLTableElement,
): Pick<DatiEsporta, "colonne" | "righe" | "totale"> => {
  const celle = (tr: HTMLTableRowElement): string[] =>
    Array.from(tr.cells).flatMap((c) => [
      testoDi(c),
      ...Array<string>(Math.max(0, c.colSpan - 1)).fill(""),
    ]);
  const testa = tabella.tHead?.rows;
  const corpo = Array.from(tabella.tBodies).flatMap((b) => Array.from(b.rows));
  let colonne: string[];
  let righe: HTMLTableRowElement[];
  if (testa && testa.length > 0) {
    colonne = celle(testa[testa.length - 1]);
    righe = corpo;
  } else {
    colonne = corpo.length > 0 ? celle(corpo[0]) : [];
    righe = corpo.slice(1);
  }
  const piede = tabella.tFoot?.rows;
  const totale =
    piede && piede.length > 0 ? celle(piede[piede.length - 1]) : undefined;
  return {
    colonne,
    righe: righe.map(celle).filter((r) => r.some((t) => t !== "")),
    totale,
  };
};
