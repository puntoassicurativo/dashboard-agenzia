/**
 * "Quando escono" of the Soldi page (improvement plan v5, block 14). Pure functions, tested in pianoV5blocco14.test.tsx.
 *
 * The waterfall (cascata.ts) says HOW MUCH leaves by the end of June, its list of payments (`uscite`) says WHEN. One bar
 * per month from those payments: the bars up to June (the one without a date included) add up to "Esce entro giugno"
 * by construction, so the two figures can never disagree. A payment is "pagato" by itself when its money shows up: the
 * partners' transfers to the studio (from the bank account, the studio pays their F24) and the company's IRAP F24, both sent by the
 * morning run (backend quando_escono.py, switch off). The partners' second advance without a date gets the amount of
 * the "ravvedimento" computed with the rules of the law (rates sent by the run): shown beside it, never added to the
 * bars (the waterfall is the tax, the penalty is apart).
 */
import type { Uscita } from "./cascata";
import { dataIt, euro, meseSolo } from "./formato";
import type { Elenco, RigaCalcolo, Spiegazione } from "./Spiega";

export interface PagatoQE {
  data: string | null;
  periodo?: string;
  socio: number | null;
  cosa: string;
  importo: number;
  come: string;
  stima: boolean;
  voce: string;
}
export interface BonificoStudio {
  data: string;
  importo: number;
  tipo: "inps" | "imposte" | "altro";
}
export interface RigaF24Irap {
  data: string;
  codice: string;
  anno: string;
  importo: number;
}
export interface TassiQE {
  interesse_legale: { dal: string; tasso: number }[];
  imposte_sanzione: number;
  imposte_sanzione_90: number;
  inps_sanzione_annua: number;
  inps_ravvedimento_annuo: number;
  inps_giorni_ravvedimento: number;
  verificati_il: string;
}
/** What the morning run sends in the "tasse" row (quando_escono). */
export interface DatiQE {
  pagati: PagatoQE[];
  studio: BonificoStudio[];
  f24_irap: RigaF24Irap[];
  tassi: TassiQE;
  fonti: string;
  f24_letti: boolean;
  calcolato_il: string;
}

export type StatoScadenza =
  | "pagato"
  | "in parte"
  | "da pagare"
  | "in ritardo"
  | "senza data";

export interface Ravvedimento {
  giorni: number;
  sanzione: number;
  interessi: number;
  totale: number;
  regola: string;
}

export interface Scadenza {
  chiave: string;
  /** due date, null = without a date (the partners' second advance not paid in November) */
  data: string | null;
  /** for a payment without a date: the day it was due */
  scadeva: string | null;
  cosa: string;
  chi: string;
  importo: number;
  stato: StatoScadenza;
  pagato: number;
  pagatoIl: string | null;
  come: string;
  entroGiugno: boolean;
  ravvedimento: Ravvedimento | null;
  spiega: Spiegazione;
}

export interface BarraMese {
  /** "AAAA-MM", or "senza" for the payments without a date */
  mese: string;
  etichetta: string;
  importo: number;
  pagato: number;
  tipo: "entro" | "senza" | "dopo";
  righe: Scadenza[];
}

const tondo = (v: number): number => Math.round(v * 100) / 100;
const giorni = (da: string, a: string): number =>
  Math.round(
    (Date.parse(`${a.slice(0, 10)}T12:00:00Z`) -
      Date.parse(`${da.slice(0, 10)}T12:00:00Z`)) /
      86400000,
  );
const piu = (d: string, n: number): string =>
  new Date(Date.parse(`${d.slice(0, 10)}T12:00:00Z`) + n * 86400000)
    .toISOString()
    .slice(0, 10);

const INPS = /\bINPS\b/i;

/** Legal interest day by day, at the rate of each period (pro rata temporis), on a 365-day year. */
const interessiLegali = (
  importo: number,
  dal: string,
  al: string,
  tassi: TassiQE,
): number => {
  let tot = 0;
  for (let d = piu(dal, 1); d <= al; d = piu(d, 1)) {
    const t = [...tassi.interesse_legale]
      .filter((x) => x.dal <= d)
      .sort((a, b) => b.dal.localeCompare(a.dal))[0];
    tot += (importo * (t?.tasso ?? 0)) / 365;
  }
  return tondo(tot);
};

/**
 * Paying `importo` due on `scadenza` on the day `oggi`, with the rules of the law:
 * - INPS (contributions above the minimum): civil penalty at the yearly rate, only the ECB rate when paid by
 *   oneself within the days of the ravvedimento (120), no separate interest;
 * - taxes: penalty 12,5% within 90 days (25% later), cut by the ravvedimento to 1/10 within 30 days (and 1/15 a
 *   day for the first 14), 1/9 within 90 days, 1/8 within a year, 1/7 within two, 1/6 later; plus the legal
 *   interest day by day.
 */
