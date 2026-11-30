import { afterEach, describe, expect, it } from "vitest";

import { conto, impostaNomi, nomi, NOMI_NEUTRI } from "./nomi";
import { spiegaCella } from "./TasseAnno";

// Invented names: the real ones live only in the private code of the morning run.
afterEach(() => {
  impostaNomi(null);
});

describe("private names of the agency", () => {
  it("uses neutral labels until the run's names are loaded", () => {
    expect(nomi()).toEqual(NOMI_NEUTRI);
    expect(conto.premi()).toBe("conto premi P1");
  });

  it("puts the run's names over the neutral ones, keeping the missing labels neutral", () => {
    impostaNomi({ soci: ["Anna", "Bruno"], conto_gest: "999" });
    expect(nomi().soci).toEqual(["Anna", "Bruno"]);
    expect(conto.gest()).toBe("conto gestionale 999");
    expect(nomi().banca_b).toBe(NOMI_NEUTRI.banca_b);
  });

  it("goes back to the neutral labels when the row cannot be read", () => {
    impostaNomi({ titolo: "Agenzia Inventata" });
    impostaNomi(null);
    expect(nomi().titolo).toBe(NOMI_NEUTRI.titolo);
  });

  it("titles a partner's taxes with the name of the run", () => {
    impostaNomi({ soci: ["Anna", "Bruno"] });
    const t = {
      utile_fiscale: 200,
      socio1: 50,
      socio2: 50,
      irap: 8,
      totale: 108,
      ritenute: 0,
      inps_pagati: 0,
      resta: 108,
    };
    const s = spiegaCella(
      "socio2",
      "fino_a_oggi",
      t,
      {} as never,
      { anno: "2030" } as never,
      "da gennaio",
    );
    expect(s.titolo).toMatch(/^Tasse di Bruno/);
  });
});
