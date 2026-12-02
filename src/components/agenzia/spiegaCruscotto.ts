/**
 * Explanations of the main page numbers (owner 22/11/2026: every number says what it is, how it is calculated and
 * where it comes from, and opens the list of the rows behind it). Pure functions: the tests check that every list adds
 * up to the number on the page. Since 30/11/2026 (plan step 9, review R060) this file holds the commissions and
 * re-exports the other parts, so the pages keep importing from here.
 */
import type { LineaProvv, MeseRiepilogo } from "./MeseCruscotto";
import { meseSolo, tondo } from "./formato";
import type { Cella, RigaCalcolo, Spiegazione } from "./Spiega";
import {
  periodoAnnoPrima,
  BO,
  NOMI_LINEE,
  ORDINE_LINEE,
  somma,
  dataBreve,
  pct,
  pezzi,
  giorno,
  anno,
  periodoMese,
  linee,
} from "./spiegaBase";

export { meseSolo, tondo } from "./formato";
export { dataBreve, pct, periodoAnnoPrima, periodoMese } from "./spiegaBase";
export * from "./spiegaIncassi";
export * from "./spiegaDelta";
export * from "./spiegaAvanzo";
export * from "./spiegaFiscale";

const calcoloLinee = (
  l: Record<string, LineaProvv> | undefined,
  totale: number,
): RigaCalcolo[] => {
  if (!l || Object.keys(l).length === 0)
    return [{ voce: "Totale", valore: totale, segno: "=" }];
  return [
    ...linee(l).map(
      (k): RigaCalcolo => ({
        voce: `${NOMI_LINEE[k] ?? k} (${pezzi(l[k].titoli)} titoli)`,
        valore: l[k].provv,
        segno: "+",
      }),
    ),
    { voce: "Provvigioni", valore: totale, segno: "=" },
  ];
};

const elencoLinee = (m: MeseRiepilogo) => {
  const a = m.provv_linee ?? {};
  const b = m.provv_linee_ap ?? {};
  const chiavi = [...new Set([...linee(a), ...linee(b)])].sort(
    (x, y) => ORDINE_LINEE.indexOf(x) - ORDINE_LINEE.indexOf(y),
  );
  const righe: Cella[][] = chiavi.map((k) => [
    NOMI_LINEE[k] ?? k,
    pezzi(a[k]?.titoli ?? 0),
    a[k]?.provv ?? 0,
    b[k]?.provv ?? 0,
    tondo((a[k]?.provv ?? 0) - (b[k]?.provv ?? 0)),
  ]);
  return {
    titolo: `Provvigioni ${periodoMese(m)}, ramo per ramo, contro ${periodoAnnoPrima(m)}`,
    colonne: [
      "Ramo",
      "Titoli",
      String(anno(m)),
      String(anno(m) - 1),
      "Differenza",
    ],
    righe,
    totale: [
      "Totale",
      pezzi(chiavi.reduce((s, k) => s + (a[k]?.titoli ?? 0), 0)),
      m.provv,
      m.provv_ap,
      m.differenza,
    ],
    nota: "Il ramo è quello del titolo: le provvigioni degli infortuni del conducente restano nell'auto.",
  };
};

const FONTE_PROVV = `${BO}, titoli incassati: report NA013 (danni) e NA016 (vita), per data del giornale di cassa`;
const COSA_PROVV =
  "Provvigioni di acquisto più provvigioni di incasso sui titoli incassati da tutta l'agenzia 346.";

export const spiegaProvv = (m: MeseRiepilogo): Spiegazione => ({
  titolo: `Provvigioni ${periodoMese(m)}`,
  cosa: COSA_PROVV,
  calcolo: calcoloLinee(m.provv_linee, m.provv),
  fonte: FONTE_PROVV,
  elenco: m.provv_linee ? elencoLinee(m) : undefined,
});

export const spiegaProvvAp = (m: MeseRiepilogo): Spiegazione => ({
  titolo: `Provvigioni ${periodoAnnoPrima(m)}`,
  cosa: `${COSA_PROVV} Stessi giorni dell'anno prima, per confrontare alla pari.`,
  calcolo: calcoloLinee(m.provv_linee_ap, m.provv_ap),
  fonte: FONTE_PROVV,
  elenco: m.provv_linee_ap ? elencoLinee(m) : undefined,
});