export const ravvedimento = (
  importo: number,
  scadenza: string,
  oggi: string,
  inps: boolean,
  tassi: TassiQE,
): Ravvedimento => {
  const g = Math.max(giorni(scadenza, oggi), 0);
  if (g === 0)
    return {
      giorni: 0,
      sanzione: 0,
      interessi: 0,
      totale: 0,
      regola: "non ancora scaduto",
    };
  if (inps) {
    const breve = g <= tassi.inps_giorni_ravvedimento;
    const tasso = breve
      ? tassi.inps_ravvedimento_annuo
      : tassi.inps_sanzione_annua;
    const sanzione = tondo(
      Math.min((importo * tasso * g) / 365, importo * 0.4),
    );
    return {
      giorni: g,
      sanzione,
      interessi: 0,
      totale: sanzione,
      regola: breve
        ? `INPS pagato da sé entro ${tassi.inps_giorni_ravvedimento} giorni: sanzione civile al tasso BCE, ${(tasso * 100).toFixed(2).replace(".", ",")}% l'anno per ${g} giorni`
        : `INPS oltre ${tassi.inps_giorni_ravvedimento} giorni: sanzione civile ${(tasso * 100).toFixed(2).replace(".", ",")}% l'anno per ${g} giorni (al massimo il 40%)`,
    };
  }
  const base = g <= 90 ? tassi.imposte_sanzione_90 : tassi.imposte_sanzione;
  const [quota, testo] =
    g <= 14
      ? [
          (base * g) / 15 / 10,
          `${g} giorni: 1/15 al giorno del 12,5%, ridotto a 1/10`,
        ]
      : g <= 30
        ? [base / 10, "entro 30 giorni: 12,5% ridotto a 1/10"]
        : g <= 90
          ? [base / 9, "entro 90 giorni: 12,5% ridotto a 1/9"]
          : g <= 365
            ? [base / 8, "entro un anno: 25% ridotto a 1/8"]
            : g <= 730
              ? [base / 7, "entro due anni: 25% ridotto a 1/7"]
              : [base / 6, "oltre due anni: 25% ridotto a 1/6"];
  const sanzione = tondo(importo * quota);
  const interessi = interessiLegali(importo, scadenza, oggi, tassi);
  return {
    giorni: g,
    sanzione,
    interessi,
    totale: tondo(sanzione + interessi),
    regola: `Ravvedimento operoso, ${testo}, più gli interessi legali giorno per giorno`,
  };
};

/** The day a payment without a date was due (the partners' November payments of the year). */
const scadevaIl = (u: Uscita, anno: number): string | null => {
  if (u.data) return null;
  if (/2o acconto|2° acconto|secondo acconto/i.test(u.cosa))
    return `${anno}-11-30`;
  if (/novembre/i.test(u.cosa) && INPS.test(u.cosa)) return `${anno}-11-16`;
  return null;
};

interface Pagamento {
  data: string;
  importo: number;
  come: string;
}

/** The money that pays one payment of the list; each transfer pays one payment only (`usati`). */
const trovaPagamento = (
  u: Uscita,
  scadeva: string | null,
  qe: DatiQE,
  usati: Set<string>,
  oggi: string,
): Pagamento[] => {
  const studio = qe.studio.map((b, i) => ({ ...b, id: `s${i}` }));
  const prendi = (
    lista: { id: string; data: string; importo: number }[],
    come: string,
  ) =>
    lista
      .filter((b) => !usati.has(b.id))
      .map((b) => {
        usati.add(b.id);
        return { data: b.data, importo: b.importo, come };
      });
  const allo = "bonifico allo studio";
  if (!u.data) {
    // not paid when due: the first transfer after that day with about the amount (penalty included)
    if (!scadeva) return [];
    return prendi(
      studio
        .filter(
          (b) =>
            b.data > scadeva &&
            b.data <= oggi &&
            b.importo >= u.importo * 0.9 &&
            b.importo <= u.importo * 1.2,
        )
        .slice(0, 1),
      allo,
    );
  }
  if (/IRAP/.test(u.cosa))
    return prendi(
      qe.f24_irap
        .map((x, i) => ({ ...x, id: `f${i}` }))
        .filter((x) => Math.abs(giorni(u.data!, x.data)) <= 30),
      "F24 della società",
    );
  if (INPS.test(u.cosa))
    return prendi(
      studio
        .filter(
          (b) =>
            b.tipo !== "imposte" &&
            Math.abs(giorni(u.data!, b.data)) <= 20 &&
            Math.abs(b.importo - u.importo) < 1,
        )
        .slice(0, 1),
      allo,
    );
  // balance and advances: the studio pays them in instalments from June to November
  const fino = /saldo/i.test(u.cosa) ? 160 : 20;
  return prendi(
    studio.filter(
      (b) =>
        b.tipo !== "inps" &&
        giorni(u.data!, b.data) >= -20 &&
        giorni(u.data!, b.data) <= fino,
    ),
    allo,
  );
};

