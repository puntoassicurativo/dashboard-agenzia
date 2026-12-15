/**
 * Year-end expected costs edited from the Tasse page (plan of 30/11/2026, step 3). The partners keep the list in the
 * costi_previsti table; the morning run finds what has already been paid in the bank ("cerca" = text in the payee) and
 * writes it in the "fiscale" row. Here the page recomputes AT ONCE, with the agent's rules: paid = paid in the bank
 * (last run) + paid by hand; still to pay never below zero; profit = projection without the expected costs minus what
 * is still to pay; taxes with taxesLikeAgent, equal to the agent to the cent.
 */
import { type Cascata, calcolaCascata, type ParametriCascata } from "./cascata";
import { type LatoAlto, latoAlto } from "./forchetta";
import {
  type AgentTaxes,
  type ParametriTasse,
  roundLikeAgent,
  taxesLikeAgent,
} from "./tasse";

/** A row of the costi_previsti table. */
export interface RigaCostoPrevisto {
  id: string;
  anno: number;
  voce: string;
  importo: number;
  mese: number | null;
  cerca: string | null;
  pagato_a_mano: number | null;
  nota: string | null;
  chi: string | null;
  quando: string;
  annullata: boolean;
}

/** A cost as the morning run wrote it in the "fiscale" row. */
export interface VoceGiro {
  id?: string | null;
  voce: string;
  importo: number;
  cerca?: string | null;
  pagato_banca?: number;
  /** plan v5 block 6: invoices of the year already counted by accrual (paid or not), only with that switch on */
  pagato_fatture?: number;
  pagato_a_mano?: number;
  pagato: number;
  resta: number;
}

export interface CostoCalcolato {
  riga: RigaCostoPrevisto;
  pagatoBanca: number;
  /** plan v5 block 6: the invoice already in the accounts (accrual), 0 with the switch off */
  pagatoFatture: number;
  pagatoAMano: number;
  pagato: number;
  resta: number;
  /** the payee text changed (or the row is new) since the morning run: the bank part comes with the next run */
  bancaDaAggiornare: boolean;
}

export interface Ricalcolo {
  voci: CostoCalcolato[];
  totaleResta: number;
  utileSenzaPrevisti: number;
  utile: number;
  tasse: AgentTaxes;
  ritenute: number;
  inpsPagati: number;
  /** IRAP advances of the year already paid with the company's F24 (accounting check of 03/12/2026) */
  accontiIrap: number;
  /** plan v5 block 7: the partners' advances already paid, from their F24 (0 without the waterfall) */
  accontiSoci: number;
  restaDaPagare: number;
  /** plan v5 (block 4): more paid than the taxes of the year: the credit, never negative (0 when there is none) */
  aCredito: number;
  mesiAlSaldo: number;
  /** never below zero (plan v5, block 4): a credit is not a saving. With the waterfall: what leaves by June / months */
  daParteAlMese: number;
  /** plan v5 block 7: from the taxes to what leaves by the end of June, null without the run's parameters */
  cascata: Cascata | null;
  /** the year of the taxes (base.anno, else the current year) */
  annoTasse: number;
  /** plan v5 block 8: the high side of the band (daParteAlMese is computed on it), null without a band */
  forchetta: LatoAlto | null;
}

const testo = (v: string | null | undefined): string =>
  (v ?? "").trim().toLowerCase();

/** December corrections, block 6: the expected costs of a year that is over are read only ("anno chiuso"); the real
 * invoices of that year still arrive from the cassetto. Pure: `oggi` for the tests. */
export const annoChiuso = (anno: number, oggi: Date = new Date()): boolean =>
  anno < oggi.getFullYear();

