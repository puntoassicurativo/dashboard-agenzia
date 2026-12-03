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

export interface Spesa {
  label: string;
  amount: number;
  /** an invoice of a person in the flat-rate regime: their taxes on it are counted too */
  flatRate: boolean;
}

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
  senza: Colonna;
  con: Colonna;
  /** taxes of everyone without the expenses minus with them (positive = saving) */
  risparmio: number;
  /** what the expenses really cost: spent minus the taxes saved */
  costoVero: number;
  /** each expense alone, against no expense at all */
  perVoce: { label: string; amount: number; risparmio: number }[];
  /** taxes saved by 1.000 euro more of costs, from the situation with the expenses */
  ogniMille: number;
  /** still to pay with the expenses (taxes minus withholdings and fixed INPS already paid), like the Soldi page */
  restaDaPagare: number;
}

const flat = (s: Spesa, f: Forfettario): number =>
  s.flatRate && s.amount > 0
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
  giaPagato: { ritenute: number; inpsPagati: number; accontiIrap?: number },
  f: Forfettario = FORFETTARIO_DI_DEFAULT,
): Simulazione => {
  const valide = spese.filter((s) => s.amount > 0);
  const totale = roundLikeAgent(valide.reduce((s, x) => s + x.amount, 0));
  const senza = colonna(utileSenzaSpese, [], p, irapInPiu, f);
  const con = colonna(utileSenzaSpese - totale, valide, p, irapInPiu, f);
  const risparmio = roundLikeAgent(senza.tutti - con.tutti);
  const perVoce = valide.map((s) => {
    const sola = colonna(utileSenzaSpese - s.amount, [s], p, irapInPiu, f);
    return {
      label: s.label,
      amount: s.amount,
      risparmio: roundLikeAgent(senza.tutti - sola.tutti),
    };
  });
  const mille = taxesLikeAgent(con.utile - 1000, p, irapInPiu);
  return {
    spese: totale,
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
        (giaPagato.accontiIrap ?? 0),
    ),
  };
};
