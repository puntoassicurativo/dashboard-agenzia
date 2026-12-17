/**
 * Cruscotto explanations: incassi from January, by line and month, and the portfolio mix (split out of spiegaCruscotto.ts on 30/11/2026, plan step 9, review R060).
 * Pure functions: the tests check that every list adds up to the number on the page.
 */
import type { MeseRiepilogo } from "./MeseCruscotto";
import { numero, tondo } from "./formato";
import type { Cella, RigaCalcolo, Spiegazione } from "./Spiega";
import {
  periodoAnnoPrima,
  BO,
  dataBreve,
  pct,
  periodoMese,
} from "./spiegaBase";

interface Parte {
  dal: string;
  al: string;
  auto: number;
  re: number;
  ic: number;
  na302_auto?: number;
  na302_re?: number;
}
export interface Incassi {
  auto: number;
  re: number;
  totale: number;
  auto_ap: number;
  re_ap: number;
  totale_ap: number;
  cresc_auto: number | null;
  cresc_re: number | null;
  cresc_totale: number | null;
  fino_a_mese_chiuso?: string | null;
  /** 22/11/2026: the two parts of the figure (closed months from the company report, then the titles). */
  parti?: {
    chiusi: Parte | null;
    chiusi_ap: Parte | null;
    dopo: Parte | null;
    dopo_ap: Parte | null;
  };
}

const intervallo = (p: Parte): string =>
  `${dataBreve(p.dal)}-${dataBreve(p.al)}`;

const righeParti = (
  chiusi: Parte | null,
  dopo: Parte | null,
  etichetta: string,
  auto: number,
  re: number,
): Cella[][] => {
  const out: Cella[][] = [];
  if (chiusi) {
    out.push([
      `${etichetta}, ${intervallo(chiusi)}: report NA302 della compagnia (mesi chiusi)`,
      chiusi.na302_auto ?? chiusi.auto,
      chiusi.na302_re ?? chiusi.re,
      tondo(
        (chiusi.na302_auto ?? chiusi.auto) + (chiusi.na302_re ?? chiusi.re),
      ),
    ]);
    out.push([
      "infortuni del conducente: dall'auto al RE, come fa Vittoria",
      -chiusi.ic,
      chiusi.ic,
      0,
    ]);
  }
  if (dopo)
    out.push([
      `${etichetta}, ${intervallo(dopo)}: titoli incassati (NA013), infortuni del conducente già nel RE`,
      dopo.auto,
      dopo.re,
      tondo(dopo.auto + dopo.re),
    ]);
  out.push([`= ${etichetta}`, auto, re, tondo(auto + re)]);
  return out;
};

export const spiegaIncassi = (
  inc: Incassi,
  annoDati: number,
  datiAl: string,
): Spiegazione => {
  const p = inc.parti;
  const calcolo: RigaCalcolo[] = p
    ? [
        ...(p.chiusi
          ? [
              {
                voce: `Auto ${intervallo(p.chiusi)} (compagnia)`,
                valore: p.chiusi.auto,
                segno: "+" as const,
              },
            ]
          : []),
        ...(p.dopo
          ? [
              {
                voce: `Auto ${intervallo(p.dopo)} (titoli)`,
                valore: p.dopo.auto,
                segno: "+" as const,
              },
            ]
          : []),
        ...(p.chiusi
          ? [
              {
                voce: `RE ${intervallo(p.chiusi)} (compagnia)`,
                valore: p.chiusi.re,
                segno: "+" as const,
              },
            ]
          : []),
        ...(p.dopo
          ? [
              {
                voce: `RE ${intervallo(p.dopo)} (titoli)`,
                valore: p.dopo.re,
                segno: "+" as const,
              },
            ]
          : []),
        {
          voce: "Incassi netti auto + RE da gennaio",
          valore: inc.totale,
          segno: "=",
        },
      ]
    : [
        { voce: "Auto", valore: inc.auto, segno: "+" },
        { voce: "Rami elementari", valore: inc.re, segno: "+" },
        {
          voce: "Incassi netti auto + RE da gennaio",
          valore: inc.totale,
          segno: "=",
        },
      ];
  return {
    titolo: `Incassi netti auto + RE da inizio ${annoDati}`,
    cosa: `Premi NETTI (senza le tasse) dei titoli incassati da tutta l'agenzia 346, compresi subagenti e broker, dal 1 gennaio al ${dataBreve(datiAl)}. Solo auto e rami elementari, come li conta Vittoria (gli infortuni del conducente stanno nel RE, i Trasporti fuori): la Vita non c'è, ha il suo riquadro. I mesi chiusi vengono dal report della compagnia, il mese in corso dai titoli incassati.`,
    calcolo,
    fonte: `${BO}: NA302 per i mesi chiusi, NA013 per il mese in corso`,
    elenco: p
      ? {
          titolo: `Incassi da gennaio ${annoDati} e ${annoDati - 1}`,
          colonne: ["Parte", "Auto", "RE", "Totale"],
          righe: [
            ...righeParti(p.chiusi, p.dopo, String(annoDati), inc.auto, inc.re),
            ...righeParti(
              p.chiusi_ap,
              p.dopo_ap,
              `${annoDati - 1}, stesso periodo`,
              inc.auto_ap,
              inc.re_ap,
            ),
          ],
          nota: "Le righe con = sono i totali del riquadro.",
        }
      : undefined,
  };
};

