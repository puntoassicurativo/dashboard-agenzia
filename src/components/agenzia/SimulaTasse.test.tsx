import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { euro } from "./formato";
import { impostaNomi } from "./nomi";
import { simula } from "./simula";
import { datiDiProva } from "./soldiProva";
import { SimulaTasse } from "./SimulaTasse";
import { flatRateTaxes, parseAmount } from "./tasse";
import type { DatiSoldi } from "./useSoldi";

// Reference values computed with the agent's own formula (fiscale.py `tasse`) on an invented profit.
describe("parseAmount", () => {
  it("reads amounts typed the Italian way and rejects text", () => {
    expect(parseAmount("170.000")).toBe(170000);
    expect(parseAmount("€ 1.234,56")).toBe(1234.56);
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
  });

  it("refuses a dot used as decimal point instead of reading it as thousands", () => {
    expect(parseAmount("12.5")).toBeNull();
    expect(parseAmount("1.23")).toBeNull();
    expect(parseAmount("12,50")).toBe(12.5);
    expect(parseAmount("1.234.567,8")).toBe(1234567.8);
  });
});

describe("flatRateTaxes", () => {
  it("takes the INPS off the income before the 5% tax (art. 1 c. 64 L. 190/2014)", () => {
    // income 78% of 10.000 = 7.800; INPS 25% = 1.950; tax 5% of (7.800 - 1.950) = 292,50
    expect(flatRateTaxes(10000)).toEqual({
      base: 7800,
      tax: 292.5,
      inps: 1950,
      total: 2242.5,
    });
  });
  it("the 15% after the first five years, same deduction", () => {
    expect(flatRateTaxes(10000, 78, 15, 25).tax).toBe(877.5);
  });
});

describe("SimulaTasse rifatto", () => {
  // the flat-rate words come from the private names of the run: invented ones here
  beforeEach(() => {
    impostaNomi({ soci: ["Anna", "Bruno"], forfettari: ["inventata"] });
  });
  afterEach(() => {
    impostaNomi(null);
  });

  const monta = (d: DatiSoldi) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SimulaTasse d={d} />
      </QueryClientProvider>,
    );

  it("answers the question at the top: how much tax the expenses save", async () => {
    const d = datiDiProva();
    const s = simula(
      d.r.utileSenzaPrevisti,
      [
        { label: "Fattura inventata", amount: 40000, flatRate: true },
        { label: "Auto", amount: 20000, flatRate: false },
      ],
      d.parametri,
      d.irapInPiu,
      { ritenute: d.r.ritenute, inpsPagati: d.r.inpsPagati },
    );
    const screen = await monta(d);
    await expect
      .element(
        screen.getByText("Con queste spese le tasse di tutti scendono di"),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText(euro(s.risparmio, 0), { exact: true }).first())
      .toBeVisible();
    await expect.element(screen.getByText("Senza spese")).toBeVisible();
    await expect.element(screen.getByText("Tasse di Anna")).toBeVisible();
  });

  it("changes the answer while typing an amount", async () => {
    const d = datiDiProva();
    const screen = await monta(d);
    await screen.getByLabelText("Importo").nth(1).fill("50.000");
    const s = simula(
      d.r.utileSenzaPrevisti,
      [
        { label: "Fattura inventata", amount: 40000, flatRate: true },
        { label: "Auto", amount: 50000, flatRate: false },
      ],
      d.parametri,
      d.irapInPiu,
      { ritenute: d.r.ritenute, inpsPagati: d.r.inpsPagati },
    );
    await expect
      .element(screen.getByText(euro(s.risparmio, 0), { exact: true }).first())
      .toBeVisible();
  });

  it("keeps the flat-rate settings closed and has no field for the partners' share", async () => {
    const screen = await monta(datiDiProva());
    await expect.element(screen.getByText("Impostazioni")).toBeVisible();
    await expect
      .element(screen.getByLabelText("Coefficiente (%)"))
      .not.toBeVisible();
    expect(screen.container.textContent).not.toMatch(/Quota di Anna/);
  });
});
