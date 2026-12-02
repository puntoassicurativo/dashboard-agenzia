import { describe, expect, it } from "vitest";

import type { RigaCalcolo } from "./Spiega";
import { spiegaBroker } from "./spiegaSchede";
import { type ColonnaSimula, spiegaSimula } from "./spiegaSimula";
import { splitTaxes } from "./tasse";

// Invented figures: real agency numbers never go into the repository.
/** Applies the signs of the calculation rows (number rows only) up to the "=" row. */
const somma = (righe: RigaCalcolo[]): number =>
  righe
    .filter((r) => r.segno !== "=" && typeof r.valore === "number")
    .reduce(
      (s, r) => (r.segno === "-" ? s - Number(r.valore) : s + Number(r.valore)),
      0,
    );

const tondo = (v: number) => Math.round(v * 100) / 100;

describe("explanations of Simula tasse (plan step 9)", () => {
  const split = splitTaxes(100000, 50, 4000);
  const c: ColonnaSimula = {
    utile: 100000,
    split,
    diChiFattura: 1500,
    totale: tondo(split.total + 1500),
  };
  const soci = ["Socio A", "Socio B"];

  it("the total adds the company, the two partners and who invoices the SNC", () => {
    const s = spiegaSimula("totale", "I tuoi numeri", c, true, soci);
    const r = s.calcolo ?? [];
    expect(r.at(-1)).toEqual({
      voce: "Imposte totali",
      valore: c.totale,
      segno: "=",
    });
    expect(tondo(somma(r))).toBe(c.totale);
  });

  it("what is left to pay is the taxes minus the withholdings already kept", () => {
    const r = spiegaSimula("resta", "Fine anno", c, false, soci).calcolo ?? [];
    expect(r.at(-1)?.valore).toBe(split.stillToPay);
    expect(tondo(somma(r))).toBe(split.stillToPay);
  });

  it("a partner's taxes add contributions, IRPEF and surtaxes", () => {
    const s = spiegaSimula("socio1", "Fine anno", c, false, soci);
    expect(s.titolo).toContain("Socio B");
    expect(tondo(somma(s.calcolo ?? []))).toBe(split.partners[1].total);
  });

  it("the free column names the page as source, the others the run", () => {
    expect(spiegaSimula("utile", "I tuoi numeri", c, true, soci).fonte).toMatch(
      /questa pagina/,
    );
    expect(spiegaSimula("utile", "Fine anno", c, false, soci).fonte).toMatch(
      /giro/,
    );
  });
});

describe("explanation of a broker statement (plan step 9)", () => {
  const riga = {
    broker: "Broker A",
    mese: "2030-09",
    provvigioni: 1000,
    ritenuta: 115,
    netto: 885,
    tipo: "estratto",
    arrivato: "2030-10-05",
    mese_saldi: "2030-10",
    uscita_saldi: 885.4,
    differenza: 0.4,
  };

  it("commissions minus withholding give the net, then the Saldi difference", () => {
    const r = spiegaBroker(riga).calcolo ?? [];
    expect(r.slice(0, 3).map((x) => x.valore)).toEqual([1000, 115, 885]);
    expect(r.at(-1)).toEqual({ voce: "Differenza", valore: 0.4, segno: "=" });
    expect(tondo(somma(r.slice(3)))).toBe(0.4);
  });

  it("without the Saldi outflow it stops at the net and says why", () => {
    const s = spiegaBroker({ ...riga, uscita_saldi: null, differenza: null });
    expect(s.calcolo).toHaveLength(3);
    expect(String(s.cosa)).toMatch(/non ha ancora/);
  });
});