export const costoCalcolato = (
  riga: RigaCostoPrevisto,
  giro: VoceGiro[],
): CostoCalcolato => {
  const g = giro.find((x) => x.id && x.id === riga.id);
  const stessoCerca = !!g && testo(g.cerca) === testo(riga.cerca);
  const pagatoBanca = stessoCerca ? (g?.pagato_banca ?? 0) : 0;
  const pagatoFatture = stessoCerca ? (g?.pagato_fatture ?? 0) : 0;
  const pagatoAMano = roundLikeAgent(Number(riga.pagato_a_mano ?? 0));
  const pagato = roundLikeAgent(pagatoBanca + pagatoFatture + pagatoAMano);
  return {
    riga,
    pagatoBanca,
    pagatoFatture,
    pagatoAMano,
    pagato,
    resta: roundLikeAgent(Math.max(Number(riga.importo) - pagato, 0)),
    bancaDaAggiornare: !!testo(riga.cerca) && !stessoCerca,
  };
};

/** Same order as the agent: largest amount first, then by name. */
const ordine = (a: CostoCalcolato, b: CostoCalcolato): number =>
  b.riga.importo - a.riga.importo || a.riga.voce.localeCompare(b.riga.voce);

export const ricalcola = (
  righe: RigaCostoPrevisto[],
  giro: VoceGiro[],
  base: {
    utileSenzaPrevisti: number;
    ritenute: number;
    inpsPagati: number;
    /** IRAP advances already paid ("acconti_irap_pagati" of the tasse row), missing = 0 */
    accontiIrap?: number | null;
    mesiAlSaldo: number;
    /** rates of the "fiscale" row (one formula, 03/12/2026); missing = the formula of before */
    parametri?: ParametriTasse | null;
    /** costs IRAP does not deduct (mortgage interest and charges of the year), from the "fiscale" row */
    irapInPiu?: number | null;
    /** plan v5 block 7: parameters of the waterfall from the "tasse" row (only with the run's switch on) */
    cascata?: ParametriCascata | null;
    /** the year of the taxes, for the names of the waterfall's steps */
    anno?: number;
    /** plan v5 block 8: how much the forecast can still move (forchetta.banda of the "fiscale" row) */
    banda?: number | null;
  },
): Ricalcolo => {
  const voci = righe
    .filter((r) => !r.annullata)
    .map((r) => costoCalcolato(r, giro))
    .sort(ordine);
  const totaleResta = roundLikeAgent(voci.reduce((s, v) => s + v.resta, 0));
  const utile = roundLikeAgent(base.utileSenzaPrevisti - totaleResta);
  const tasse = taxesLikeAgent(
    utile,
    base.parametri ?? undefined,
    base.irapInPiu ?? 0,
  );
  const accontiIrap = base.accontiIrap ?? 0;
  const accontiSoci = base.cascata?.acconti_soci_pagati ?? 0;
  const restaDaPagare = roundLikeAgent(
    tasse.total - base.ritenute - base.inpsPagati - accontiIrap - accontiSoci,
  );
  const mesi = Math.max(base.mesiAlSaldo, 1);
  const annoTasse = base.anno ?? new Date().getFullYear();
  // the page never shows a negative amount to put aside (block 4), the waterfall too
  const cascata = base.cascata
    ? calcolaCascata(
        tasse,
        base.ritenute,
        accontiIrap,
        base.cascata,
        mesi,
        annoTasse,
        true,
      )
    : null;
  const daParteCentro = cascata
    ? cascata.da_parte_al_mese
    : roundLikeAgent(Math.max(restaDaPagare, 0) / mesi);
  const forchetta = latoAlto({
    utile,
    banda: base.banda,
    ritenute: base.ritenute,
    inpsPagati: base.inpsPagati,
    accontiIrap,
    accontiSoci,
    mesi,
    parametri: base.parametri,
    irapInPiu: base.irapInPiu,
    cascata: base.cascata,
    anno: annoTasse,
    daParteCentro,
  });
  return {
    voci,
    totaleResta,
    utileSenzaPrevisti: base.utileSenzaPrevisti,
    utile,
    tasse,
    ritenute: base.ritenute,
    inpsPagati: base.inpsPagati,
    accontiIrap,
    accontiSoci,
    restaDaPagare,
    aCredito: roundLikeAgent(Math.max(-restaDaPagare, 0)),
    mesiAlSaldo: mesi,
    // plan v5 block 8: with a band the amount to put aside is computed on its high side, "per stare tranquilli"
    daParteAlMese: forchetta ? forchetta.daParteAlMese : daParteCentro,
    cascata,
    annoTasse,
    forchetta,
  };
};

