/**
 * Plan v5 block 12: the Fatture list for Esporta, from the data (not from the screen: on the phone some columns are
 * hidden and the date sits under the supplier). Same rows as the filters show, month after month in the order chosen.
 */
import type { DatiEsporta } from "./esportaDati";
import { type Fattura, TIPI, type Tipo } from "./fattureUnite";
import { dataIt, nomeMese } from "./formato";

const notaDiCredito = (r: Fattura): boolean =>
  r.dettaglio.startsWith("nota di credito");

/** Credit notes are listed but not added, as on the page (FattureSoci). */
const somma = (righe: Fattura[], campo: "importo" | "ritenuta"): number =>
  Math.round(
    righe.reduce((s, r) => s + (notaDiCredito(r) ? 0 : (r[campo] ?? 0)), 0) *
      100,
  ) / 100;

export const elencoFatture = (
  righe: Fattura[],
): Omit<DatiEsporta, "titolo" | "filtri"> => ({
  colonne: [
    "Data",
    "Fornitore",
    "Dettaglio",
    "Tipo",
    "Importo",
    "Ritenuta",
    "Stato",
    "Pagata il",
  ],
  righe: righe.map((r) => [
    dataIt(r.data),
    r.fornitore,
    r.dettaglio,
    TIPI[r.tipo],
    r.importo,
    r.ritenuta,
    r.stato,
    r.pagata,
  ]),
  totale: [
    `Totale (${righe.length})`,
    "",
    "",
    "",
    somma(righe, "importo"),
    somma(righe, "ritenuta"),
    "",
    "",
  ],
  nota: righe.some(notaDiCredito)
    ? "Le note di credito sono nell'elenco ma non nel totale, come nella pagina."
    : undefined,
});

/** The filters in words, for the printed page: "tipo Subagenti, stato da pagare, novembre 2026, fornitore "rossi"". */
export const filtriFatture = (f: {
  tipo: Tipo | "tutte";
  stato: string;
  mese: string;
  cerca: string;
}): string => {
  const parti = [
    f.tipo !== "tutte" ? `tipo ${TIPI[f.tipo]}` : "",
    f.stato !== "tutti" ? `stato ${f.stato}` : "",
    f.mese ? nomeMese(f.mese) : "",
    f.cerca.trim() ? `fornitore "${f.cerca.trim()}"` : "",
  ].filter(Boolean);
  return parti.length > 0 ? `filtri: ${parti.join(", ")}` : "tutte le fatture";
};
