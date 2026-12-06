/**
 * Renewal rate of the Cruscotto (plan of 30/11/2026, step 8, definition approved by the owner on 01/12/2026).
 * The agent writes month by month counts (andamento_blocchi type "rinnovi", partners only): policies of the agency's
 * points of sale falling due in the month, renewed, and removed because the vehicle was sold, scrapped or the policy
 * replaced. Rate = renewed / (falling due - removed). Only closed months: BO stops at the last one (fino_a).
 */
import type { RigaCalcolo, Spiegazione } from "./Spiega";
import { meseSolo, nomeMese, numero } from "./formato";
import type { PerLinea, TipoPunto } from "./rinnoviPunti";

export interface ContoRinnovi {
  scadenza: number;
  rinnovate: number;
  tolte: number;
  motivi: Record<string, number>;
}

export interface RinnoviMese {
  auto: ContoRinnovi;
  re: ContoRinnovi;
  /** plan v5 block 10 (rinnovi.PER_PUNTO): [due, renewed, removed] by point of sale and by producer */
  per_punto?: PerLinea;
  per_produttore?: PerLinea;
}

export interface RinnoviInfo {
  fino_a: string | null;
  dati_al: string;
  giorni_chiusura: number;
  finestra_giorni: number;
  riferimento: string;
  fonte: string;
  /** plan v5 block 10: present only with the switch on */
  per_punto?: boolean;
  tipi_punto?: Record<string, TipoPunto>;
}

export type LineaRinnovi = "auto" | "re" | "insieme";

export const NOMI_RINNOVI: Record<LineaRinnovi, string> = {
  auto: "auto",
  re: "rami elementari",
  insieme: "auto e RE",
};

const VUOTO: ContoRinnovi = { scadenza: 0, rinnovate: 0, tolte: 0, motivi: {} };

export const sommaConti = (conti: ContoRinnovi[]): ContoRinnovi =>
  conti.reduce<ContoRinnovi>(
    (a, c) => {
      const motivi = { ...a.motivi };
      Object.entries(c.motivi ?? {}).forEach(([k, n]) => {
        motivi[k] = (motivi[k] ?? 0) + n;
      });
      return {
        scadenza: a.scadenza + c.scadenza,
        rinnovate: a.rinnovate + c.rinnovate,
        tolte: a.tolte + c.tolte,
        motivi,
      };
    },
    { ...VUOTO, motivi: {} },
  );

export const contoLinea = (
  m: RinnoviMese | undefined,
  linea: LineaRinnovi,
): ContoRinnovi => {
  if (!m) return { ...VUOTO, motivi: {} };
  return linea === "insieme" ? sommaConti([m.auto, m.re]) : m[linea];
};

/** Renewed over (falling due - removed), in %; null when nothing falls due. */
export const tasso = (c: ContoRinnovi): number | null => {
  const base = c.scadenza - c.tolte;
  return base > 0 ? (c.rinnovate / base) * 100 : null;
};

export const percento = (v: number | null): string =>
  v == null ? "n.d." : `${numero(v, 1)}%`;

/** Difference in percentage points, with its sign: "+0,1 punti". */
export const punti = (v: number): string =>
  `${v >= 0 ? "+" : ""}${numero(v, 1)} punti`;

const mesePrima = (mese: string): string =>
  `${parseInt(mese.slice(0, 4), 10) - 1}${mese.slice(4)}`;

export interface PeriodoRinnovi {
  /** months of this year and the same months of last year */
  mesi: string[];
  mesiAp: string[];
  testo: string;
  testoAp: string;
  /** "Mese" asked for a month BO has not closed yet: the tile shows the last closed one */
  ripiego: boolean;
}

/**
 * Months of the tile. "anno": January to the last closed month, of the year of that month (in January the figures are
 * still those of last year). "mese": the month picked, or the last closed month when BO has not reached it yet.
 */
export const periodoRinnovi = (
  periodo: "anno" | "mese",
  meseScelto: string,
  finoA: string | null,
): PeriodoRinnovi | null => {
  if (!finoA) return null;
  if (periodo === "mese") {
    const mese = meseScelto <= finoA ? meseScelto : finoA;
    return {
      mesi: [mese],
      mesiAp: [mesePrima(mese)],
      testo: nomeMese(mese),
      testoAp: nomeMese(mesePrima(mese)),
      ripiego: mese !== meseScelto,
    };
  }
  const anno = finoA.slice(0, 4);
  const ultimo = parseInt(finoA.slice(5, 7), 10);
  const mesi = Array.from(
    { length: ultimo },
    (_, i) => `${anno}-${String(i + 1).padStart(2, "0")}`,
  );
  const fine = meseSolo(finoA);
  const annoAp = String(parseInt(anno, 10) - 1);
  return {
    mesi,
    mesiAp: mesi.map(mesePrima),
    testo: ultimo === 1 ? `gennaio ${anno}` : `gennaio-${fine} ${anno}`,
    testoAp: ultimo === 1 ? `gennaio ${annoAp}` : `gennaio-${fine} ${annoAp}`,
    ripiego: false,
  };
};

