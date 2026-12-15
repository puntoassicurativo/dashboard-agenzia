/**
 * December corrections, block 6 (15/12/2026): the site ready for January. Fake dates 02/01, 05/01 and 31/01/2027;
 * invented figures only (public repository).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { annoChiuso } from "./calcoloCostiPrevisti";
import { CONDIZIONI_ACCESE } from "./ChiediCondizioni";
import { CostiPrevisti } from "./CostiPrevisti";
import { inizioAnno } from "./CruscottoSemplice";
import { ruoloDa } from "./accesso";

const db = vi.hoisted(() => ({
  rows: [
    {
      id: "a",
      anno: 2030,
      voce: "Fattura del consulente",
      importo: 40000,
      mese: 12,
      cerca: null,
      pagato_a_mano: null,
      nota: null,
      chi: null,
      quando: "2030-11-30T10:00:00Z",
      annullata: false,
    },
  ] as Record<string, unknown>[],
}));

vi.mock("../atomic-crm/providers/supabase/supabase", () => {
  const lettura = (table: string) => {
    const q = {
      eq: () => q,
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
        Promise.resolve({
          data:
            table === "sales"
              ? [{ user_id: "u1", first_name: "Socio", last_name: "Prova" }]
              : db.rows,
          error: null,
        }).then(ok, ko),
    };
    return q;
  };
  return {
    getSupabaseClient: () => ({
      from: (table: string) => ({ select: () => lettura(table) }),
    }),
  };
});

const mostra = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CostiPrevisti
        anno={2030}
        giro={[]}
        utileSenzaPrevisti={250000}
        ritenute={6000}
        inpsPagati={0}
        mesiAlSaldo={6}
        utileDelGiro={210000}
      />
    </QueryClientProvider>,
  );

describe("block 6: January", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("the first five days of January are never red, from the sixth they are", () => {
    const gennaio = (g: string) => ({
      mese: "2031-01",
      parziale: true,
      fino_al: `2031-01-${g}`,
    });
    expect(inizioAnno(gennaio("02"))).toBe(true);
    expect(inizioAnno(gennaio("05"))).toBe(true);
    expect(inizioAnno(gennaio("06"))).toBe(false);
    expect(inizioAnno(gennaio("31"))).toBe(false);
    // the first days of another month: the year view is long enough
    expect(
      inizioAnno({ mese: "2031-03", parziale: true, fino_al: "2031-03-02" }),
    ).toBe(false);
  });

  it("the year of the expected costs is closed from 1 January", () => {
    expect(annoChiuso(2030, new Date(2030, 11, 31))).toBe(false);
    expect(annoChiuso(2030, new Date(2031, 0, 2))).toBe(true);
    expect(annoChiuso(2031, new Date(2031, 0, 31))).toBe(false);
  });

  it("a user without an explicit Controlli permission does not see Controlli", () => {
    expect(ruoloDa([{}]).controlli).toBe(false);
    expect(ruoloDa([{ controlli: true }]).controlli).toBe(true);
    expect(ruoloDa([{ controlli: false }]).controlli).toBe(false);
  });

  it("Chiedi alle condizioni stays hidden until the bot answers are on", () => {
    expect(CONDIZIONI_ACCESE).toBe(false);
  });
});

describe("block 6: expected costs of the closed year", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("on 02/01 the costs of last year are read only, with the sentence", async () => {
    vi.setSystemTime(new Date(2031, 0, 2, 9, 0));
    const screen = await mostra();
    await expect
      .element(screen.getByText("Costi previsti a fine 2030 (anno chiuso)"))
      .toBeVisible();
    await expect.element(screen.getByText(/Il 2030 è finito/)).toBeVisible();
    await expect
      .element(
        screen.getByRole("button", { name: "Aggiungi un costo previsto" }),
      )
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Togli" }))
      .not.toBeInTheDocument();
  });

  it("on 31/12 the same costs can still be changed", async () => {
    vi.setSystemTime(new Date(2030, 11, 31, 9, 0));
    const screen = await mostra();
    await expect
      .element(screen.getByText("Costi previsti a fine 2030", { exact: true }))
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("button", { name: "Aggiungi un costo previsto" }),
      )
      .toBeVisible();
  });
});