/** One line of the incassi (auto or RE): the closed months from the company plus the titles since, = the line (R016d). */
export const spiegaIncassiRamo = (
  inc: Incassi,
  ramo: "auto" | "re",
  annoDati: number,
  datiAl: string,
): Spiegazione => {
  const p = inc.parti;
  const nome = ramo === "auto" ? "Auto" : "Rami elementari";
  const calcolo: RigaCalcolo[] = [
    ...(p?.chiusi
      ? [
          {
            voce: `${intervallo(p.chiusi)} (compagnia)`,
            valore: p.chiusi[ramo],
          },
        ]
      : []),
    ...(p?.dopo
      ? [
          {
            voce: `${intervallo(p.dopo)} (titoli)`,
            valore: p.dopo[ramo],
            segno: p.chiusi ? ("+" as const) : undefined,
          },
        ]
      : []),
    { voce: `${nome} da gennaio`, valore: inc[ramo], segno: "=" },
  ];
  return {
    titolo: `${nome}: incassi da inizio ${annoDati}`,
    cosa: `Premi ${ramo === "auto" ? "auto" : "dei rami elementari"} incassati da tutta l'agenzia dal 1 gennaio al ${dataBreve(datiAl)}, come li conta Vittoria (${ramo === "auto" ? "senza gli infortuni del conducente, che vanno nel RE" : "con gli infortuni del conducente delle polizze auto"}).`,
    calcolo,
    fonte: `${BO}: NA302 per i mesi chiusi, NA013 per il mese in corso`,
  };
};

export const spiegaCrescita = (
  nome: string,
  ac: number,
  ap: number,
  cresc: number | null,
  annoDati: number,
): Spiegazione => ({
  titolo: `${nome}: crescita sul ${annoDati - 1}`,
  cosa: `Incassi ${nome.toLowerCase()} da gennaio contro lo stesso periodo dell'anno prima.`,
  calcolo: [
    { voce: `${nome} ${annoDati}`, valore: ac },
    { voce: `${nome} ${annoDati - 1}`, valore: ap, segno: "-" },
    { voce: "Differenza", valore: tondo(ac - ap), segno: "=" },
    {
      voce: `Diviso ${nome.toLowerCase()} ${annoDati - 1}`,
      valore: pct(cresc),
    },
  ],
  fonte: `${BO}: NA302 per i mesi chiusi, NA013 per il mese in corso`,
});

export const spiegaIncassiMese = (
  m: MeseRiepilogo,
  ramo: "auto" | "re",
): Spiegazione => {
  const ac = ramo === "auto" ? m.incassi_auto : m.incassi_re;
  const ap = ramo === "auto" ? m.incassi_auto_ap : m.incassi_re_ap;
  const nome = ramo === "auto" ? "Incassi auto" : "Incassi RE";
  return {
    titolo: `${nome} ${periodoMese(m)}`,
    cosa: `Premi dei titoli incassati nel mese da tutta l'agenzia 346, come li conta Vittoria: ${ramo === "auto" ? "senza gli infortuni del conducente, che vanno nel RE" : "con gli infortuni del conducente delle polizze auto"}.`,
    calcolo: [
      { voce: periodoMese(m), valore: ac },
      { voce: periodoAnnoPrima(m), valore: ap, segno: "-" },
      { voce: "Differenza", valore: tondo(ac - ap), segno: "=" },
    ],
    fonte: `${BO}, report NA013 (titoli incassati), per data del giornale di cassa`,
  };
};

