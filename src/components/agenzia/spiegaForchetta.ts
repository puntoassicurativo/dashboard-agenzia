/**
 * Explanations of the band of the forecast (improvement plan v5, block 8): how wide it is, how it was measured on the
 * year before, and the amount to put aside computed on its high side.
 */
import type { Ricalcolo } from "./calcoloCostiPrevisti";
import type { Forchetta, LatoAlto } from "./forchetta";
import { euro } from "./formato";
import type { Spiegazione } from "./Spiega";

const pct = (v: number, cifre = 2): string =>
  `${(v * 100).toLocaleString("it-IT", { maximumFractionDigits: cifre })}%`;

const mesiNoti = (n: number): string => (n === 1 ? "1 mese" : `${n} mesi`);

/** The band: projected income x the largest share the projection missed on the year before, from these months on. */
export const spiegaForchetta = (
  f: Forchetta,
  alto: LatoAlto,
  utile: number,
): Spiegazione => ({
  titolo: "Quanto può muoversi l'utile previsto",
  cosa: `Il giro ha rifatto la stessa previsione sul ${f.anno_misura}, come se si sapessero solo i primi mesi, e l'ha confrontata con com'è andato davvero l'anno. Con ${mesiNoti(f.mesi)} noti l'errore più grande da lì a novembre è stato il ${pct(f.quota)} delle entrate: applicato alle entrate previste di quest'anno dà quanto l'utile può ancora salire o scendere. Utile previsto ${euro(utile, 0)}: fra ${euro(alto.utileBasso, 0)} e ${euro(alto.utileAlto, 0)}. Misurata solo sulle entrate: gli estratti conto del ${f.anno_misura} iniziano a novembre e i costi non si possono rifare. A dicembre, coi 12 mesi chiusi, la forchetta sparisce.`,
  calcolo: [
    { voce: "Entrate previste a dicembre", valore: f.ricavi_previsti },
    {
      voce: `errore più grande sul ${f.anno_misura} da ${mesiNoti(f.mesi)} in poi`,
      valore: pct(f.quota),
      segno: "x",
    },
    { voce: "Può muoversi di", valore: f.banda, segno: "=" },
  ],
  fonte: f.fonte,
  elenco: {
    titolo: `La previsione rifatta sul ${f.anno_misura}`,
    colonne: ["Mesi noti", "Previsione", "Com'è andata", "Errore", "In %"],
    righe: f.errori.map((e) => [
      mesiNoti(e.mesi),
      e.previsione,
      e.vero,
      e.errore,
      pct(e.quota),
    ]),
  },
});

/** The amount to put aside on the high side of the band, with the central figure said beside it. */
export const spiegaDaParteAlto = (
  r: Ricalcolo,
  alto: LatoAlto,
): Spiegazione => {
  const c = alto.cascataAlta;
  return {
    titolo: "Da mettere da parte ogni mese (lato alto)",
    cosa: `Calcolato come se l'utile arrivasse in cima alla forchetta (${euro(alto.utileAlto, 0)}), per stare tranquilli: tasse ${euro(alto.tasseAlte.total, 0)} invece di ${euro(r.tasse.total, 0)}. Al centro sarebbero ${euro(alto.daParteCentro, 0)} al mese. Non scende mai sotto zero.`,
    calcolo: c
      ? [
          {
            voce: "Esce entro novembre, lato alto",
            valore: Math.max(c.esce_entro_novembre, 0),
          },
          { voce: "mesi", valore: String(c.mesi), segno: ":" },
          { voce: "Al mese", valore: alto.daParteAlMese, segno: "=" },
        ]
      : [
          {
            voce: "Resta da pagare, lato alto",
            valore: Math.max(alto.restaAlto, 0),
          },
          { voce: "mesi", valore: String(r.mesiAlSaldo), segno: ":" },
          { voce: "Al mese", valore: alto.daParteAlMese, segno: "=" },
        ],
    fonte:
      "riga tasse del giro del mattino; forchetta misurata dal giro sull'anno prima",
  };
};
