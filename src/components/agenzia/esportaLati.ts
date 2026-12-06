/**
 * Plan v5 block 12: lists made of cards (decades of the sub-agents, brokers' statements, deadlines) for Esporta. Built
 * from the data, one row per card, with the columns a printed list or Excel needs. The amounts of the decades only
 * when the page shows them (partners), never for the staff.
 */
import type { Cella } from "./Spiega";
import type { DatiEsporta } from "./esportaDati";
import { dataIt, nomeMese } from "./formato";

type Elenco = Omit<DatiEsporta, "titolo" | "filtri">;

interface Riga<D> {
  dati: D;
  fatto: boolean;
  nota: string | null;
}

const data = (d: string | null | undefined): string => (d ? dataIt(d) : "");
const fattoTesto = (r: Riga<unknown>): string => (r.fatto ? "sì" : "");

export interface DecadeEsporta {
  decade: string;
  subagente: string;
  stato: string;
  calcolato?: { titoli: number; incassi: number; provv_decade: number } | null;
  differenza?: { provv_decade: number } | null;
  versamento?: { importo: number | null; atteso: number | null } | null;
}

/** Decades, newest first as on the page; with `cifre` the amounts from the decade files and the transfer. */
export const elencoDecadi = (
  righe: Riga<DecadeEsporta>[],
  cifre: boolean,
): Elenco => {
  const conCifre = (d: DecadeEsporta): Cella[] =>
    cifre
      ? [
          d.calcolato?.titoli != null ? String(d.calcolato.titoli) : "",
          d.calcolato?.incassi ?? null,
          d.calcolato?.provv_decade ?? null,
          d.differenza?.provv_decade ?? null,
          d.versamento?.importo ?? null,
          d.versamento?.atteso ?? null,
        ]
      : [];
  const ordinate = [...righe].sort(
    (a, b) =>
      b.dati.decade.localeCompare(a.dati.decade) ||
      a.dati.subagente.localeCompare(b.dati.subagente),
  );
  return {
    colonne: [
      "Decade",
      "Subagente",
      "Stato",
      ...(cifre
        ? [
            "Titoli",
            "Incassi",
            "Provvigione decade",
            "Differenza con la mail",
            "Versato",
            "Atteso",
          ]
        : []),
      "Fatto",
      "Nota",
    ],
    righe: ordinate.map((r) => [
      data(r.dati.decade),
      r.dati.subagente,
      r.dati.stato,
      ...conCifre(r.dati),
      fattoTesto(r),
      r.nota ?? "",
    ]),
    unita: cifre ? "Importi in euro." : "Stato di ogni decade.",
  };
};

export interface BrokerEsporta {
  mese: string;
  broker: string;
  stato: string;
  estratto_mandato: string | null;
  fattura: string | null;
  contabile: string | null;
}

export const elencoBroker = (righe: Riga<BrokerEsporta>[]): Elenco => ({
  colonne: [
    "Mese",
    "Broker",
    "Stato",
    "Estratto mandato",
    "Fattura",
    "Contabile",
    "Fatto",
    "Nota",
  ],
  righe: [...righe]
    .sort(
      (a, b) =>
        b.dati.mese.localeCompare(a.dati.mese) ||
        a.dati.broker.localeCompare(b.dati.broker),
    )
    .map((r) => [
      nomeMese(r.dati.mese),
      r.dati.broker,
      r.dati.stato,
      data(r.dati.estratto_mandato),
      data(r.dati.fattura),
      data(r.dati.contabile),
      fattoTesto(r),
      r.nota ?? "",
    ]),
  unita: "Stato degli estratti conto dei broker, mese per mese.",
});

export interface ScadenzaEsporta {
  scadenza: string;
  cosa: string;
  stato: string;
  dettaglio: string;
  chi?: string;
}

