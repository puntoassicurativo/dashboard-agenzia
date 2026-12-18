/**
 * The tax waterfall (improvement plan v5, block 7): from the taxes of the year to what leaves the accounts by the end of
 * June of the next year, then (17/12/2026, partner request: the June payment is paid in instalments) everything up to November,
 * which is what is spread over the months to put aside. Same calculation as the morning run (cascata_tasse.calcola), so the page can redo it at once
 * when the partners change an expected cost; a fixture written by the Python tests keeps the two equal to the cent.
 * The parameters (advances already paid from the real F24 forms, the fixed INPS instalment, the payments with a date)
 * come with the "tasse" row, only when the run has the switch on: without them the page keeps the table of before.
 */
import { type AgentTaxes, roundLikeAgent } from "./tasse";

/** A payment of the year already inside "resta da pagare", with its date (null = no date yet). */
export interface DaPagare {
  data: string | null;
  /** 0 or 1, the partner in the order of the names; null = both or the company */
  socio: number | null;
  cosa: string;
  importo: number;
  nota?: string | null;
}

export interface ParametriCascata {
  acconti_soci_pagati: number;
  acconti_per_socio: number[];
  /** true for a partner whose F24 were not read (estimated advances) */
  stimati: boolean[];
  inps_fissi_pagati: number;
  inps_fisso_rata: number;
  quota_acconto_irpef: number;
  quota_acconto_inps: number;
  quota_acconto_comunale: number;
  aliq_comunale: number;
  rate_inps_anno: number;
  da_pagare: DaPagare[];
  letto_il: string | null;
  /** December corrections, block 7: the year the advances were estimated from (no real F24 read yet) */
  stima_da?: number;
  nota_stima?: string | null;
}

export type TipoPasso = "totale" | "giu" | "fuori" | "agg";

export interface PassoCascata {
  chiave: string;
  voce: string;
  valore: number;
  tipo: TipoPasso;
}

export interface Uscita extends DaPagare {
  /** due by the end of June; since 17/12/2026 everything up to November is in the amount to put aside */
  entro_giugno: boolean;
  /** "resta" (already in the taxes of the year), "aggiunto" (next year), "resta e aggiunto", "fuori" (after June) */
  dentro: string;
}

export interface AccontoSocio {
  irpef: number;
  inps: number;
  comunale: number;
  totale: number;
}

export interface Cascata {
  passi: PassoCascata[];
  resta: number;
  irap_luglio: number;
  acconto_dopo: number;
  acconto_socio: AccontoSocio;
  inps_maggio: number;
  esce_entro_giugno: number;
  /** 17/12/2026: everything that leaves by the end of November of the next year, spread over the months */
  esce_entro_novembre: number;
  giugno: number;
  mesi: number;
  da_parte_al_mese: number;
  uscite: Uscita[];
}

const r = roundLikeAgent;
/** minus, never -0 (the run writes 0) */
const meno = (v: number): number => (v === 0 ? 0 : -v);

/** Advance of the next year of ONE partner (50% IRPEF net of his withholdings, 50% INPS above the fixed, 30% municipal). */
export const accontoSocio = (
  t: AgentTaxes,
  ritenute: number,
  p: ParametriCascata,
  secondo = false,
): AccontoSocio => {
  const irpef = r(Math.max(t.irpef - ritenute / 2, 0) * p.quota_acconto_irpef);
  const inps = r(
    Math.max(t.inps - p.rate_inps_anno * p.inps_fisso_rata, 0) *
      p.quota_acconto_inps,
  );
  const base = Math.max(t.share - t.inps, 0);
  const comunale = secondo
    ? 0
    : r(base * p.aliq_comunale * p.quota_acconto_comunale);
  return { irpef, inps, comunale, totale: r(irpef + inps + comunale) };
};

const sommaImporti = (xs: { importo: number }[]): number =>
  xs.reduce((s, x) => s + x.importo, 0);