/** Limits of the table (migration 20261130180000): checked here too, so the partner gets a clear message. */
/** The part of the morning run's "fiscale" row that the expected costs change. */
interface FiscaleConPrevisti {
  proiezione?: { utile_fiscale: number } | null;
  obiettivo?: number | null;
  soglia?: number;
  costi_previsti?: {
    totale: number;
    voci: (VoceGiro & { fonte?: string })[];
    nota?: string;
  } | null;
  utile_fiscale_con_previsti?: number | null;
  sopra_obiettivo?: number | null;
}

/**
 * The "fiscale" row with the expected costs recomputed from the table, so that the Cruscotto changes at once like the
 * Tasse page (proposal 7, 02/12/2026), with the agent's formula: profit with expected costs = projection minus what is
 * still to pay, above the target = that minus the target. Without the rows (loading, error) the row is unchanged.
 */
export const fiscaleAggiornato = <F extends FiscaleConPrevisti>(
  f: F,
  righe: RigaCostoPrevisto[] | undefined,
): F => {
  if (!righe || !f.proiezione) return f;
  const giro = f.costi_previsti?.voci ?? [];
  const r = ricalcola(righe, giro, {
    utileSenzaPrevisti: f.proiezione.utile_fiscale,
    ritenute: 0,
    inpsPagati: 0,
    mesiAlSaldo: 1,
  });
  const obiettivo = f.obiettivo ?? f.soglia;
  return {
    ...f,
    costi_previsti: {
      ...(f.costi_previsti ?? {}),
      totale: r.totaleResta,
      voci: r.voci.map((v) => ({
        id: v.riga.id,
        voce: v.riga.voce,
        importo: v.riga.importo,
        cerca: v.riga.cerca,
        pagato_banca: v.pagatoBanca,
        ...(v.pagatoFatture ? { pagato_fatture: v.pagatoFatture } : {}),
        pagato_a_mano: v.pagatoAMano,
        pagato: v.pagato,
        resta: v.resta,
        fonte:
          giro.find((g) => g.id === v.riga.id)?.fonte ??
          "costo previsto scritto dai soci nella pagina Soldi",
      })),
    },
    utile_fiscale_con_previsti: r.utile,
    sopra_obiettivo:
      obiettivo == null
        ? (f.sopra_obiettivo ?? null)
        : roundLikeAgent(r.utile - obiettivo),
  };
};

export const LIMITI = {
  voceMax: 120,
  cercaMin: 2,
  cercaMax: 60,
  notaMax: 300,
  importoMax: 10_000_000,
};

export interface DatiModulo {
  voce: string;
  importo: number | null;
  mese: number | null;
  cerca: string;
  pagatoAMano: number | null;
  nota: string;
}

/** The first problem of the form in plain Italian, or null when it can be saved. */
export const erroreModulo = (d: DatiModulo): string | null => {
  const voce = d.voce.trim();
  if (!voce) return "Scrivi la voce.";
  if (voce.length > LIMITI.voceMax)
    return `La voce è troppo lunga (al massimo ${LIMITI.voceMax} lettere).`;
  if (d.importo == null || !(d.importo > 0) || d.importo >= LIMITI.importoMax)
    return "Scrivi un importo maggiore di zero, coi decimali dopo la virgola: per esempio 12.500 o 12,50.";
  const cerca = d.cerca.trim();
  if (
    cerca &&
    (cerca.length < LIMITI.cercaMin || cerca.length > LIMITI.cercaMax)
  )
    return `Il nome in banca va da ${LIMITI.cercaMin} a ${LIMITI.cercaMax} lettere.`;
  if (
    d.pagatoAMano != null &&
    (d.pagatoAMano < 0 || d.pagatoAMano >= LIMITI.importoMax)
  )
    return "Il pagato a mano non può essere negativo.";
  if (d.nota.trim().length > LIMITI.notaMax)
    return `La nota è troppo lunga (al massimo ${LIMITI.notaMax} lettere).`;
  return null;
};
