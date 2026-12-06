/**
 * Simula tasse, the maths (general plan of 02-03/12/2026, phase 2). The question of the partner: "if I spend this money,
 * how much tax do we save and what does it really cost?". Same formula as the Soldi page (taxesLikeAgent with the rates
 * of the "fiscale" row, IRAP extra, 50/50), the people paid on a flat-rate invoice pay their own taxes on it.
 */
import {
  type AgentTaxes,
  FLAT_COEFFICIENT,
  FLAT_INPS_RATE,
  FLAT_TAX_RATE,
  flatRateTaxes,
  type ParametriTasse,
  roundLikeAgent,
  taxesLikeAgent,
} from "./tasse";

/**
 * Plan v5 block 9: the type of an expense and the share deducted this year. The rules come from the run
 * (simula_regole.py, parametri_tasse.simula), only with its switch on; without them every expense is deducted whole,
 * as before.
 */
export type TipoSpesa = "normale" | "auto" | "noleggio" | "km" | "forfettario";

export interface RegoleSimula {
  auto_quota: number;
  tetto_acquisto: number;
  tetto_noleggio: number;
  ammortamento: number;
  primo_anno: number;
  km_quota: number;
  fonte: string;
}

export interface Spesa {
  label: string;
  amount: number;
  /** an invoice of a person in the flat-rate regime: their taxes on it are counted too */
  flatRate: boolean;
  /** block 9: the type; missing = "forfettario" if flatRate, else "normale" */
  tipo?: TipoSpesa;
}

export const tipoDi = (s: Spesa): TipoSpesa =>
  s.tipo ?? (s.flatRate ? "forfettario" : "normale");

const cent = (v: number): number =>
  Math.round((v + Number.EPSILON) * 100) / 100;

/** Share of the expense deducted this year (same as simula_regole.dedotto). */
export const dedottoQuestAnno = (
  s: Spesa,
  r: RegoleSimula | null | undefined,
): number => {
  const importo = Math.max(s.amount, 0);
  if (!r) return importo;
  switch (tipoDi(s)) {
    case "auto":
      return cent(
        Math.min(importo, r.tetto_acquisto) *
          r.auto_quota *
          r.ammortamento *
          r.primo_anno,
      );
    case "noleggio":
      return cent(Math.min(importo, r.tetto_noleggio) * r.auto_quota);
    case "km":
      return cent(importo * r.km_quota);
    default:
      return cent(importo);
  }
};

/** A car bought this year: what is still deducted in the following years (same as simula_regole.anni_dopo). */
export const anniDopo = (importo: number, r: RegoleSimula): number[] => {
  const totale = cent(
    Math.min(Math.max(importo, 0), r.tetto_acquisto) * r.auto_quota,
  );
  let fatto = dedottoQuestAnno(
    { label: "", amount: importo, flatRate: false, tipo: "auto" },
    r,
  );
  const rata = cent(totale * r.ammortamento);
  const out: number[] = [];
  while (cent(totale - fatto) > 0.004 && rata > 0) {
    const q = cent(Math.min(rata, cent(totale - fatto)));
    out.push(q);
    fatto = cent(fatto + q);
  }
  return out;
};

export interface Forfettario {
  coefficient: number;
  tax: number;
  inps: number;
}

export const FORFETTARIO_DI_DEFAULT: Forfettario = {
  coefficient: FLAT_COEFFICIENT,
  tax: FLAT_TAX_RATE,
  inps: FLAT_INPS_RATE,
};

export interface Colonna {
  utile: number;
  tasse: AgentTaxes;
  forfettario: number;
  /** partners + IRAP + flat-rate people */
  tutti: number;
}

export interface Simulazione {
  spese: number;
  /** block 9: the part of the expenses deducted this year (= spese without the rules) */
  dedotto: number;
  senza: Colonna;
  con: Colonna;
  /** taxes of everyone without the expenses minus with them (positive = saving) */
  risparmio: number;
  /** what the expenses really cost: spent minus the taxes saved */
  costoVero: number;
  /** each expense alone, against no expense at all */
  perVoce: {
    label: string;
    amount: number;
    risparmio: number;
    dedotto: number;
    tipo: TipoSpesa;
  }[];
  /** taxes saved by 1.000 euro more of costs, from the situation with the expenses */
  ogniMille: number;
  /** still to pay with the expenses (taxes minus withholdings and fixed INPS already paid), like the Soldi page */
  restaDaPagare: number;
}

const flat = (s: Spesa, f: Forfettario): number =>
  tipoDi(s) === "forfettario" && s.amount > 0
    ? flatRateTaxes(s.amount, f.coefficient, f.tax, f.inps).total
    : 0;

const colonna = (
  utile: number,
  spese: Spesa[],
  p: ParametriTasse,
  irapInPiu: number,
  f: Forfettario,
): Colonna => {
  const tasse = taxesLikeAgent(utile, p, irapInPiu);
  const forfettario = roundLikeAgent(spese.reduce((s, x) => s + flat(x, f), 0));
  return {
    utile: roundLikeAgent(utile),
    tasse,
    forfettario,
    tutti: roundLikeAgent(tasse.total + forfettario),
  };
};

export const simula = (
  utileSenzaSpese: number,
  spese: Spesa[],
  p: ParametriTasse,
  irapInPiu: number,
  giaPagato: {
    ritenute: number;
    inpsPagati: number;
    accontiIrap?: number;
    /** plan v5 block 7: the partners' advances from their F24, only with the waterfall */
    accontiSoci?: number;
  },
  f: Forfettario = FORFETTARIO_DI_DEFAULT,
  regole: RegoleSimula | null = null,
): Simulazione => {
  const valide = spese.filter((s) => s.amount > 0);
  const totale = roundLikeAgent(valide.reduce((s, x) => s + x.amount, 0));
  const dedotti = valide.map((s) => dedottoQuestAnno(s, regole));
  const dedotto = roundLikeAgent(dedotti.reduce((s, x) => s + x, 0));
  const senza = colonna(utileSenzaSpese, [], p, irapInPiu, f);
  const con = colonna(utileSenzaSpese - dedotto, valide, p, irapInPiu, f);
  const risparmio = roundLikeAgent(senza.tutti - con.tutti);
  const perVoce = valide.map((s, i) => {
    const sola = colonna(utileSenzaSpese - dedotti[i], [s], p, irapInPiu, f);
    return {
      label: s.label,
      amount: s.amount,
      risparmio: roundLikeAgent(senza.tutti - sola.tutti),
      dedotto: dedotti[i],
      tipo: tipoDi(s),
    };
  });
  const mille = taxesLikeAgent(con.utile - 1000, p, irapInPiu);
  return {
    spese: totale,
    dedotto,
    senza,
    con,
    risparmio,
    costoVero: roundLikeAgent(totale - risparmio),
    perVoce,
    ogniMille: roundLikeAgent(con.tasse.total - mille.total),
    restaDaPagare: roundLikeAgent(
      con.tasse.total -
        giaPagato.ritenute -
        giaPagato.inpsPagati -
        (giaPagato.accontiIrap ?? 0) -
        (giaPagato.accontiSoci ?? 0),
    ),
  };
};