/** Auto plus RE of one month, against the same period of the year before (Cruscotto in "Mese", 25/11/2026). */
export const spiegaIncassiMeseTot = (m: MeseRiepilogo): Spiegazione => {
  const ac = tondo(m.incassi_auto + m.incassi_re);
  const ap = tondo(m.incassi_auto_ap + m.incassi_re_ap);
  return {
    titolo: `Incassi netti auto + RE ${periodoMese(m)}`,
    cosa: "Premi netti (senza le tasse) dei titoli incassati nel mese da tutta l'agenzia 346, compresi subagenti e broker, auto più RE come li conta Vittoria, senza la Vita: gli infortuni del conducente delle polizze auto stanno nel RE, i Trasporti sono fuori.",
    calcolo: [
      { voce: "Auto", valore: m.incassi_auto },
      { voce: "RE", valore: m.incassi_re, segno: "+" },
      { voce: periodoMese(m), valore: ac, segno: "=" },
      {
        voce: `${periodoAnnoPrima(m)} (auto ${numero(m.incassi_auto_ap, 2)} + RE ${numero(m.incassi_re_ap, 2)})`,
        valore: ap,
      },
      { voce: "Differenza", valore: tondo(ac - ap) },
    ],
    fonte: `${BO}, report NA013 (titoli incassati), per data del giornale di cassa`,
  };
};

/** Shares of the portfolio on the premiums collected: auto, RE, Vita with protection (25/11/2026). */
export interface PartiMix {
  auto: number;
  re: number;
  vita: number;
}
export const quota = (v: number, tot: number): number | null =>
  tot > 0 ? (v / tot) * 100 : null;
export const quotaTesto = (v: number | null): string =>
  v == null
    ? "n.d."
    : `${v.toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

export const spiegaMix = (
  periodo: string,
  a: PartiMix,
  b: PartiMix,
  annoDati: number,
  fonteRami: string,
): Spiegazione => {
  const ta = tondo(a.auto + a.re + a.vita);
  const tb = tondo(b.auto + b.re + b.vita);
  const q = (v: number, t: number) => quotaTesto(quota(v, t));
  return {
    titolo: `Mix del portafoglio ${periodo}`,
    cosa: "Quanto pesa ogni ramo sugli incassi: auto, RE e Vita con la protezione. L'obiettivo dell'agenzia è far scendere il peso dell'auto.",
    calcolo: [
      { voce: `Auto (${q(a.auto, ta)})`, valore: a.auto },
      { voce: `RE (${q(a.re, ta)})`, valore: a.re, segno: "+" },
      {
        voce: `Vita e protezione (${q(a.vita, ta)})`,
        valore: a.vita,
        segno: "+",
      },
      { voce: "Incassi", valore: ta, segno: "=" },
    ],
    fonte: `${BO}: auto e RE da ${fonteRami}, Vita e protezione da NA016`,
    elenco: {
      titolo: `Mix del portafoglio ${periodo}, ${annoDati} contro ${annoDati - 1}`,
      colonne: [
        "Ramo",
        String(annoDati),
        "Quota",
        String(annoDati - 1),
        "Quota",
      ],
      righe: [
        ["Auto", a.auto, q(a.auto, ta), b.auto, q(b.auto, tb)],
        ["RE", a.re, q(a.re, ta), b.re, q(b.re, tb)],
        ["Vita e protezione", a.vita, q(a.vita, ta), b.vita, q(b.vita, tb)],
      ],
      totale: [
        "Totale",
        ta,
        ta > 0 ? "100%" : "n.d.",
        tb,
        tb > 0 ? "100%" : "n.d.",
      ],
    },
  };
};