const chiDi = (u: Uscita, soci: string[]): string =>
  u.socio == null
    ? /IRAP/.test(u.cosa)
      ? "la società"
      : "i due soci"
    : (soci[u.socio] ?? `socio ${u.socio + 1}`);

/** Every payment of the waterfall with its status, in date order (the ones without a date after June). */
export const scadenze = (
  uscite: Uscita[],
  qe: DatiQE,
  anno: number,
  oggi: string,
  soci: string[],
): Scadenza[] => {
  const usati = new Set<string>();
  return uscite.map((u, i) => {
    const scadeva = scadevaIl(u, anno);
    const pag = trovaPagamento(u, scadeva, qe, usati, oggi);
    const pagato = tondo(pag.reduce((s, p) => s + p.importo, 0));
    const ravv =
      !u.data && scadeva && pagato < u.importo - 1
        ? ravvedimento(u.importo, scadeva, oggi, INPS.test(u.cosa), qe.tassi)
        : null;
    const stato: StatoScadenza =
      pagato >= u.importo - 1
        ? "pagato"
        : pagato > 0
          ? "in parte"
          : !u.data
            ? "senza data"
            : u.data < oggi
              ? "in ritardo"
              : "da pagare";
    const calcolo: RigaCalcolo[] = [
      { voce: u.cosa, valore: u.importo },
      ...pag.map((p) => ({
        voce: `${p.come === "F24 della società" ? "F24 della società" : "Bonifico allo studio"} del ${dataIt(p.data)}`,
        valore: p.importo,
        segno: "-" as const,
      })),
      ...(pag.length
        ? [
            {
              voce: "Resta",
              valore: tondo(Math.max(u.importo - pagato, 0)),
              segno: "=" as const,
            },
          ]
        : []),
      ...(ravv
        ? [
            {
              voce: `Se si paga oggi: sanzione (${ravv.giorni} giorni)`,
              valore: ravv.sanzione,
            },
            ...(ravv.interessi
              ? [{ voce: "Interessi legali", valore: ravv.interessi }]
              : []),
          ]
        : []),
    ];
    const dove =
      u.dentro === "fuori"
        ? "Si paga dopo giugno, entro novembre: è nella cifra da mettere da parte."
        : u.dentro === "aggiunto"
          ? `Dell'anno ${anno + 1}, si paga entro giugno: è nella cifra da mettere da parte.`
          : 'È nel "resta da pagare" delle tasse dell\'anno e nella cifra da mettere da parte.';
    return {
      chiave: `${i}|${u.data ?? "senza"}|${u.cosa}`,
      data: u.data,
      scadeva,
      cosa: u.cosa,
      chi: chiDi(u, soci),
      importo: u.importo,
      stato,
      pagato,
      pagatoIl: pag.length ? pag[pag.length - 1].data : null,
      come: pag.length ? pag[0].come : (u.nota ?? ""),
      entroGiugno: u.entro_giugno,
      ravvedimento: ravv,
      spiega: {
        titolo: `${u.cosa}${u.data ? `, ${dataIt(u.data)}` : ""}`,
        cosa: `${u.data ? `Scade il ${dataIt(u.data)}.` : scadeva ? `Scadeva il ${dataIt(scadeva)} e non è stato pagato: si paga col ravvedimento appena compare l'F24.` : "Senza data."} ${dove}${ravv ? ` ${ravv.regola}: se si paga oggi sono ${euro(ravv.totale)} in più, non contati nella cascata.` : ""}${stato === "pagato" ? " Pagato: il bonifico o l'F24 è negli estratti conto." : ""}`,
        calcolo,
        fonte: `cascata delle tasse (F24 letti a mano e utile previsto); pagamenti: ${pag.length ? "estratto della banca (bonifici allo studio) e F24 della società dal cassetto fiscale" : "nessuno trovato"}${ravv ? "; tassi di legge verificati il " + dataIt(qe.tassi.verificati_il) : ""}`,
      },
    };
  });
};

