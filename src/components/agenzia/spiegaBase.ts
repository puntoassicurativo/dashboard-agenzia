/**
 * Shared helpers of the Cruscotto explanations (split out of spiegaCruscotto.ts on 30/11/2026, plan step 9, review R060).
 */
import type { LineaProvv, MeseRiepilogo } from "./MeseCruscotto";
import { meseSolo, numero, tondo } from "./formato";

/** "dal 1 al 17 novembre 2025" for the running month, "novembre 2025" for a closed one. */
export const periodoAnnoPrima = (m: MeseRiepilogo): string => {
  const annoPrima = parseInt(m.mese.slice(0, 4), 10) - 1;
  return m.parziale
    ? `dal 1 al ${parseInt(m.fino_al.slice(8, 10), 10)} ${meseSolo(m.mese)} ${annoPrima}`
    : `${meseSolo(m.mese)} ${annoPrima}`;
};

export const BO = "BusinessObjects di Vittoria";
export const NOMI_LINEE: Record<string, string> = {
  auto: "Auto",
  re: "Rami elementari",
  tr: "Trasporti",
  sp: "Rami speciali",
  vita: "Vita",
  altro: "Altro",
};
export const ORDINE_LINEE = ["auto", "re", "tr", "sp", "vita", "altro"];
/** Below this the list and the number are the same figure (cent roundings of month by month sums). */
export const CENTESIMO = 0.05;

export const somma = (v: number[]): number =>
  tondo(v.reduce((a, b) => a + b, 0));
export const dataBreve = (iso: string | null | undefined): string =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "n.d.";
export const pct = (v: number | null): string =>
  v == null
    ? "n.d."
    : `${v >= 0 ? "+" : ""}${v.toLocaleString("it-IT", { maximumFractionDigits: 2 })}%`;
export const pezzi = (n: number): string => numero(n);
export const giorno = (iso: string): number => parseInt(iso.slice(8, 10), 10);
export const anno = (m: MeseRiepilogo): number =>
  parseInt(m.mese.slice(0, 4), 10);

/** "dal 1 al 21 novembre 2026" for the running month, "novembre 2026" for a closed one. */
export const periodoMese = (m: MeseRiepilogo): string =>
  m.parziale
    ? `dal 1 al ${giorno(m.fino_al)} ${meseSolo(m.mese)} ${anno(m)}`
    : `${meseSolo(m.mese)} ${anno(m)}`;

export const linee = (l: Record<string, LineaProvv> | undefined): string[] =>
  Object.keys(l ?? {}).sort(
    (a, b) => ORDINE_LINEE.indexOf(a) - ORDINE_LINEE.indexOf(b),
  );
