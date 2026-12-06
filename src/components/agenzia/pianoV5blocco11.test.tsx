/** Tests of the improvement plan v5 (05/12/2026), block 11: commissions by point of sale. Invented data only. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import {
  crescita,
  type PeriodoProvv,
  ProvvPerPunto,
  type ProvvPuntiInfo,
  righeProvv,
} from "./ProvvPerPunto";

const punto = (ac: number, ap: number, pas = 0) => ({
  ac,
  ap,
  passive_ac: pas,
  passive_ap: 0,
  titoli_ac: 3,
  titoli_ap: 2,
});

const PERIODO: PeriodoProvv = {
  dal: "2030-01-01",
  al: "2030-12-03",
  dal_ap: "2029-01-01",
  al_ap: "2029-12-03",
  punti: {
    "PUNTO A": punto(1000, 800, 100),
    "SUB INVENTATO": punto(3000, 3600, 2400),
    "BROKER INVENTATO": punto(50, 0),
  },
  totale_ac: 4050,
  totale_ap: 4400,
};

const INFO: ProvvPuntiInfo = {
  data_dati: "2030-12-03",
  mese: { ...PERIODO, dal: "2030-12-01", dal_ap: "2029-12-01" },
  anno: PERIODO,
  tipi_punto: {
    "PUNTO A": "nostro",
    "SUB INVENTATO": "subagente",
    "BROKER INVENTATO": "broker",
  },
  fonte: "prova",
};

describe("commissions by point of sale", () => {
  it("most commissions first, the bars add up to the total", () => {
    const r = righeProvv(PERIODO);
    expect(r.map((x) => x.nome)).toEqual([
      "SUB INVENTATO",
      "PUNTO A",
      "BROKER INVENTATO",
    ]);
    expect(r.reduce((s, x) => s + x.ac, 0)).toBe(PERIODO.totale_ac);
  });

  it("growth only when last year has commissions", () => {
    expect(crescita(1000, 800)).toBe(25);
    expect(crescita(50, 0)).toBeNull();
  });
});

describe("ProvvPerPunto", () => {
  const monta = (info: ProvvPuntiInfo | null) => {
    const qc = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    qc.setQueryData(["andamento", "provv_punti"], { mesi: {}, info });
    return render(
      <QueryClientProvider client={qc}>
        <ProvvPerPunto />
      </QueryClientProvider>,
    );
  };

  it("switch off (no row): nothing", async () => {
    const screen = await monta(null);
    expect(screen.container.textContent).toBe("");
  });

  it("switch on: a pair of bars per point, from January first, then the month", async () => {
    const screen = await monta(INFO);
    await expect.element(screen.getByText("Per punto vendita")).toBeVisible();
    await expect.element(screen.getByText("SUB INVENTATO")).toBeVisible();
    await expect.element(screen.getByText(/-16,7%/)).toBeVisible();
    await screen.getByRole("button", { name: "Mese" }).click();
    await expect.element(screen.getByText(/Dal 01\/12\/2030/)).toBeVisible();
  });
});