const meseDopo = (m: string): string => {
  const [a, mm] = m.split("-").map(Number);
  return mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, "0")}`;
};

/** One bar per month from this month to June of the next year, the one without a date, then July to November. */
export const barreMesi = (
  righe: Scadenza[],
  anno: number,
  oggi: string,
): BarraMese[] => {
  const giugno = `${anno + 1}-06`;
  const date = righe.filter((r) => r.data).map((r) => r.data!.slice(0, 7));
  let m = [oggi.slice(0, 7), ...date].sort()[0];
  const out: BarraMese[] = [];
  const barra = (
    mese: string,
    tipo: BarraMese["tipo"],
    del: Scadenza[],
  ): BarraMese => ({
    mese,
    etichetta: mese === "senza" ? "?" : meseSolo(mese).slice(0, 3),
    importo: tondo(del.reduce((s, r) => s + r.importo, 0)),
    pagato: tondo(del.reduce((s, r) => s + Math.min(r.pagato, r.importo), 0)),
    tipo,
    righe: del,
  });
  for (; m <= giugno; m = meseDopo(m))
    out.push(
      barra(
        m,
        "entro",
        righe.filter((r) => r.data?.startsWith(m)),
      ),
    );
  out.push(
    barra(
      "senza",
      "senza",
      righe.filter((r) => !r.data),
    ),
  );
  for (m = `${anno + 1}-07`; m <= `${anno + 1}-11`; m = meseDopo(m))
    out.push(
      barra(
        m,
        "dopo",
        righe.filter((r) => r.data?.startsWith(m)),
      ),
    );
  return out;
};

/** Sum of the bars up to June with the one without a date: "Esce entro giugno" of the waterfall. */
export const sommaEntroGiugno = (barre: BarraMese[]): number =>
  tondo(
    barre.filter((b) => b.tipo !== "dopo").reduce((s, b) => s + b.importo, 0),
  );

export const spiegaBarraMese = (b: BarraMese, anno: number): Spiegazione => ({
  titolo:
    b.mese === "senza"
      ? "Pagamenti senza data"
      : `Esce a ${meseSolo(b.mese)} ${b.mese.slice(0, 4)}`,
  cosa:
    b.tipo === "dopo"
      ? `Si paga dopo giugno ${anno + 1}, entro novembre: è nella cifra da mettere da parte.`
      : b.mese === "senza"
        ? "Pagamenti dell'anno che non hanno ancora una data (il secondo acconto dei soci non pagato a novembre): sono nella cifra da mettere da parte, il ravvedimento è a parte."
        : `Le barre fino a giugno ${anno + 1}, con quella senza data, fanno insieme "Esce entro giugno" della cascata.`,
  calcolo: [
    ...b.righe.map(
      (r): RigaCalcolo => ({
        voce: `${r.cosa} (${r.chi})`,
        valore: r.importo,
        segno: "+",
      }),
    ),
    { voce: "Totale", valore: b.importo, segno: "=" },
    ...(b.pagato ? [{ voce: "di cui già pagato", valore: b.pagato }] : []),
  ],
  fonte: "cascata delle tasse; pagamenti dagli estratti conto e dagli F24",
});

/** "Tutte le scadenze, anche quelle pagate": what is already paid this year and every payment of the list. */
export const elencoScadenze = (
  righe: Scadenza[],
  qe: DatiQE,
  anno: number,
  soci: string[],
): Elenco => {
  // 4 columns, date and description together in the first one (it wraps): the list must read on the phone
  const giaPagati = qe.pagati.map((p) => [
    `${p.data ? dataIt(p.data) : (p.periodo ?? "")} ${p.cosa} (${p.come})`,
    p.socio == null ? "la società" : (soci[p.socio] ?? ""),
    p.importo,
    p.stima ? "pagato (stima)" : "pagato",
  ]);
  const tutte = righe.map((r) => [
    `${
      r.data
        ? dataIt(r.data)
        : r.scadeva
          ? `Senza data (scadeva il ${dataIt(r.scadeva)})`
          : "Senza data"
    } ${r.cosa}${
      r.ravvedimento
        ? `, col ravvedimento oggi ${euro(r.ravvedimento.totale)} in più`
        : r.pagatoIl
          ? `, ${r.come} del ${dataIt(r.pagatoIl)}`
          : r.entroGiugno
            ? ""
            : ", dopo giugno"
    }`,
    r.chi,
    r.importo,
    r.stato === "in parte" ? `in parte, ${euro(r.pagato)}` : r.stato,
  ]);
  const totale = tondo(
    qe.pagati.reduce((s, p) => s + p.importo, 0) +
      righe.reduce((s, r) => s + r.importo, 0),
  );
  return {
    titolo: `Tasse ${anno}: tutte le scadenze`,
    colonne: ["Scadenza", "Chi", "Importo", "Stato"],
    righe: [...giaPagati, ...tutte],
    totale: ["Totale", "", totale, ""],
    nota: `Prima le cose già pagate per le tasse ${anno} (le stesse che la cascata toglie), poi i pagamenti che restano fino a novembre ${anno + 1}.`,
  };
};