export const elencoScadenze = (righe: Riga<ScadenzaEsporta>[]): Elenco => ({
  colonne: ["Scadenza", "Cosa", "Tocca a", "Stato", "Dettaglio", "Nota"],
  righe: [...righe]
    .sort((a, b) => a.dati.scadenza.localeCompare(b.dati.scadenza))
    .map((r) => [
      data(r.dati.scadenza),
      r.dati.cosa,
      r.dati.chi ?? "",
      r.fatto ? "fatto" : r.dati.stato,
      r.dati.dettaglio,
      r.nota ?? "",
    ]),
  unita: "Scadenze, dalla più vicina.",
});

export interface MeseRitenuteEsporta {
  decadi: { decade: string; subagente: string; ritenuta: number }[];
  fatture: {
    data: string;
    da: string;
    imponibile: number | null;
    ritenuta: number;
  }[];
  studio: { data: string; importo: number } | null;
}

/** Withholding taxes month by month: one row per decade or invoice, then the amount paid with the F24 (or debited). */
export const elencoRitenute = (
  mesi: Record<string, MeseRitenuteEsporta>,
): Elenco => {
  const righe: Cella[][] = Object.keys(mesi)
    .sort()
    .reverse()
    .flatMap((mese) => {
      const m = mesi[mese];
      return [
        ...m.decadi.map((d): Cella[] => [
          nomeMese(mese),
          `Decade del ${dataIt(d.decade)}`,
          d.subagente,
          null,
          d.ritenuta,
        ]),
        ...m.fatture.map((f): Cella[] => [
          nomeMese(mese),
          `Fattura del ${dataIt(f.data)}`,
          f.da,
          f.imponibile,
          f.ritenuta,
        ]),
        ...(m.studio
          ? [
              [
                nomeMese(mese),
                `Versato o addebitato il ${dataIt(m.studio.data)}`,
                "",
                null,
                m.studio.importo,
              ] as Cella[],
            ]
          : []),
      ];
    });
  return {
    colonne: ["Mese", "Cosa", "Da", "Imponibile", "Ritenuta"],
    righe,
  };
};

export interface SchedaEsporta {
  dati: Record<string, unknown>;
  gruppo: string | null;
  fatto: boolean;
  nota: string | null;
  attiva: boolean;
}

/**
 * The cards of a Da fare list (sections A-L): the title field, the group, every field in the agent's order (_campi),
 * the phone, done and note. Money fields stay numbers (Excel sums them), the others text. The ready-made message
 * and the WhatsApp link stay out: they are for the phone, not for a printed list.
 */
export const elencoSchede = (
  righe: SchedaEsporta[],
  campoTitolo: string,
  soldi: (campo: string) => boolean,
): Elenco => {
  const fuori = new Set([
    "telefono",
    "whatsapp",
    "testo",
    "_campi",
    campoTitolo,
  ]);
  const campi: string[] = [];
  for (const r of righe) {
    const ordine = Array.isArray(r.dati._campi)
      ? (r.dati._campi as string[])
      : Object.keys(r.dati);
    for (const k of ordine)
      if (!fuori.has(k) && k in r.dati && !campi.includes(k)) campi.push(k);
  }
  const cella = (k: string, v: unknown): Cella =>
    v == null || v === ""
      ? ""
      : typeof v === "number"
        ? soldi(k)
          ? v
          : String(v)
        : String(v);
  return {
    colonne: [campoTitolo, "Gruppo", ...campi, "Telefono", "Fatto", "Nota"],
    righe: righe.map((r) => [
      String(r.dati[campoTitolo] ?? ""),
      `${r.gruppo ?? ""}${r.attiva ? "" : " (non più in BO)"}`,
      ...campi.map((k) => cella(k, r.dati[k])),
      r.dati.telefono ? `+${String(r.dati.telefono)}` : "",
      r.fatto ? "sì" : "",
      r.nota ?? "",
    ]),
    unita: "Importi in euro dove ci sono.",
  };
};
