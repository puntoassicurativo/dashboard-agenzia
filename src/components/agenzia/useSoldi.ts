/**
 * The money figures of the whole site (general plan of 02-03/12/2026): ONE expected profit, ONE tax figure, ONE amount to
 * put aside, the December projection WITH the expected costs. Agenzia, Soldi and Simula tasse all read them from here,
 * recomputed at once from the costi_previsti table with the morning run's formula and rates (tasse.ts, parameters from
 * the "fiscale" row): no page can show a different figure for the same situation.
 */
import { type Ricalcolo, ricalcola } from "./calcoloCostiPrevisti";
import { type Fiscale, useBloccoFiscale } from "./Fiscale";
import { PARAMETRI_VECCHI, type ParametriTasse } from "./tasse";
import { type BloccoTasse, useBloccoTasse } from "./TasseAnno";
import { useCostiPrevisti } from "./useCostiPrevisti";

export interface DatiSoldi {
  anno: number;
  fiscale: Fiscale;
  tasse: BloccoTasse;
  r: Ricalcolo;
  parametri: ParametriTasse;
  irapInPiu: number;
  obiettivo: number | null;
  /** expected profit minus the target (positive = above) */
  sopra: number | null;
  /** the figures of the morning run differ from the page (expected costs changed today) */
  diversoDalGiro: boolean;
  nomiCosti: Map<string, string>;
}

/** Pure: the money figures from the three blocks. null when the projection or the tax row is missing. */
export const calcolaSoldi = (
  fiscale: Fiscale | null | undefined,
  tasse: BloccoTasse | null | undefined,
  righe: Parameters<typeof ricalcola>[0] | undefined,
  nomiCosti: Map<string, string> = new Map(),
): DatiSoldi | null => {
  if (!fiscale?.proiezione || !tasse) return null;
  const dic = tasse.dicembre ?? tasse.fino_a_oggi;
  const parametri = fiscale.parametri_tasse ?? PARAMETRI_VECCHI;
  const irapInPiu = fiscale.irap_in_piu_anno ?? 0;
  const giro = fiscale.costi_previsti?.voci ?? [];
  // without the table rows (loading or not readable) the morning run's own list is used, so the figures are the run's
  const lista =
    righe ??
    giro.map((v, i) => ({
      id: v.id ?? `giro-${i}`,
      anno: Number(fiscale.anno),
      voce: v.voce,
      importo: v.importo,
      mese: null,
      cerca: v.cerca ?? null,
      pagato_a_mano: v.pagato_a_mano ?? 0,
      nota: null,
      chi: null,
      quando: "",
      annullata: false,
    }));
  const r = ricalcola(lista, giro, {
    utileSenzaPrevisti: fiscale.proiezione.utile_fiscale,
    ritenute: dic?.ritenute ?? 0,
    inpsPagati: dic?.inps_pagati ?? 0,
    accontiIrap: dic?.acconti_irap_pagati ?? 0,
    mesiAlSaldo: tasse.mesi_al_saldo,
    parametri,
    irapInPiu,
    cascata: tasse.cascata?.parametri ?? null,
    anno: Number(fiscale.anno),
    banda: fiscale.forchetta?.banda ?? null,
  });
  const obiettivo = fiscale.obiettivo ?? fiscale.soglia ?? null;
  const delGiro = fiscale.utile_fiscale_con_previsti;
  return {
    anno: Number(fiscale.anno),
    fiscale,
    tasse,
    r,
    parametri,
    irapInPiu,
    obiettivo,
    sopra:
      obiettivo == null ? null : Math.round((r.utile - obiettivo) * 100) / 100,
    diversoDalGiro: delGiro != null && Math.abs(delGiro - r.utile) >= 0.01,
    nomiCosti,
  };
};

export const useSoldi = () => {
  const fiscale = useBloccoFiscale();
  const tasse = useBloccoTasse();
  const anno = Number(fiscale.data?.anno ?? new Date().getFullYear());
  const costi = useCostiPrevisti(anno);
  const isPending = fiscale.isPending || tasse.isPending;
  const error = fiscale.error ?? tasse.error ?? null;
  const dati = calcolaSoldi(
    fiscale.data,
    tasse.data?.corrente,
    costi.data?.righe,
    costi.data?.nomi,
  );
  // costiPending: Simula keeps its own list of expenses from the first render, so it waits for the table (check of
  // 03/12/2026: opened directly, it started from the morning run's list and missed a cost changed today)
  return {
    isPending,
    error,
    dati,
    costiErrore: costi.error,
    costiPending: costi.isPending,
  };
};
