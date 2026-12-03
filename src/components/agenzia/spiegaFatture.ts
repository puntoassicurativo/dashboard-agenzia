/** Explanation of a group of invoices (to pay, or filtered): the total with its list (check of 03/12/2026). */
import type { Fattura } from "./fattureUnite";
import { dataIt } from "./formato";
import type { Spiegazione } from "./Spiega";

const somma = (r: Fattura[]): number =>
  Math.round(
    r.reduce(
      (s, x) =>
        s +
        ((x.dettaglio ?? "").startsWith("nota di credito")
          ? 0
          : (x.importo ?? 0)),
      0,
    ) * 100,
  ) / 100;

export const spiegaGruppo = (
  titolo: string,
  righe: Fattura[],
): Spiegazione => ({
  titolo,
  cosa: "Somma delle fatture dell'elenco (note di credito escluse), dal cassetto fiscale.",
  calcolo: [
    ...righe
      .slice(0, 8)
      .map((r) => ({
        voce: `${r.fornitore}, ${dataIt(r.data)}`,
        valore: r.importo ?? 0,
        segno: "+" as const,
      })),
    ...(righe.length > 8
      ? [
          {
            voce: `altre ${righe.length - 8} fatture`,
            valore: somma(righe.slice(8)),
            segno: "+" as const,
          },
        ]
      : []),
    { voce: "Totale", valore: somma(righe), segno: "=" },
  ],
  fonte:
    "cassetto fiscale (Fatture e Corrispettivi) e pagamenti trovati negli estratti conto",
  elenco: {
    titolo,
    colonne: ["Data", "Fornitore", "Importo", "Stato"],
    righe: righe.map((r) => [dataIt(r.data), r.fornitore, r.importo, r.stato]),
    totale: ["Totale", "", somma(righe), ""],
  },
});
