/**
 * Plan v5 of 05/12/2026, block 15, "Cosa manca": when a figure waits for a file (bank statement, decade, invoices of the
 * tax drawer, payslips, the studio's mails for the F24), one line under it says WHICH file and WHO sends it. Nothing new
 * in the backend: the deadline rows (section SCA) already carry the file ("cosa"), the due date and the person ("chi",
 * from chi_fa_cosa.json). A row counts only when it is open and its due date has come: before that the file is not
 * missing yet, it is simply not due.
 */
import type { RigaLato } from "./datiLati";
import type { DatiCosa } from "./TueCose";

/** What a file feeds. A page asks for the themes its figures depend on. */
export type TemaFile =
  | "banca"
  | "decade"
  | "cassetto"
  | "cedolini"
  | "studio_f24";

/** Pure: the theme of a deadline row from its text (the texts are written by scadenze.py), null = not a file. */
export const temaDi = (cosa: string): TemaFile | null => {
  if (/^Estratti conto broker/i.test(cosa)) return null; // sent by us, not a file we wait for
  if (/^Estratt[oi] /i.test(cosa)) return "banca"; // no bank names in the public code
  if (/^File della decade/i.test(cosa)) return "decade";
  if (/^(Fatture di .*cassetto|Zip delle fatture del cassetto)/i.test(cosa))
    return "cassetto";
  if (/^Cedolini/i.test(cosa)) return "cedolini";
  if (/^Mail dello studio per l'F24/i.test(cosa)) return "studio_f24";
  return null;
};

/** What waits for the file, said in the line (one per theme). */
export const COSA_ASPETTA: Record<TemaFile, string> = {
  banca: "i movimenti dei conti (costi, utile, fatture pagate)",
  decade: "incassi e controllo della decade dei subagenti",
  cassetto: "le fatture del mese e i costi per competenza",
  cedolini: "il costo del personale del mese",
  studio_f24: "la divisione dell'F24 fra ritenute e contributi",
};

export interface FileManca {
  chiave: string;
  cosa: string;
  tema: TemaFile;
  /** who sends or uploads it ("" when the run did not write it) */
  chi: string;
  entro: string;
  ritardo: boolean;
  dettaglio: string;
}

const chiusa = (r: RigaLato<DatiCosa>) => r.fatto || /fatto/.test(r.dati.stato);

/** Pure: the files that are due and not arrived, for the given themes, oldest first. `oggi` = local date YYYY-MM-DD. */
export const cosaManca = (
  righe: RigaLato<DatiCosa>[],
  temi: TemaFile[],
  oggi: string,
): FileManca[] =>
  righe
    .flatMap((r) => {
      const tema = temaDi(r.dati.cosa);
      if (!tema || !temi.includes(tema) || chiusa(r)) return [];
      if (!r.dati.scadenza || r.dati.scadenza > oggi) return [];
      return [
        {
          chiave: r.chiave,
          cosa: r.dati.cosa,
          tema,
          chi: (r.dati.chi ?? "").trim(),
          entro: r.dati.scadenza,
          ritardo: r.dati.scadenza < oggi,
          dettaglio: r.dati.dettaglio ?? "",
        },
      ];
    })
    .sort((a, b) => a.entro.localeCompare(b.entro));

/** Pure: today as the local date (not UTC: between midnight and 2 a.m. the UTC date is yesterday). */
export const oggiLocale = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
