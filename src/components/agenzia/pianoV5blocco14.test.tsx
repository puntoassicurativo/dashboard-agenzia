/** Tests of the improvement plan v5 (05/12/2026), block 14: "Quando escono". Invented data only. */
import { describe, expect, it } from "vitest";

import type { Cascata, Uscita } from "./cascata";
import fixture from "./cascataPython.fixture.json";
import {
  barreMesi,
  type DatiQE,
  elencoScadenze,
  ravvedimento,
  scadenze,
  sommaEntroGiugno,
  type TassiQE,
} from "./scadenzeTasse";

const TASSI: TassiQE = {
  interesse_legale: [
    { dal: "2025-01-01", tasso: 0.02 },
    { dal: "2026-01-01", tasso: 0.016 },
  ],
  imposte_sanzione: 0.25,
  imposte_sanzione_90: 0.125,
  inps_sanzione_annua: 0.0815,
  inps_ravvedimento_annuo: 0.0265,
  inps_giorni_ravvedimento: 120,
  verificati_il: "2026-12-05",
};

const QE = (extra: Partial<DatiQE> = {}): DatiQE => ({
  pagati: [
    {
      data: "2030-05-16",
      socio: 0,
      cosa: "INPS fissi 2030",
      importo: 1000,
      come: "F24 pagato dallo studio",
      stima: false,
      voce: "inps_pagati",
    },
  ],
  studio: [],
  f24_irap: [],
  tassi: TASSI,
  fonti: "fonti inventate",
  f24_letti: true,
  calcolato_il: "2030-12-05",
  ...extra,
});

const U = (
  data: string | null,
  cosa: string,
  importo: number,
  entro = true,
  socio: number | null = null,
): Uscita => ({
  data,
  socio,
  cosa,
  importo,
  nota: data ? null : "col ravvedimento",
  entro_giugno: entro,
  dentro: entro ? "resta" : "fuori",
});

const USCITE: Uscita[] = [
  U(
    null,
    "2o acconto 2030 (INPS sul reddito), non pagato a novembre",
    6000,
    true,
    0,
  ),
  U("2031-02-16", "INPS fissi, 4a rata 2030 dei due soci", 2000),
  U("2031-05-16", "INPS fissi, 1a rata 2031 dei due soci", 2000),
  U("2031-06-30", "Saldo 2030 e 1° acconto 2031 dei soci", 40000),
  U(
    "2031-07-30",
    "IRAP 2030 (saldo e 2° acconto) e 1° acconto IRAP 2031",
    5000,
    false,
  ),
  U("2031-11-30", "2° acconto 2031 dei soci", 20000, false),
];
const SOCI = ["Socio Uno", "Socio Due"];

describe("ravvedimento, the rules of the law", () => {
  it("INPS within 120 days: only the ECB rate, day by day; later the full civil penalty", () => {
    const r = ravvedimento(9000, "2030-11-30", "2030-12-05", true, TASSI);
    expect([r.giorni, r.sanzione, r.interessi]).toEqual([
      5,
      Math.round(((9000 * 0.0265 * 5) / 365) * 100) / 100,
      0,
    ]);
    const tardi = ravvedimento(9000, "2030-11-30", "2031-06-30", true, TASSI);
    expect(tardi.sanzione).toBe(
      Math.round(((9000 * 0.0815 * 212) / 365) * 100) / 100,
    );
  });

  it("taxes: 1/15 a day for 14 days, then 1/10, 1/9 and 1/8 of the penalty, plus the legal interest", () => {
    const q = (g: string) => ravvedimento(1000, "2026-11-30", g, false, TASSI);
    expect(q("2026-12-10").sanzione).toBe(8.33);
    expect(q("2026-12-10").interessi).toBe(0.44);
    expect(q("2026-12-30").sanzione).toBe(12.5);
    expect(q("2027-01-29").sanzione).toBe(13.89);
    expect(q("2027-06-18").sanzione).toBe(31.25);
    expect(q("2026-11-30").totale).toBe(0);
  });

  it("legal interest at the rate of each year", () => {
    const r = ravvedimento(10000, "2025-12-21", "2026-01-10", false, TASSI);
    // 10 days at 2% in 2025, 10 days at 1,6% in 2026
    expect(r.interessi).toBe(
      Math.round(
        ((10000 * 0.02 * 10) / 365 + (10000 * 0.016 * 10) / 365) * 100,
      ) / 100,
    );
  });
});

describe("Quando escono", () => {
  it("the bars up to June, the one without a date included, are the waterfall's 'Esce entro giugno'", () => {
    for (const c of fixture.casi) {
      const cas = c.risultato as unknown as Cascata;
      const righe = scadenze(cas.uscite, QE(), c.anno, `${c.anno}-12-05`, SOCI);
      const barre = barreMesi(righe, c.anno, `${c.anno}-12-05`);
      expect(sommaEntroGiugno(barre)).toBeCloseTo(cas.esce_entro_giugno, 2);
      expect(barre.map((b) => b.etichetta)).toEqual([
        "dic",
        "gen",
        "feb",
        "mar",
        "apr",
        "mag",
        "giu",
        "?",
        "lug",
        "ago",
        "set",
        "ott",
        "nov",
      ]);
    }
  });

  it("statuses: without a date with its ravvedimento, paid by the transfer to the studio, late, after June", () => {
    const qe = QE({
      studio: [
        { data: "2031-02-14", importo: 2000, tipo: "inps" },
        { data: "2031-07-16", importo: 15000, tipo: "imposte" },
      ],
      f24_irap: [
        { data: "2031-07-30", codice: "3800", anno: "2030", importo: 5000 },
      ],
    });
    const r = scadenze(USCITE, qe, 2030, "2031-08-01", SOCI);
    expect(r.map((x) => x.stato)).toEqual([
      "senza data",
      "pagato",
      "in ritardo",
      "in parte",
      "pagato",
      "da pagare",
    ]);
    expect(r[0].chi).toBe("Socio Uno");
    expect(r[0].scadeva).toBe("2030-11-30");
    expect(r[0].ravvedimento?.regola).toContain("INPS oltre 120 giorni");
    expect(r[3].pagato).toBe(15000);
    expect(r[4].chi).toBe("la società");
    expect(r[1].pagatoIl).toBe("2031-02-14");
    // one transfer pays one payment: the 2.000 of February does not pay May too
    expect(r[2].pagato).toBe(0);
  });

  it("the complete list starts with what is already paid and totals everything", () => {
    const qe = QE();
    const r = scadenze(USCITE, qe, 2030, "2030-12-05", SOCI);
    const e = elencoScadenze(r, qe, 2030, SOCI);
    expect(e.righe.length).toBe(1 + USCITE.length);
    expect(e.righe[0][3]).toBe("pagato");
    expect(e.righe[0][0]).toBe(
      "16/05/2030 INPS fissi 2030 (F24 pagato dallo studio)",
    );
    expect(e.totale?.[2]).toBe(
      1000 + 6000 + 2000 + 2000 + 40000 + 5000 + 20000,
    );
  });
});
