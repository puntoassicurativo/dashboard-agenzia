/**
 * How much the December forecast can still move (improvement plan v5, block 8). The morning run measures the band by
 * redoing its own projection on the year before, month by month (forchetta.py), and writes it in the "fiscale" row only
 * with its switch on. Here the page redoes the high side at once when the partners change an expected cost: taxes on
 * profit + band and the amount to put aside on them, with the same formula as the run (tasse_da_parte.lato_alto).
 */
import { calcolaCascata, type Cascata, type ParametriCascata } from "./cascata";
import {
  type AgentTaxes,
  type ParametriTasse,
  roundLikeAgent,
  taxesLikeAgent,
} from "./tasse";

/** One projection redone on the year before with `mesi` months known. */
export interface ErroreMisurato {
  mesi: number;
  previsione: number;
  vero: number;
  errore: number;
  quota: number;
}

/** The "forchetta" of the "fiscale" row (forchetta.calcola). */
export interface Forchetta {
  anno_misura: number;
  mesi: number;
  /** share of the year the forecast can move with these months known */
  quota: number;
  /** quota x projected income, in euro */
  banda: number;
  ricavi_previsti: number;
  errore_stessi_mesi: ErroreMisurato | null;
  errori: ErroreMisurato[];
  fonte: string;
}

export interface LatoAlto {
  banda: number;
  utileBasso: number;
  utileAlto: number;
  tasseAlte: AgentTaxes;
  restaAlto: number;
  /** null without the waterfall */
  cascataAlta: Cascata | null;
  daParteAlMese: number;
  /** the amount to put aside on the central figure, kept beside it */
  daParteCentro: number;
}

export interface BaseLatoAlto {
  utile: number;
  banda: number | null | undefined;
  ritenute: number;
  inpsPagati: number;
  accontiIrap: number;
  accontiSoci: number;
  mesi: number;
  parametri?: ParametriTasse | null;
  irapInPiu?: number | null;
  cascata?: ParametriCascata | null;
  anno: number;
  daParteCentro: number;
}

/** The high side of the band, null without a band (switch off or year before missing). */
export const latoAlto = (b: BaseLatoAlto): LatoAlto | null => {
  const banda = b.banda ?? 0;
  if (!(banda > 0)) return null;
  const utileAlto = roundLikeAgent(b.utile + banda);
  const tasseAlte = taxesLikeAgent(
    utileAlto,
    b.parametri ?? undefined,
    b.irapInPiu ?? 0,
  );
  const restaAlto = roundLikeAgent(
    tasseAlte.total - b.ritenute - b.inpsPagati - b.accontiIrap - b.accontiSoci,
  );
  const cascataAlta = b.cascata
    ? calcolaCascata(
        tasseAlte,
        b.ritenute,
        b.accontiIrap,
        b.cascata,
        b.mesi,
        b.anno,
        true,
      )
    : null;
  return {
    banda: roundLikeAgent(banda),
    utileBasso: roundLikeAgent(b.utile - banda),
    utileAlto,
    tasseAlte,
    restaAlto,
    cascataAlta,
    daParteAlMese: cascataAlta
      ? cascataAlta.da_parte_al_mese
      : roundLikeAgent(Math.max(restaAlto, 0) / b.mesi),
    daParteCentro: b.daParteCentro,
  };
};
