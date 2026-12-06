/**
 * Plan v5 block 10: renewals by point of sale and by producer (rinnovi.PER_PUNTO in the run, off until the owner's ok).
 * The run writes, in every month row, [due, renewed, removed] for each point of sale (sub-agents and brokers too) and
 * for each producer, and the lost policies in rows of type "rinnovi_perse". Names arrive with the data (partners only),
 * never in this code. Same rate as the tile: renewed / (due - removed).
 */
import type { RigaCalcolo, Spiegazione } from "./Spiega";
import { nomeMese, numero } from "./formato";
import {
  type ContoRinnovi,
  type LineaRinnovi,
  NOMI_RINNOVI,
  percento,
  type RinnoviMese,
  tasso,
} from "./rinnovi";

export type Conteggio = [number, number, number];
export type GruppoRinnovi = "punto" | "produttore";
export type TipoPunto = "nostro" | "subagente" | "broker";

export interface PerLinea {
  auto: Record<string, Conteggio>;
  re: Record<string, Conteggio>;
}

export interface PersaPolizza {
  linea: "auto" | "re";
  punto: string;
  produttore: string;
  polizza: string;
  scadenza: string;
  nome: string | null;
  compagnia: string | null;
  stato: string;
}

export interface PerseMese {
  perse: PersaPolizza[];
}

export interface PerseInfo {
  dal: string;
  fino_a: string;
  dati_al: string;
  con_compagnia: boolean;
  fonte: string;
}

export interface BarraRinnovi {
  nome: string;
  tipo: TipoPunto | null;
  conto: ContoRinnovi;
  tasso: number | null;
  /** policies not renewed and not removed: the ones in the list */
  perse: number;
  ap: number | null;
}

const conto = (c: Conteggio | undefined): ContoRinnovi => ({
  scadenza: c?.[0] ?? 0,
  rinnovate: c?.[1] ?? 0,
  tolte: c?.[2] ?? 0,
  motivi: {},
});

const somma = (a: ContoRinnovi, b: ContoRinnovi): ContoRinnovi => ({
  scadenza: a.scadenza + b.scadenza,
  rinnovate: a.rinnovate + b.rinnovate,
  tolte: a.tolte + b.tolte,
  motivi: {},
});

const VUOTO = (): ContoRinnovi => ({
  scadenza: 0,
  rinnovate: 0,
  tolte: 0,
  motivi: {},
});

const linee = (l: LineaRinnovi): ("auto" | "re")[] =>
  l === "insieme" ? ["auto", "re"] : [l];

/** {name: count} of a group over the months and the line. */
export const contiGruppo = (
  dati: Record<string, RinnoviMese>,
  mesi: string[],
  linea: LineaRinnovi,
  gruppo: GruppoRinnovi,
): Record<string, ContoRinnovi> => {
  const out: Record<string, ContoRinnovi> = {};
  for (const m of mesi) {
    const riga = dati[m];
    const per = gruppo === "punto" ? riga?.per_punto : riga?.per_produttore;
    if (!per) continue;
    for (const l of linee(linea))
      for (const [nome, c] of Object.entries(per[l] ?? {}))
        out[nome] = somma(out[nome] ?? VUOTO(), conto(c));
  }
  return out;
};

const tutti = (c: Record<string, ContoRinnovi>): ContoRinnovi =>
  Object.values(c).reduce(somma, VUOTO());

export interface QuadroRinnovi {
  barre: BarraRinnovi[];
  /** every point of sale together: the line of the agency's average */
  media: ContoRinnovi;
  mediaAp: ContoRinnovi;
  /** the agency's 4 points of sale together (= the number of the tile) */
  nostri: ContoRinnovi;
}

/** Bars of the chart, most policies first. */
export const quadroRinnovi = (
  dati: Record<string, RinnoviMese>,
  mesi: string[],
  mesiAp: string[],
  linea: LineaRinnovi,
  gruppo: GruppoRinnovi,
  tipi: Record<string, TipoPunto>,
): QuadroRinnovi => {
  const ac = contiGruppo(dati, mesi, linea, gruppo);
  const ap = contiGruppo(dati, mesiAp, linea, gruppo);
  const barre = Object.entries(ac)
    .filter(([, c]) => c.scadenza > 0)
    .map(([nome, c]) => ({
      nome,
      tipo: gruppo === "punto" ? (tipi[nome] ?? null) : null,
      conto: c,
      tasso: tasso(c),
      perse: c.scadenza - c.tolte - c.rinnovate,
      ap: ap[nome] ? tasso(ap[nome]) : null,
    }))
    .sort((a, b) => b.conto.scadenza - a.conto.scadenza);
  const nostri = Object.entries(contiGruppo(dati, mesi, linea, "punto"))
    .filter(([nome]) => tipi[nome] === "nostro")
    .map(([, c]) => c)
    .reduce(somma, VUOTO());
  return { barre, media: tutti(ac), mediaAp: tutti(ap), nostri };
};

