import { describe, expect, it } from "vitest";

import {
  erroreModulo,
  fiscaleAggiornato,
  ricalcola,
  type RigaCostoPrevisto,
  type VoceGiro,
} from "./calcoloCostiPrevisti";
import { roundLikeAgent, taxesLikeAgent } from "./tasse";

// Expected values computed with the agent (fiscale.tasse + tasse_da_parte.righe_tasse) on invented profits:
// [profit, first partner, second partner, IRAP, total]
const DAL_GIRO: [number, number, number, number, number][] = [
  [0, 0, 0, 0, 0],
  [-5000, 0, 0, 0, 0],
  [2875, 628.73, 628.73, 112.12, 1369.58],
  [36432.98, 7967.46, 7967.45, 1420.89, 17355.8],
  [143375, 34382.07, 34382.07, 5591.62, 74355.76],
  [120000, 27973.76, 27973.76, 4680, 60627.52],
  [200000.5, 51041.75, 51041.74, 7800.02, 109883.51],
  [300785.34, 80693.45, 80693.46, 11730.63, 173117.54],
];

const riga = (r: Partial<RigaCostoPrevisto>): RigaCostoPrevisto => ({
  id: "x",
  anno: 2030,
  voce: "Prova",
  importo: 1000,
  mese: null,
  cerca: null,
  pagato_a_mano: null,
  nota: null,
  chi: null,
  quando: "2030-11-30T10:00:00Z",
  annullata: false,
  ...r,
});

const RIGHE = [
  riga({ id: "a", voce: "Fattura", importo: 40000, cerca: "rossi" }),
  riga({ id: "b", voce: "Auto", importo: 25000, pagato_a_mano: 5000 }),
];
const GIRO: VoceGiro[] = [
  {
    id: "a",
    voce: "Fattura",
    importo: 40000,
    cerca: "ROSSI",
    pagato_banca: 12000,
    pagato: 12000,
    resta: 28000,
  },
];
const BASE = {
  utileSenzaPrevisti: 250000,
  ritenute: 6000,
  inpsPagati: 0,
  mesiAlSaldo: 7,
};

describe("taxes like the morning run", () => {
  it("rounds the exact half cent to the even cent, like Python", () => {
    expect(roundLikeAgent(5591.625)).toBe(5591.62);
    expect(roundLikeAgent(112.125)).toBe(112.12);
    expect(roundLikeAgent(0.375)).toBe(0.38);
    expect(roundLikeAgent(-0.375)).toBe(-0.38);
    expect(roundLikeAgent(1.005)).toBe(1); // 1.005 is 1.00499... in binary
  });

  it("gives the agent's taxes to the cent, odd cent to the second partner", () => {
    for (const [utile, primo, secondo, irap, totale] of DAL_GIRO) {
      const t = taxesLikeAgent(utile);
      expect([t.firstPartner, t.secondPartner, t.irap, t.total]).toEqual([
        primo,
        secondo,
        irap,
        totale,
      ]);
    }
  });
});