/** The waterfall and the list of payments, like cascata_tasse.calcola of the run. */
export const calcolaCascata = (
  t: AgentTaxes,
  ritenuteIn: number,
  accontiIrapIn: number,
  p: ParametriCascata,
  mesiIn: number,
  anno: number,
  maiSottoZero = false,
): Cascata => {
  const dopo = anno + 1;
  const ritenute = r(ritenuteIn || 0);
  const accIrap = r(accontiIrapIn || 0);
  const totale = t.total;
  const resta = r(
    totale - ritenute - p.inps_fissi_pagati - accIrap - p.acconti_soci_pagati,
  );
  const irapLuglio = r(Math.max(t.irap - accIrap, 0));
  const a1 = accontoSocio(t, ritenute, p);
  const acconto = r(2 * a1.totale);
  const inpsMaggio = r(2 * p.inps_fisso_rata);
  const esce = r(resta - irapLuglio + acconto + inpsMaggio);
  const a2 = accontoSocio(t, ritenute, p, true);
  const irapDopo = r(irapLuglio + t.irap * 0.5);
  const inpsDopo = r(2 * inpsMaggio);
  const acconto2 = r(2 * a2.totale);
  const irapAcconto2 = r(t.irap * 0.5);
  const esceNovembre = r(esce + irapDopo + inpsDopo + acconto2 + irapAcconto2);
  const passi: PassoCascata[] = [
    { chiave: "tasse", voce: `Tasse ${anno}`, valore: totale, tipo: "totale" },
    {
      chiave: "ritenute",
      voce: "Ritenute già subite",
      valore: meno(ritenute),
      tipo: "giu",
    },
    {
      chiave: "inps_pagati",
      voce: "INPS fissi pagati",
      valore: meno(p.inps_fissi_pagati),
      tipo: "giu",
    },
    {
      chiave: "acconti_irap",
      voce: "Acconti IRAP pagati",
      valore: meno(accIrap),
      tipo: "giu",
    },
    {
      chiave: "acconti_soci",
      voce: "Acconti soci pagati",
      valore: meno(p.acconti_soci_pagati),
      tipo: "giu",
    },
    { chiave: "resta", voce: "Resta da pagare", valore: resta, tipo: "totale" },
    {
      chiave: "irap_luglio",
      voce: "IRAP a luglio",
      valore: meno(irapLuglio),
      tipo: "fuori",
    },
    {
      chiave: "acconto_dopo",
      voce: `1° acconto ${dopo}`,
      valore: acconto,
      tipo: "agg",
    },
    {
      chiave: "inps_maggio",
      voce: `INPS fissi maggio ${dopo}`,
      valore: inpsMaggio,
      tipo: "agg",
    },
    { chiave: "esce", voce: "Esce entro giugno", valore: esce, tipo: "totale" },
    {
      chiave: "irap_dopo",
      voce: `IRAP a luglio ${dopo}`,
      valore: irapDopo,
      tipo: "agg",
    },
    {
      chiave: "inps_dopo",
      voce: `INPS fissi agosto e novembre ${dopo}`,
      valore: inpsDopo,
      tipo: "agg",
    },
    {
      chiave: "acconto2_dopo",
      voce: `2° acconto ${dopo} dei soci`,
      valore: acconto2,
      tipo: "agg",
    },
    {
      chiave: "irap_acconto2",
      voce: `2° acconto IRAP ${dopo}`,
      valore: irapAcconto2,
      tipo: "agg",
    },
    {
      chiave: "esce_novembre",
      voce: "Esce entro novembre",
      valore: esceNovembre,
      tipo: "totale",
    },
  ];
  const fissi: Uscita[] = p.da_pagare.map((x) => ({
    ...x,
    entro_giugno: true,
    dentro: "resta",
  }));
  const giugno = r(esce - sommaImporti(fissi) - inpsMaggio);
  const uscite: Uscita[] = [
    ...fissi,
    {
      data: `${dopo}-05-16`,
      socio: null,
      cosa: `INPS fissi, 1a rata ${dopo} dei due soci`,
      importo: inpsMaggio,
      nota: null,
      entro_giugno: true,
      dentro: "aggiunto",
    },
    {
      data: `${dopo}-06-30`,
      socio: null,
      cosa: `Saldo ${anno} e 1° acconto ${dopo} dei soci`,
      importo: giugno,
      nota: null,
      entro_giugno: true,
      dentro: "resta e aggiunto",
    },
    {
      data: `${dopo}-07-30`,
      socio: null,
      cosa: `IRAP ${anno} (saldo e 2° acconto) e 1° acconto IRAP ${dopo}`,
      importo: irapDopo,
      nota: "dopo giugno",
      entro_giugno: false,
      dentro: "fuori",
    },
    {
      data: `${dopo}-08-20`,
      socio: null,
      cosa: `INPS fissi, 2a rata ${dopo} dei due soci`,
      importo: inpsMaggio,
      nota: "dopo giugno",
      entro_giugno: false,
      dentro: "fuori",
    },
    {
      data: `${dopo}-11-16`,
      socio: null,
      cosa: `INPS fissi, 3a rata ${dopo} dei due soci`,
      importo: inpsMaggio,
      nota: "dopo giugno",
      entro_giugno: false,
      dentro: "fuori",
    },
    {
      data: `${dopo}-11-30`,
      socio: null,
      cosa: `2° acconto ${dopo} dei soci`,
      importo: acconto2,
      nota: "dopo giugno",
      entro_giugno: false,
      dentro: "fuori",
    },
    {
      data: `${dopo}-11-30`,
      socio: null,
      cosa: `2° acconto IRAP ${dopo}`,
      importo: irapAcconto2,
      nota: "dopo giugno",
      entro_giugno: false,
      dentro: "fuori",
    },
  ];
  const mesi = Math.max(Math.trunc(mesiIn), 1);
  const daParte = maiSottoZero ? Math.max(esceNovembre, 0) : esceNovembre;
  return {
    passi,
    resta,
    irap_luglio: irapLuglio,
    acconto_dopo: acconto,
    acconto_socio: a1,
    inps_maggio: inpsMaggio,
    esce_entro_giugno: esce,
    esce_entro_novembre: esceNovembre,
    giugno,
    mesi,
    da_parte_al_mese: r(daParte / mesi),
    uscite,
  };
};

export interface Barra {
  passo: PassoCascata;
  da: number;
  a: number;
}

/** Where every bar starts and ends: totals from zero, the others from the running figure. */
export const barreCascata = (passi: PassoCascata[]): Barra[] => {
  let corrente = 0;
  return passi.map((passo) => {
    if (passo.tipo === "totale") {
      corrente = passo.valore;
      return { passo, da: 0, a: Math.max(passo.valore, 0) };
    }
    const prima = corrente;
    corrente += passo.valore;
    return {
      passo,
      da: Math.max(Math.min(prima, corrente), 0),
      a: Math.max(prima, corrente, 0),
    };
  });
};