export const spiegaDifferenzaProvv = (m: MeseRiepilogo): Spiegazione => ({
  titolo: `Differenza sul ${anno(m) - 1}`,
  cosa: `Provvigioni ${periodoMese(m)} meno quelle ${periodoAnnoPrima(m)}.`,
  calcolo: [
    { voce: periodoMese(m), valore: m.provv },
    { voce: periodoAnnoPrima(m), valore: m.provv_ap, segno: "-" },
    { voce: "Differenza", valore: m.differenza, segno: "=" },
    {
      voce: "In percentuale (differenza diviso anno prima)",
      valore: pct(m.cresc),
    },
  ],
  fonte: FONTE_PROVV,
  elenco: m.provv_linee ? elencoLinee(m) : undefined,
});

export const spiegaMancano = (m: MeseRiepilogo): Spiegazione | undefined =>
  m.provv_ap_mese == null || m.mancano == null
    ? undefined
    : {
        titolo: `Quanto manca per fare come ${meseSolo(m.mese)} ${anno(m) - 1}`,
        cosa: `Provvigioni di tutto ${meseSolo(m.mese)} ${anno(m) - 1} meno quelle fatte finora: su quanto si può ancora contare se il mese finisce come l'anno scorso.`,
        calcolo: [
          {
            voce: `${meseSolo(m.mese)} ${anno(m) - 1} intero`,
            valore: m.provv_ap_mese,
          },
          { voce: periodoMese(m), valore: m.provv, segno: "-" },
          {
            voce: m.mancano >= 0 ? "Mancano" : "Superato di",
            valore: Math.abs(m.mancano),
            segno: "=",
          },
        ],
        fonte: FONTE_PROVV,
      };

export const spiegaQuota = (m: MeseRiepilogo): Spiegazione | undefined =>
  m.provv_ap_mese == null || m.provv_ap_mese <= 0
    ? undefined
    : {
        titolo: `Quanto è fatto di ${meseSolo(m.mese)} ${anno(m) - 1}`,
        cosa: `Provvigioni fatte finora diviso le provvigioni di tutto ${meseSolo(m.mese)} ${anno(m) - 1}. Accanto, il giorno del mese a cui arrivano i dati.`,
        calcolo: [
          { voce: periodoMese(m), valore: m.provv },
          {
            voce: `${meseSolo(m.mese)} ${anno(m) - 1} intero`,
            valore: m.provv_ap_mese,
            segno: ":",
          },
          {
            voce: "Fatto",
            valore: `${((m.provv / m.provv_ap_mese) * 100).toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`,
            segno: "=",
          },
        ],
        fonte: FONTE_PROVV,
      };

/**
 * Cruscotto in "Da gennaio" (proposal of 25/11/2026): the months of the year added up, each against the same period of
 * the year before (the running month up to yesterday in both years).
 */
export const spiegaProvvYtd = (mesi: MeseRiepilogo[]): Spiegazione => {
  const ultimo = mesi[mesi.length - 1];
  const a = anno(ultimo);
  const ac = somma(mesi.map((m) => m.provv));
  const ap = somma(mesi.map((m) => m.provv_ap));
  const diff = tondo(ac - ap);
  const fino = ultimo.parziale
    ? `al ${dataBreve(ultimo.fino_al)}`
    : `a fine ${meseSolo(ultimo.mese)}`;
  return {
    titolo: `Provvigioni da gennaio ${fino}`,
    cosa: `${COSA_PROVV} Somma dei mesi, ognuno contro lo stesso periodo del ${a - 1}: il mese in corso arriva a ieri anche nel ${a - 1}.`,
    calcolo: [
      { voce: `Da gennaio ${a}`, valore: ac },
      { voce: `Stesso periodo ${a - 1}`, valore: ap, segno: "-" },
      { voce: "Differenza", valore: diff, segno: "=" },
      {
        voce: "In percentuale (differenza diviso anno prima)",
        valore: pct(ap ? tondo((diff / ap) * 100) : null),
      },
    ],
    fonte: FONTE_PROVV,
    elenco: {
      titolo: `Provvigioni da gennaio, mese per mese, contro il ${a - 1}`,
      colonne: ["Mese", String(a), String(a - 1), "Differenza"],
      righe: mesi.map((m) => [
        `${meseSolo(m.mese)}${m.parziale ? ` (fino al ${giorno(m.fino_al)})` : ""}`,
        m.provv,
        m.provv_ap,
        tondo(m.provv - m.provv_ap),
      ]),
      totale: ["Da gennaio", ac, ap, diff],
    },
  };
};