describe("expected costs recomputed on the page", () => {
  it("with the rows the run saw, gives the run's figures", () => {
    const r = ricalcola(RIGHE, GIRO, BASE);
    // same scenario computed with the agent: still to pay 48.000, profit 202.000
    expect(r.totaleResta).toBe(48000);
    expect(r.utile).toBe(202000);
    expect([
      r.tasse.firstPartner,
      r.tasse.secondPartner,
      r.tasse.irap,
      r.tasse.total,
    ]).toEqual([51630.02, 51630.01, 7878, 111138.03]);
    expect(r.restaDaPagare).toBe(105138.03);
    expect(r.daParteAlMese).toBe(15019.72);
  });

  it("a 10.000 cost lowers the profit by 10.000 and the taxes follow the formula", () => {
    const prima = ricalcola(RIGHE, GIRO, BASE);
    const dopo = ricalcola(
      [...RIGHE, riga({ id: "c", voce: "Nuova", importo: 10000 })],
      GIRO,
      BASE,
    );
    expect(roundLikeAgent(prima.utile - dopo.utile)).toBe(10000);
    expect(dopo.tasse).toEqual(taxesLikeAgent(prima.utile - 10000));
  });

  it("a cancelled cost counts nothing", () => {
    const r = ricalcola(
      [...RIGHE, riga({ id: "c", importo: 10000, annullata: true })],
      GIRO,
      BASE,
    );
    expect(r.utile).toBe(202000);
    expect(r.voci.map((v) => v.riga.id)).toEqual(["a", "b"]);
  });

  it("still to pay never goes below zero", () => {
    const r = ricalcola(
      [riga({ importo: 1000, pagato_a_mano: 1500 })],
      [],
      BASE,
    );
    expect(r.voci[0].resta).toBe(0);
    expect(r.utile).toBe(250000);
  });

  it("uses the bank part only while the payee text is the one the run searched", () => {
    const cambiato = ricalcola(
      [riga({ id: "a", importo: 40000, cerca: "bianchi" })],
      GIRO,
      BASE,
    );
    expect(cambiato.voci[0].pagatoBanca).toBe(0);
    expect(cambiato.voci[0].bancaDaAggiornare).toBe(true);
    const nuova = ricalcola([riga({ id: "n", cerca: "verdi" })], GIRO, BASE);
    expect(nuova.voci[0].bancaDaAggiornare).toBe(true);
    const uguale = ricalcola(RIGHE, GIRO, BASE);
    expect(uguale.voci[0].bancaDaAggiornare).toBe(false);
  });

  it("no rows: the profit is the projection without expected costs", () => {
    const r = ricalcola([], [], BASE);
    expect([r.voci.length, r.totaleResta, r.utile]).toEqual([0, 0, 250000]);
  });
});

describe("form checks", () => {
  const ok = {
    voce: "Fattura",
    importo: 100,
    mese: null,
    cerca: "",
    pagatoAMano: null,
    nota: "",
  };
  it("accepts a complete row", () => {
    expect(erroreModulo(ok)).toBeNull();
  });
  it("explains what is missing or wrong", () => {
    expect(erroreModulo({ ...ok, voce: " " })).toMatch(/voce/);
    expect(erroreModulo({ ...ok, importo: null })).toMatch(/importo/);
    expect(erroreModulo({ ...ok, importo: 0 })).toMatch(/importo/);
    expect(erroreModulo({ ...ok, cerca: "a" })).toMatch(/nome in banca/);
    expect(erroreModulo({ ...ok, pagatoAMano: -1 })).toMatch(/negativo/);
    expect(erroreModulo({ ...ok, nota: "x".repeat(301) })).toMatch(/nota/);
  });
});

describe("Cruscotto moved at once by the expected costs (proposal 7)", () => {
  const FISCALE = {
    proiezione: { utile_fiscale: 250000 },
    obiettivo: 175000,
    soglia: 175000,
    costi_previsti: {
      totale: 99999,
      voci: [{ ...GIRO[0], fonte: "estratti conto" }],
    },
    utile_fiscale_con_previsti: 1,
    sopra_obiettivo: 1,
  };

  it("recomputes the profit with expected costs like the agent: projection minus what is still to pay", () => {
    const f = fiscaleAggiornato(FISCALE, RIGHE);
    // a: 40000 - 12000 paid in the bank = 28000; b: 25000 - 5000 by hand = 20000
    expect(f.costi_previsti?.totale).toBe(48000);
    expect(f.utile_fiscale_con_previsti).toBe(202000);
    expect(f.sopra_obiettivo).toBe(27000);
    expect(f.costi_previsti?.voci.map((v) => v.fonte)).toEqual([
      "estratti conto",
      "costo previsto scritto dai soci nella pagina Tasse",
    ]);
  });

  it("drops a cost removed in Tasse at once", () => {
    const f = fiscaleAggiornato(FISCALE, [RIGHE[0]]);
    expect(f.utile_fiscale_con_previsti).toBe(222000);
  });

  it("keeps the morning figures while the table is loading", () => {
    expect(fiscaleAggiornato(FISCALE, undefined)).toBe(FISCALE);
  });
});
