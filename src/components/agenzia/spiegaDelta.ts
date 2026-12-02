/**
 * Cruscotto explanations: delta of the auto and RE portfolio (report NA108) (split out of spiegaCruscotto.ts on 30/11/2026, plan step 9, review R060).
 * Pure functions: the tests check that every list adds up to the number on the page.
 */
import type { DeltaMese, MeseRiepilogo } from "./MeseCruscotto";
import { meseSolo, numero, tondo } from "./formato";
import type { Cella, RigaCalcolo, Spiegazione } from "./Spiega";
import {
  periodoAnnoPrima,
  BO,
  CENTESIMO,
  somma,
  dataBreve,
  pezzi,
  giorno,
  periodoMese,
} from "./spiegaBase";

export interface DeltaLinea {
  mese: DeltaMese;
  mese_ap: DeltaMese;
  ytd: DeltaMese;
  ytd_ap: DeltaMese;
}
type ChiaveDelta = "delta_auto" | "delta_re";

const FONTE_DELTA = `${BO}, report NA108 (movimentazione del portafoglio), premio imponibile`;
const cosaDelta = (auto: boolean): string =>
  `Nuova produzione (polizze nuove, sostituzioni, appendici tecniche) meno annullamenti, in premio imponibile.${
    auto
      ? " Senza gli infortuni del conducente, che Vittoria conta nel RE."
      : " Con gli infortuni del conducente delle polizze auto."
  } Gli annullamenti sono sempre quelli di NA108: la mail mensile della compagnia a volte dà una cifra diversa, ma si usa BO, che è anche il dato più prudente (deciso il 27/11/2026).`;

const calcoloDelta = (d: DeltaMese): RigaCalcolo[] => [
  {
    voce: `Nuova produzione (${pezzi(d.np_pezzi)} polizze nuove)`,
    valore: d.np,
  },
  {
    voce: `Annullamenti (${pezzi(d.ann_pezzi)} polizze perse)`,
    valore: d.ann,
    segno: "+",
  },
  { voce: "Delta", valore: d.delta, segno: "=" },
];

const elencoDelta = (
  mesi: MeseRiepilogo[],
  chiave: ChiaveDelta,
  ytd: DeltaMese,
  nome: string,
) => {
  const righe: Cella[][] = mesi.map((m) => [
    `${meseSolo(m.mese)}${m.parziale ? ` (fino al ${giorno(m.fino_al)})` : ""}`,
    m[chiave].np,
    m[chiave].ann,
    m[chiave].delta,
    `${m[chiave].delta_pezzi >= 0 ? "+" : ""}${m[chiave].delta_pezzi}`,
  ]);
  const tot = somma(mesi.map((m) => m[chiave].delta));
  const scarto = tondo(tot - ytd.delta);
  return {
    titolo: `${nome} mese per mese`,
    colonne: ["Mese", "Nuova produzione", "Annullamenti", "Delta", "Polizze"],
    righe,
    totale: [
      "Da gennaio",
      somma(mesi.map((m) => m[chiave].np)),
      somma(mesi.map((m) => m[chiave].ann)),
      tot,
      `${ytd.delta_pezzi >= 0 ? "+" : ""}${ytd.delta_pezzi}`,
    ],
    nota:
      scarto !== 0 && Math.abs(scarto) <= CENTESIMO
        ? `La somma dei mesi differisce di ${numero(Math.abs(scarto), 2)} euro dal riquadro (${numero(ytd.delta, 2)}): arrotondamenti dei centesimi mese per mese.`
        : undefined,
  };
};

export const spiegaDeltaYtd = (
  nome: string,
  d: DeltaLinea,
  mesi: MeseRiepilogo[],
  chiave: ChiaveDelta,
  datiAl: string,
  letto: string | null = null,
): Spiegazione => ({
  titolo: `${nome} da gennaio al ${dataBreve(datiAl)}`,
  cosa: `${cosaDelta(chiave === "delta_auto")} La compagnia aggiunge movimenti durante il giorno: il report si rilegge alle 12.`,
  calcolo: calcoloDelta(d.ytd),
  fonte: `${FONTE_DELTA}${letto ? `, letto il ${letto}` : ""}`,
  elenco: elencoDelta(mesi, chiave, d.ytd, nome),
});

export const spiegaNuovePerse = (
  nome: string,
  d: DeltaMese,
  quali: "nuove" | "perse",
): Spiegazione => ({
  titolo: `${nome}: polizze ${quali} da gennaio`,
  cosa:
    quali === "nuove"
      ? "Polizze nuove entrate in portafoglio (le sostituzioni e le appendici non contano come polizze nuove)."
      : "Polizze annullate: disdette, vendite del veicolo, sostituzioni a un'altra compagnia e simili.",
  calcolo: [
    {
      voce: quali === "nuove" ? "Polizze nuove" : "Polizze perse",
      valore: pezzi(quali === "nuove" ? d.np_pezzi : d.ann_pezzi),
    },
    {
      voce:
        quali === "nuove"
          ? "Premio della nuova produzione"
          : "Premio degli annullamenti",
      valore: quali === "nuove" ? d.np : d.ann,
    },
  ],
  fonte: FONTE_DELTA,
});

export const spiegaPolizze = (nome: string, d: DeltaMese): Spiegazione => ({
  titolo: `${nome}: polizze in più o in meno`,
  cosa: "Polizze nuove meno polizze annullate (le sostituzioni non cambiano il numero).",
  calcolo: [
    { voce: "Polizze nuove", valore: pezzi(d.np_pezzi) },
    { voce: "Polizze perse", valore: pezzi(d.ann_pezzi), segno: "-" },
    {
      voce: "Saldo",
      valore: `${d.delta_pezzi >= 0 ? "+" : ""}${pezzi(d.delta_pezzi)}`,
      segno: "=",
    },
  ],
  fonte: FONTE_DELTA,
});

export const spiegaDeltaAnnoPrima = (
  nome: string,
  d: DeltaLinea,
  annoDati: number,
): Spiegazione => ({
  titolo: `${nome} ${annoDati - 1}, stesso periodo`,
  cosa: cosaDelta(nome.toLowerCase().includes("auto")),
  calcolo: calcoloDelta(d.ytd_ap),
  fonte: FONTE_DELTA,
});

export const spiegaDeltaMese = (
  nome: string,
  m: MeseRiepilogo,
  chiave: ChiaveDelta,
): Spiegazione => ({
  titolo: `${nome} ${periodoMese(m)}`,
  cosa: cosaDelta(chiave === "delta_auto"),
  calcolo: calcoloDelta(m[chiave]),
  fonte: FONTE_DELTA,
});

/** The same month of the year before, with the difference (Cruscotto in "Mese", 25/11/2026). */
export const spiegaDeltaMeseAnnoPrima = (
  nome: string,
  m: MeseRiepilogo,
  chiave: ChiaveDelta,
): Spiegazione => {
  const ap = chiave === "delta_auto" ? m.delta_auto_ap : m.delta_re_ap;
  return {
    titolo: `${nome} ${periodoAnnoPrima(m)}`,
    cosa: cosaDelta(chiave === "delta_auto"),
    calcolo: [
      ...calcoloDelta(ap),
      {
        voce: `Differenza: ${periodoMese(m)} (${numero(m[chiave].delta, 2)}) meno questo`,
        valore: tondo(m[chiave].delta - ap.delta),
      },
    ],
    fonte: FONTE_DELTA,
  };
};