export const contoPeriodo = (
  dati: Record<string, RinnoviMese>,
  mesi: string[],
  linea: LineaRinnovi,
): ContoRinnovi => sommaConti(mesi.map((m) => contoLinea(dati[m], linea)));

const n = (v: number): string => numero(v);

const righeCalcolo = (c: ContoRinnovi): RigaCalcolo[] => {
  const righe: RigaCalcolo[] = [
    { voce: "Polizze in scadenza", valore: n(c.scadenza) },
  ];
  Object.entries(c.motivi)
    .sort((a, b) => b[1] - a[1])
    .forEach(([motivo, quante]) =>
      righe.push({ voce: `Tolte: ${motivo}`, valore: n(quante), segno: "-" }),
    );
  righe.push(
    { voce: "Base del tasso", valore: n(c.scadenza - c.tolte), segno: "=" },
    { voce: "Rinnovate (titolo incassato)", valore: n(c.rinnovate) },
    {
      voce: "Tasso = rinnovate : base",
      valore: percento(tasso(c)),
      segno: "=",
    },
  );
  return righe;
};

/** Explanation of a renewal figure: the calculation, the source and the full month by month list behind it. */
export const spiegaRinnovi = (
  dati: Record<string, RinnoviMese>,
  info: RinnoviInfo,
  p: PeriodoRinnovi,
  linea: LineaRinnovi,
  ap = false,
): Spiegazione => {
  const mesi = ap ? p.mesiAp : p.mesi;
  const c = contoPeriodo(dati, mesi, linea);
  const nome = NOMI_RINNOVI[linea];
  const fino = info.fino_a ? nomeMese(info.fino_a) : "n.d.";
  const righe = mesi.map((m) => {
    const x = contoLinea(dati[m], linea);
    const y = contoLinea(dati[mesePrima(m)], linea);
    return [
      nomeMese(m),
      n(x.scadenza),
      n(x.tolte),
      n(x.rinnovate),
      percento(tasso(x)),
      ...(ap ? [] : [percento(tasso(y))]),
    ];
  });
  return {
    titolo: `Tasso di rinnovo ${nome}, ${ap ? p.testoAp : p.testo}`,
    cosa: `Polizze ${nome} dei 4 punti vendita dell'agenzia in scadenza nel periodo che sono state rinnovate (titolo incassato), divise per tutte quelle in scadenza. Prima si tolgono i veicoli venduti, demoliti, esportati o rubati e le polizze sostituite o riformate: non sono clienti andati via. BO arriva a ${fino}: i mesi dopo non sono ancora chiusi. ${info.riferimento}`,
    calcolo: righeCalcolo(c),
    fonte: info.fonte,
    elenco: {
      titolo: `Mese per mese, ${nome}`,
      colonne: [
        "Mese",
        "In scadenza",
        "Tolte",
        "Rinnovate",
        "Tasso",
        ...(ap ? [] : ["Anno prima"]),
      ],
      righe,
      totale: [
        "Totale",
        n(c.scadenza),
        n(c.tolte),
        n(c.rinnovate),
        percento(tasso(c)),
        ...(ap ? [] : [percento(tasso(contoPeriodo(dati, p.mesiAp, linea)))]),
      ],
      unita: "Numero di polizze; il tasso in percentuale.",
      nota: "Tolte = veicoli venduti, demoliti, esportati o rubati, polizze sostituite o riformate (NA108).",
    },
  };
};

/** Month by month rate of this year next to last year, for the bars of the tile (January to the last closed month). */
export const puntiRinnovi = (
  dati: Record<string, RinnoviMese>,
  p: PeriodoRinnovi,
  finoA: string,
): { mese: string; ac: number; ap: number }[] => {
  const anno = (p.mesi[0] ?? finoA).slice(0, 4);
  const ultimo =
    finoA.slice(0, 4) === anno ? parseInt(finoA.slice(5, 7), 10) : 12;
  return Array.from({ length: ultimo }, (_, i) => {
    const mese = `${anno}-${String(i + 1).padStart(2, "0")}`;
    return {
      mese,
      ac: tasso(contoLinea(dati[mese], "insieme")) ?? 0,
      ap: tasso(contoLinea(dati[mesePrima(mese)], "insieme")) ?? 0,
    };
  });
};

/** Removals by reason, auto and RE side by side (detail page). */
export const motiviTolte = (
  dati: Record<string, RinnoviMese>,
  mesi: string[],
): { motivo: string; auto: number; re: number }[] => {
  const a = contoPeriodo(dati, mesi, "auto").motivi;
  const r = contoPeriodo(dati, mesi, "re").motivi;
  return [...new Set([...Object.keys(a), ...Object.keys(r)])]
    .map((motivo) => ({ motivo, auto: a[motivo] ?? 0, re: r[motivo] ?? 0 }))
    .sort((x, y) => y.auto + y.re - (x.auto + x.re));
};
