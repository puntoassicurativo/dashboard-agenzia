/**
 * Tax split of the SNC on a given taxable profit. Same formula and rates as the agent
 * (agenti/cruscotto_agenzia/fiscale.py `tasse`, constants in utile.py): keep the two in sync when
 * the rates change. Everything is an estimate; the real figure comes from the accountant.
 */
import type { RegoleSimula } from "./simula";
export const IRAP_RATE = 0.039;
export const INPS_RATE = 0.2448;
export const LOCAL_SURTAX_RATE = 0.025;
// December corrections, block 9: the old formula (INPS 24,48% on the whole share, no ceiling: splitTaxes, simulate)
// was used by nothing any more and was a trap; the one formula is taxesLikeAgent with the run's parameters.

const round2 = (v: number): number => Math.round(v * 100) / 100;

/**
 * Rounds to the cent exactly like Python's round(v, 2) in the agent: nearest cent on the exact binary value, exact
 * half-cent ties to the even cent. Math.round(v * 100) / 100 differs by one cent on some values (plan of 30/11/2026,
 * step 3: the Tasse page must give the agent's figures to the cent; checked on 380,000 profits).
 */
export function roundLikeAgent(v: number): number {
  const exact = v.toFixed(20);
  if (!/\.\d\d50{17}$/.test(exact)) return Number(v.toFixed(2));
  const cut = exact.slice(0, exact.indexOf(".") + 3);
  if (Number(cut[cut.length - 1]) % 2 === 0) return Number(cut);
  return Number((Number(cut) + (v < 0 ? -0.01 : 0.01)).toFixed(2));
}

/**
 * The rates of the one tax formula (general plan of 03/12/2026): the morning run writes them in the "fiscale" row
 * ("parametri_tasse", fiscale.parametri in Python), so the site never keeps its own. Without them (older rows) the
 * formula is the one of before: INPS 24,48% on the whole share, IRAP on the taxable profit.
 * irpef / inps: [upper limit or null for "no limit", rate]; above the last INPS limit nothing is due (ceiling).
 */
export interface ParametriTasse {
  nuove: boolean;
  quota_socio: number;
  aliq_irap: number;
  aliq_addizionali: number;
  irpef: [number | null, number][];
  inps: [number | null, number][];
  inps_anno?: number;
  inps_fonte?: string;
  irap_nota?: string | null;
  /** IRPEF surtaxes by bracket (regional plus municipal, check of 03/12/2026); without them the flat aliq_addizionali */
  addizionali?: [number | null, number][];
  addizionali_fonte?: string;
  /** plan v5 block 9: the types of expense of Simula tasse (simula_regole.py), only with its switch on */
  simula?: RegoleSimula;
  /** December corrections, block 9: the INPS each partner deducts by cash (paid in the year, F24), instead of the
   *  INPS of the year; only with the run's switch fiscale.INPS_PER_CASSA */
  inps_dedotto_socio?: number;
  inps_dedotto_fonte?: string;
  /** December corrections, block 7: the rates of a year not out yet are a copy of the year before */
  parametri_anno?: number;
  provvisori?: boolean;
  nota_parametri?: string | null;
}

export const PARAMETRI_VECCHI: ParametriTasse = {
  nuove: false,
  quota_socio: 0.5,
  aliq_irap: IRAP_RATE,
  aliq_addizionali: LOCAL_SURTAX_RATE,
  irpef: [
    [28000, 0.23],
    [50000, 0.33],
    [null, 0.43],
  ],
  inps: [[null, INPS_RATE]],
};

const scaglioni = (base: number, righe: [number | null, number][]): number => {
  let total = 0;
  let previous = 0;
  for (const [limite, aliq] of righe) {
    const top = limite ?? Infinity;
    if (base > previous) total += (Math.min(base, top) - previous) * aliq;
    previous = top;
  }
  return total;
};

