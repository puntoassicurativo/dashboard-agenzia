import { describe, expect, it } from "vitest";

import {
  contoPeriodo,
  motiviTolte,
  percento,
  periodoRinnovi,
  punti,
  puntiRinnovi,
  type RinnoviInfo,
  type RinnoviMese,
  spiegaRinnovi,
  tasso,
} from "./rinnovi";

// Invented counts: real agency figures never go into the repository.
const mese = (
  auto: [number, number, number, Record<string, number>?],
  re: [number, number, number, Record<string, number>?],
): RinnoviMese => ({
  auto: {
    scadenza: auto[0],
    rinnovate: auto[1],
    tolte: auto[2],
    motivi: auto[3] ?? {},
  },
  re: { scadenza: re[0], rinnovate: re[1], tolte: re[2], motivi: re[3] ?? {} },
});

const dati: Record<string, RinnoviMese> = {
  "2029-01": mese([100, 80, 0], [50, 45, 0]),
  "2029-02": mese([100, 70, 0], [50, 40, 0]),
  "2030-01": mese([100, 81, 1, { "veicolo venduto": 1 }], [40, 36, 0]),
  "2030-02": mese([110, 88, 2, { "veicolo venduto": 2 }], [60, 54, 0]),
};
const info: RinnoviInfo = {
  fino_a: "2030-02",
  dati_al: "2030-04-20",
  giorni_chiusura: 60,
  finestra_giorni: 200,
  riferimento: "Riferimento di mercato, solo come informazione.",
  fonte: "BO.",
};

describe("renewal rate", () => {
  it("divides the renewed by those falling due minus the removed ones", () => {
    expect(tasso({ scadenza: 100, rinnovate: 81, tolte: 1, motivi: {} })).toBe(
      (81 / 99) * 100,
    );
    expect(tasso({ scadenza: 0, rinnovate: 0, tolte: 0, motivi: {} })).toBe(
      null,
    );
  });

  it("adds auto and RE month by month for the period from January", () => {
    const p = periodoRinnovi("anno", "2030-04", "2030-02");
    expect(p?.mesi).toEqual(["2030-01", "2030-02"]);
    expect(p?.mesiAp).toEqual(["2029-01", "2029-02"]);
    expect(p?.testo).toBe("gennaio-febbraio 2030");
    const c = contoPeriodo(dati, p!.mesi, "insieme");
    expect(c).toEqual({
      scadenza: 310,
      rinnovate: 259,
      tolte: 3,
      motivi: { "veicolo venduto": 3 },
    });
    expect(percento(tasso(c))).toBe("84,4%");
    expect(percento(tasso(contoPeriodo(dati, p!.mesiAp, "insieme")))).toBe(
      "78,3%",
    );
  });

  it("falls back to the last closed month when the picked month is not closed by BO yet", () => {
    const p = periodoRinnovi("mese", "2030-04", "2030-02");
    expect(p).toMatchObject({ mesi: ["2030-02"], ripiego: true });
    expect(periodoRinnovi("mese", "2030-01", "2030-02")).toMatchObject({
      mesi: ["2030-01"],
      mesiAp: ["2029-01"],
      ripiego: false,
    });
  });

  it("shows nothing without a closed month", () => {
    expect(periodoRinnovi("anno", "2030-04", null)).toBe(null);
  });

  it("writes the difference in percentage points with its sign", () => {
    expect(punti(0.06)).toBe("+0,1 punti");
    expect(punti(-2.34)).toBe("-2,3 punti");
  });
});

describe("explanation of the renewal rate", () => {
  const p = periodoRinnovi("anno", "2030-04", "2030-02")!;
  const s = spiegaRinnovi(dati, info, p, "auto");

  it("walks the calculation from the policies falling due to the rate", () => {
    expect(s.calcolo?.map((r) => [r.voce, r.valore])).toEqual([
      ["Polizze in scadenza", "210"],
      ["Tolte: veicolo venduto", "3"],
      ["Base del tasso", "207"],
      ["Rinnovate (titolo incassato)", "169"],
      ["Tasso = rinnovate : base", "81,6%"],
    ]);
  });

  it("lists every month with last year next to it, and the total is the number", () => {
    expect(s.elenco?.colonne).toEqual([
      "Mese",
      "In scadenza",
      "Tolte",
      "Rinnovate",
      "Tasso",
      "Anno prima",
    ]);
    expect(s.elenco?.righe).toEqual([
      ["gennaio 2030", "100", "1", "81", "81,8%", "80,0%"],
      ["febbraio 2030", "110", "2", "88", "81,5%", "70,0%"],
    ]);
    expect(s.elenco?.totale?.[4]).toBe("81,6%");
  });

  it("keeps the market reference as information in the text", () => {
    expect(String(s.cosa)).toContain("solo come informazione");
  });

  it("drops the last-year column in last year's own explanation", () => {
    const ap = spiegaRinnovi(dati, info, p, "re", true);
    expect(ap.elenco?.colonne).not.toContain("Anno prima");
    expect(ap.titolo).toBe(
      "Tasso di rinnovo rami elementari, gennaio-febbraio 2029",
    );
  });
});

describe("bars and removals", () => {
  it("gives one pair of bars per month up to the last closed one", () => {
    const p = periodoRinnovi("mese", "2030-01", "2030-02")!;
    const b = puntiRinnovi(dati, p, "2030-02");
    expect(b.map((x) => x.mese)).toEqual(["2030-01", "2030-02"]);
    expect(b[1].ap).toBeCloseTo((110 / 150) * 100);
  });

  it("sums the removals by reason for auto and RE", () => {
    expect(motiviTolte(dati, ["2030-01", "2030-02"])).toEqual([
      { motivo: "veicolo venduto", auto: 3, re: 0 },
    ]);
  });
});
