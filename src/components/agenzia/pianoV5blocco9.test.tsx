/** Tests of the improvement plan v5 (05/12/2026), block 9: Simula with the real rules. Invented data only. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { impostaNomi } from "./nomi";
import {
  anniDopo,
  dedottoQuestAnno,
  type RegoleSimula,
  simula,
  type TipoSpesa,
} from "./simula";
import fixture from "./simulaPython.fixture.json";
import { datiDiProva } from "./soldiProva";
import { SimulaTasse } from "./SimulaTasse";
import type { DatiSoldi } from "./useSoldi";

const R = fixture.regole as RegoleSimula;

describe("rules of Simula, same as simula_regole.py", () => {
  it("deducts what the Python deducts, case by case", () => {
    for (const c of fixture.casi) {
      const s = {
        label: "x",
        amount: c.importo,
        flatRate: false,
        tipo: c.tipo as TipoSpesa,
      };
      expect(dedottoQuestAnno(s, R), `${c.tipo} ${c.importo}`).toBe(c.dedotto);
      if (c.tipo === "auto")
        expect(anniDopo(c.importo, R)).toEqual(c.anni_dopo);
    }
  });

  it("the checks of the plan: car of 30.000 = 2.582,28, rent of 9.000 = 4.131,66", () => {
    const auto = {
      label: "a",
      amount: 30000,
      flatRate: false,
      tipo: "auto" as const,
    };
    const nol = {
      label: "n",
      amount: 9000,
      flatRate: false,
      tipo: "noleggio" as const,
    };
    expect(dedottoQuestAnno(auto, R)).toBe(2582.28);
    expect(dedottoQuestAnno(nol, R)).toBe(4131.66);
  });

  it("with every share at 100% the result is the same as before the block", () => {
    const d = datiDiProva();
    const spese = [
      { label: "Fattura inventata", amount: 40000, flatRate: true },
      { label: "Auto", amount: 20000, flatRate: false },
    ];
    const gia = { ritenute: d.r.ritenute, inpsPagati: d.r.inpsPagati };
    const prima = simula(
      d.r.utileSenzaPrevisti,
      spese,
      d.parametri,
      d.irapInPiu,
      gia,
    );
    const conTipi = simula(
      d.r.utileSenzaPrevisti,
      [
        { ...spese[0], tipo: "forfettario" as const },
        { ...spese[1], tipo: "normale" as const },
      ],
      d.parametri,
      d.irapInPiu,
      gia,
      undefined,
      R,
    );
    expect(conTipi.risparmio).toBe(prima.risparmio);
    expect(conTipi.con).toEqual(prima.con);
    expect(conTipi.dedotto).toBe(conTipi.spese);
  });

  it("a car lowers the taxable profit only by the share of this year, but costs its whole price", () => {
    const d = datiDiProva();
    const gia = { ritenute: d.r.ritenute, inpsPagati: d.r.inpsPagati };
    const s = simula(
      d.r.utileSenzaPrevisti,
      [{ label: "Auto", amount: 30000, flatRate: false, tipo: "auto" }],
      d.parametri,
      d.irapInPiu,
      gia,
      undefined,
      R,
    );
    expect(s.dedotto).toBe(2582.28);
    expect(s.con.utile).toBe(
      Math.round((d.r.utileSenzaPrevisti - 2582.28) * 100) / 100,
    );
    expect(s.costoVero).toBe(Math.round((30000 - s.risparmio) * 100) / 100);
    expect(s.perVoce[0].tipo).toBe("auto");
  });
});

describe("Simula page with the rules", () => {
  beforeEach(() =>
    impostaNomi({ soci: ["Anna", "Bruno"], forfettari: ["inventata"] }),
  );
  afterEach(() => impostaNomi(null));

  const monta = (d: DatiSoldi) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SimulaTasse d={d} />
      </QueryClientProvider>,
    );

  const conRegole = (): DatiSoldi => {
    const d = datiDiProva();
    return { ...d, parametri: { ...d.parametri, simula: R } };
  };

  it("switch off: no ready buttons, the flat-rate box as before", async () => {
    const screen = await monta(datiDiProva());
    expect(screen.container.textContent).not.toMatch(/Pronti/);
    expect(screen.container.textContent).toMatch(/fattura di un forfettario/);
  });

  it("switch on: a ready button adds the car with its deduction, pressed again takes it away", async () => {
    const screen = await monta(conRegole());
    const bottone = screen.getByRole("button", { name: "Comprare un'auto" });
    await bottone.click();
    await expect.element(screen.getByText("2.582,28 €").first()).toBeVisible();
    const valori = [...screen.container.querySelectorAll("input")].map(
      (i) => i.value,
    );
    expect(valori).toContain("Auto della società (acquisto)");
    expect(valori).toContain("30.000");
    await expect
      .element(screen.getByText(/risparmiare tasse non vuol dire guadagnare/))
      .toBeVisible();
    expect(bottone.element().getAttribute("aria-pressed")).toBe("true");
    await bottone.click();
    expect(screen.container.textContent).not.toMatch(/2\.582,28/);
  });

  it("switch on: the type menu takes the place of the box", async () => {
    const screen = await monta(conRegole());
    await expect
      .element(screen.getByLabelText("Tipo di spesa").first())
      .toBeVisible();
    expect(screen.container.textContent).not.toMatch(
      /fattura di un forfettario/,
    );
  });
});