/** INPS of one partner on his share (same as fiscale.inps_socio). */
export const inpsSocio = (share: number, p: ParametriTasse): number =>
  scaglioni(Math.max(share, 0), p.inps);

export interface AgentTaxes {
  /** half of the profit, and the partner's INPS, IRPEF and surtaxes on it */
  share: number;
  inps: number;
  irpef: number;
  surtax: number;
  firstPartner: number;
  /** taxes of both partners minus the first one, as the agent does (the odd cent goes here) */
  secondPartner: number;
  irap: number;
  total: number;
}

/**
 * The taxes of the agent's "tasse" row on a taxable profit, to the cent (fiscale.tasse + tasse_da_parte.righe_tasse):
 * 50/50 split, same rates as splitTaxes; the second partner is "both partners" minus the first.
 */
export function taxesLikeAgent(
  taxableProfit: number,
  p: ParametriTasse = PARAMETRI_VECCHI,
  irapInPiu = 0,
): AgentTaxes {
  const share = taxableProfit * p.quota_socio;
  const inps = inpsSocio(share, p);
  // block 9: by cash the deduction is what was paid in the year (fixed, it does not grow with the profit)
  const base = Math.max(share - (p.inps_dedotto_socio ?? inps), 0);
  const tax = scaglioni(base, p.irpef);
  const surtax = p.addizionali
    ? scaglioni(base, p.addizionali)
    : base * p.aliq_addizionali;
  const partner = inps + tax + surtax;
  const firstPartner = roundLikeAgent(partner);
  const secondPartner = roundLikeAgent(
    roundLikeAgent(2 * partner) - firstPartner,
  );
  // IRAP on the value of production: the taxable profit plus the costs IRAP does not deduct (only with the new rates)
  const baseIrap = taxableProfit + (p.nuove ? irapInPiu : 0);
  const irap = roundLikeAgent(Math.max(baseIrap, 0) * p.aliq_irap);
  return {
    share: roundLikeAgent(share),
    inps: roundLikeAgent(inps),
    irpef: roundLikeAgent(tax),
    surtax: roundLikeAgent(surtax),
    firstPartner,
    secondPartner,
    irap,
    total: roundLikeAgent(firstPartner + secondPartner + irap),
  };
}

/**
 * Parses an amount typed the Italian way ("100.000", "100000", "1.234,56", "€ 100 000"). A dot is accepted only as a
 * thousands separator in groups of three digits: "12.5" is refused instead of becoming 125 (proposal 8, 02/12/2026).
 */
export function parseAmount(text: string): number | null {
  const compact = text.replace(/[€\s]/g, "");
  if (compact.includes(".") && !/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(compact))
    return null;
  const cleaned = compact.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

/**
 * Flat-rate regime ("forfettario") of someone the SNC pays with an invoice (partner, 18/11/2026).
 * Income = coefficient (78% for insurance intermediaries, ATECO 66.22) of the invoice; INPS about 25% on that income;
 * the substitute tax (5% the first five years, then 15%) on the income MINUS the contributions (art. 1 c. 64 L.
 * 190/2014, accounting check of 03/12/2026: before, the tax was on the whole income).
 */
export const FLAT_COEFFICIENT = 78;
export const FLAT_TAX_RATE = 5;
export const FLAT_INPS_RATE = 25;

export interface FlatRateTaxes {
  base: number;
  tax: number;
  inps: number;
  total: number;
}

export function flatRateTaxes(
  invoice: number,
  coefficientPercent: number = FLAT_COEFFICIENT,
  taxPercent: number = FLAT_TAX_RATE,
  inpsPercent: number = FLAT_INPS_RATE,
): FlatRateTaxes {
  const base = Math.max(invoice, 0) * (coefficientPercent / 100);
  const inps = base * (inpsPercent / 100);
  const tax = Math.max(base - inps, 0) * (taxPercent / 100);
  return {
    base: round2(base),
    tax: round2(tax),
    inps: round2(inps),
    total: round2(tax + inps),
  };
}