export const NOMI_TIPO: Record<TipoPunto, string> = {
  nostro: "nostro",
  subagente: "subagente",
  broker: "broker",
};

const calcolo = (c: ContoRinnovi): RigaCalcolo[] => [
  { voce: "Polizze in scadenza", valore: numero(c.scadenza) },
  {
    voce: "Tolte (vendute, sostituite...)",
    valore: numero(c.tolte),
    segno: "-",
  },
  { voce: "Base del tasso", valore: numero(c.scadenza - c.tolte), segno: "=" },
  { voce: "Rinnovate (titolo incassato)", valore: numero(c.rinnovate) },
  { voce: "Tasso = rinnovate : base", valore: percento(tasso(c)), segno: "=" },
];

/** The rate of one bar, month by month. */
export const spiegaBarra = (
  dati: Record<string, RinnoviMese>,
  mesi: string[],
  linea: LineaRinnovi,
  gruppo: GruppoRinnovi,
  b: BarraRinnovi,
  testo: string,
): Spiegazione => ({
  titolo: `${b.nome}: rinnovi ${NOMI_RINNOVI[linea]}, ${testo}`,
  cosa: `Polizze ${NOMI_RINNOVI[linea]} ${gruppo === "punto" ? "di questo punto vendita" : "di questo produttore"} in scadenza nel periodo, rinnovate (titolo incassato), divise per quelle in scadenza tolte le auto vendute, demolite o le polizze sostituite. Stessa regola del tasso dell'agenzia.`,
  calcolo: calcolo(b.conto),
  fonte:
    "BusinessObjects di Vittoria: NA119 (auto), NA120 (RE), NA108 per le tolte",
  elenco: {
    titolo: `Mese per mese, ${b.nome}`,
    colonne: ["Mese", "In scadenza", "Tolte", "Rinnovate", "Tasso"],
    unita: "Numero di polizze; il tasso in percentuale.",
    righe: mesi.map((m) => {
      const c = contiGruppo(dati, [m], linea, gruppo)[b.nome] ?? VUOTO();
      return [
        nomeMese(m),
        numero(c.scadenza),
        numero(c.tolte),
        numero(c.rinnovate),
        percento(tasso(c)),
      ];
    }),
    totale: [
      "Totale",
      numero(b.conto.scadenza),
      numero(b.conto.tolte),
      numero(b.conto.rinnovate),
      percento(b.tasso),
    ],
  },
});

/** The agency's average line, explained. */
export const spiegaMedia = (
  q: QuadroRinnovi,
  linea: LineaRinnovi,
  testo: string,
): Spiegazione => ({
  titolo: `Media dell'agenzia, ${NOMI_RINNOVI[linea]}, ${testo}`,
  cosa: "Tutti i punti vendita insieme, subagenti e broker compresi: è la linea verticale delle barre. Il numero in cima alla pagina resta quello dei 4 punti vendita dell'agenzia.",
  calcolo: [
    ...calcolo(q.media),
    {
      voce: "I 4 punti vendita dell'agenzia da soli",
      valore: percento(tasso(q.nostri)),
    },
  ],
  fonte:
    "BusinessObjects di Vittoria: NA119 (auto), NA120 (RE), NA108 per le tolte",
});

/** Lost policies of one bar in the months asked. */
export const persePer = (
  perse: Record<string, PerseMese>,
  mesi: string[],
  linea: LineaRinnovi,
  gruppo: GruppoRinnovi,
  nome: string,
): PersaPolizza[] =>
  mesi
    .flatMap((m) => perse[m]?.perse ?? [])
    .filter(
      (x) =>
        linee(linea).includes(x.linea) &&
        (gruppo === "punto" ? x.punto : x.produttore) === nome,
    );
