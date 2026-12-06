/**
 * Plan v5 block 13 (05/12/2026): "Segnala pagata" on the invoices to pay. Pure functions, tested in
 * pianoV5blocco13.test.tsx.
 *
 * A partner or the owner says an invoice is paid before the bank statement shows it: the site writes a row in the table
 * fatture_segnalate (migration 20261205120000, applied only with the owner's ok). For GIORNI_SEGNALATA days the
 * invoice is "segnalata pagata" and leaves the invoices to pay; after that, if the bank still does not show it, it is
 * "da pagare" again with a warning. The morning run does the same (backend segnalate.py, switch off until the end of
 * the plan); the page applies the flags at once, so the invoice moves the moment the button is pressed.
 */
import { createElement, Fragment } from "react";

import type { Fattura, FatturaCassetto } from "./fattureUnite";
import { dataIt } from "./formato";

export const GIORNI_SEGNALATA = 15;

/** An active row of fatture_segnalate (annullata = false). */
export interface Segnalata {
  id: string;
  chiave: string;
  chi_nome: string | null;
  /** timestamptz written by the database */
  quando: string;
  importo: number | null;
}

/** What a row knows about its flag (from the run or from the table). */
export interface InfoSegnalata {
  chi_nome: string | null;
  /** local day of the flag, AAAA-MM-GG */
  quando: string;
  /** last day it counts as paid, AAAA-MM-GG */
  fino: string;
  scaduta?: boolean;
  /** id of the table row, to withdraw it (only when the table was read) */
  id?: string;
}

/** The key of a drawer invoice: "<supplier>|<number>|<date>", the same as the backend (segnalate.chiave). */
export const chiaveSegnala = (f: FatturaCassetto): string =>
  `${f.fornitore ?? ""}|${f.numero ?? ""}|${(f.data ?? "").slice(0, 10)}`;

const due = (n: number) => String(n).padStart(2, "0");
/** Local day of a date, AAAA-MM-GG (the 15 days count in Italian days, not UTC). */
export const giorno = (d: Date): string =>
  `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
const piuGiorni = (aaaaMmGg: string, n: number): string => {
  const [a, m, g] = aaaaMmGg.split("-").map(Number);
  return giorno(new Date(a, m - 1, g + n));
};

export const infoDa = (s: Segnalata): InfoSegnalata => {
  const quando = giorno(new Date(s.quando));
  return {
    chi_nome: s.chi_nome,
    quando,
    fino: piuGiorni(quando, GIORNI_SEGNALATA),
    id: s.id,
  };
};

const chiTesto = (i: InfoSegnalata) => (i.chi_nome ? ` da ${i.chi_nome}` : "");

export const testoSegnalata = (i: InfoSegnalata): string =>
  i.scaduta
    ? `Segnalata pagata${chiTesto(i)} il ${dataIt(i.quando)}, ma dopo ${GIORNI_SEGNALATA} giorni negli estratti conto il pagamento non c'è: è tornata fra le da pagare. Controllare in banca o col fornitore.`
    : `Segnalata pagata${chiTesto(i)} il ${dataIt(i.quando)}: per ${GIORNI_SEGNALATA} giorni non è fra le da pagare. Se entro il ${dataIt(i.fino)} gli estratti conto non mostrano il pagamento, torna fra le da pagare con un avviso.`;

/** The row with its flag: "segnalata pagata" within the days, "da pagare" with the warning after them. */
const conInfo = (r: Fattura, info: InfoSegnalata, oggi: string): Fattura => {
  const scaduta = oggi > info.fino;
  const i = { ...info, scaduta: scaduta || undefined };
  return {
    ...r,
    stato: scaduta ? "da pagare" : "segnalata pagata",
    pagata: scaduta ? "non ancora" : `segnalata il ${dataIt(i.quando)}`,
    segnalata: i,
    spiega: {
      ...r.spiega,
      cosa:
        typeof r.spiega.cosa === "string"
          ? `${r.spiega.cosa} ${testoSegnalata(i)}`
          : createElement(
              Fragment,
              null,
              r.spiega.cosa,
              " ",
              testoSegnalata(i),
            ),
      fonte: `${r.spiega.fonte}; segnalazione dalla dashboard`,
    },
  };
};

/**
 * Apply the flags to the list. `segnalate` undefined = the table could not be read (not there yet): the rows stay as
 * the run wrote them. A row the run marked "segnalata pagata" whose flag is no longer active (withdrawn) goes back to
 * "da pagare" at once.
 */
export const applicaSegnalate = (
  righe: Fattura[],
  segnalate: Segnalata[] | undefined,
  oggi: Date = new Date(),
): Fattura[] => {
  if (!segnalate) return righe;
  const attive = new Map<string, Segnalata>();
  for (const s of segnalate) {
    const v = attive.get(s.chiave);
    if (!v || s.quando > v.quando) attive.set(s.chiave, s);
  }
  const g = giorno(oggi);
  return righe.map((r) => {
    if (!r.segnala) return r;
    const s = attive.get(r.segnala);
    if (r.stato === "segnalata pagata" && !s)
      return {
        ...r,
        stato: "da pagare",
        pagata: "non ancora",
        segnalata: undefined,
      };
    if (!s || (r.stato !== "da pagare" && r.stato !== "segnalata pagata"))
      return r;
    return conInfo(r, infoDa(s), g);
  });
};
