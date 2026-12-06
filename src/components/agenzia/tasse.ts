/**
 * Tax split of the SNC on a given taxable profit. Same formula and rates as the agent
 * (agenti/cruscotto_agenzia/fiscale.py `tasse`, constants in utile.py): keep the two in sync when
 * the rates change. Everything is an estimate; the real figure comes from the accountant.
 */
import type { RegoleSimula } from "./simula";
export const IRAP_RATE = 0.039;
export const INPS_RATE = 0.2448;
export const LOCAL_SURTAX_RATE = 0.025;
// [upper limit, rate] of the IRPEF brackets (2026 budget law)
export const IRPEF_BRACKETS: [number, number][] = [
  [28000, 0.23],
  [50000, 0.33],
  [Infinity, 0.43],
];
export const MONTHS_PER_YEAR = 12;

export interface PartnerTaxes {
  share: number;
  inps: number;
  irpef: number;
  surtax: number;
  total: number;
}

export interface TaxSplit {
  irap: number;
  partners: [PartnerTaxes, PartnerTaxes];
  total: number;
  withheld: number;
  stillToPay: number;
  perMonth: number;
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

export function irpef(base: number): number {
  let total = 0;
  let previous = 0;
  for (const [limit, rate] of IRPEF_BRACKETS) {
    if (base > previous) total += (Math.min(base, limit) - previous) * rate;
    previous = limit;
  }
  return total;
}

function partnerTaxes(share: number): PartnerTaxes {
  const inps = Math.max(share, 0) * INPS_RATE;
  const base = Math.max(share - inps, 0);
  const tax = irpef(base);
  const surtax = base * LOCAL_SURTAX_RATE;
  return {
    share: round2(share),
    inps: round2(inps),
    irpef: round2(tax),
    surtax: round2(surtax),
    total: round2(inps + tax + surtax),
  };
}

/** firstPartnerPercent = share of the first partner, 0-100; the second gets the rest. */
export function splitTaxes(
  taxableProfit: number,
  firstPartnerPercent: number,
  withheld: number,
): TaxSplit {
  const first = taxableProfit * (firstPartnerPercent / 100);
  const partners: [PartnerTaxes, PartnerTaxes] = [
    partnerTaxes(first),
    partnerTaxes(taxableProfit - first),
  ];
  const irap = round2(Math.max(taxableProfit, 0) * IRAP_RATE);
  const total = round2(irap + partners[0].total + partners[1].total);
  const stillToPay = round2(total - withheld);
  return {
    irap,
    partners,
    total,
    withheld: round2(withheld),
    stillToPay,
    perMonth: round2(stillToPay / MONTHS_PER_YEAR),
  };
}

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
  const base = Math.max(share - inps, 0);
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

/** A piece of the free simulation: a cost that lowers the profit, or an invoice to a flat-rate person (taxed too). */
export interface SimulationPiece {
  label: string;
  amount: number;
  flatRate: boolean;
}

export interface FreeSimulation {
  startingProfit: number;
  piecesTotal: number;
  profit: number;
  snc: TaxSplit;
  recipients: { label: string; taxes: FlatRateTaxes }[];
  recipientsTotal: number;
  /** SNC taxes plus the taxes of the people the SNC pays */
  grandTotal: number;
  /** grand total without any piece minus grand total with them: what the pieces save overall */
  saving: number;
}

export function simulate(
  startingProfit: number,
  pieces: SimulationPiece[],
  firstPartnerPercent: number,
  withheld: number,
  flat: { coefficient: number; tax: number; inps: number },
): FreeSimulation {
  const piecesTotal = pieces.reduce((s, p) => s + Math.max(p.amount, 0), 0);
  const profit = startingProfit - piecesTotal;
  const snc = splitTaxes(profit, firstPartnerPercent, withheld);
  const recipients = pieces
    .filter((p) => p.flatRate && p.amount > 0)
    .map((p) => ({
      label: p.label,
      taxes: flatRateTaxes(p.amount, flat.coefficient, flat.tax, flat.inps),
    }));
  const recipientsTotal = round2(
    recipients.reduce((s, r) => s + r.taxes.total, 0),
  );
  const grandTotal = round2(snc.total + recipientsTotal);
  const without = splitTaxes(startingProfit, firstPartnerPercent, withheld);
  return {
    startingProfit: round2(startingProfit),
    piecesTotal: round2(piecesTotal),
    profit: round2(profit),
    snc,
    recipients,
    recipientsTotal,
    grandTotal,
    saving: round2(without.total - grandTotal),
  };
}
