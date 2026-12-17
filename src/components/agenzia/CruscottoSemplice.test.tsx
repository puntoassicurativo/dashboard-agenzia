import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";

import { CruscottoDettaglio } from "./CruscottoDettaglio";
import { Cruscotto } from "./CruscottoSemplice";

// Invented data: real agency figures never go into the repository.
const delta = (np: number, ann: number, npP: number, annP: number) => ({
  np,
  ann,
  delta: np + ann,
  np_pezzi: npP,
  ann_pezzi: annP,
  delta_pezzi: npP - annP,
});
const d = delta(100, -40, 3, 1);
const linea = { mese: d, mese_ap: d, ytd: d, ytd_ap: d };
const mese = {
  mese: "2030-02",
  fino_al: "2030-02-10",
  parziale: true,
  provv: 500,
  provv_ap: 400,
  differenza: 100,
  cresc: 25,
  incassi_auto: 0,
  incassi_re: 0,
  incassi_auto_ap: 0,
  incassi_re_ap: 0,
  delta_auto: d,
  delta_auto_ap: d,
  delta_re: d,
  delta_re_ap: d,
  provv_linee: {
    auto: { provv: 300, titoli: 5 },
    re: { provv: 200, titoli: 2 },
  },
  provv_linee_ap: { auto: { provv: 400, titoli: 6 } },
};
const RIGA = {
  data_dati: "2030-02-10",
  aggiornato_il: "2030-02-11T06:40:00Z",
  avvisi: null,
  mensile: [],
  valori: {
    provvigioni: {
      mese: "2030-02",
      valore: 500,
      ap: 400,
      cresc: 25,
      ultimo_mese_chiuso: null,
    },
    avanzo: {
      valore: -50,
      data: "2030-02-09",
      descrizione: "",
      prec_valore: 100,
      prec_data: "2030-01-09",
    },
    incassi: {
      auto: 1000,
      re: 500,
      totale: 1500,
      auto_ap: 900,
      re_ap: 500,
      totale_ap: 1400,
      cresc_auto: 11.11,
      cresc_re: 0,
      cresc_totale: 7.14,
    },
    delta_auto: linea,
    delta_re: linea,
    mesi: [mese],
  },
};
const AVANZO = {
  dal_saldo: 100,
  dal: "2030-01-09",
  al: "2030-02-09",
  entrate: 30,
  uscite: 180,
  al_saldo: -50,
  differenza: 0,
  quadra: true,
  movimenti: [
    {
      data: "2030-01-20",
      tipo: "entrata",
      descrizione: "rimessa di prova",
      entrata: 30,
      uscita: 0,
      saldo: 130,
    },
    {
      data: "2030-02-09",
      tipo: "uscita",
      descrizione: "bonifico di prova",
      entrata: 0,
      uscita: 180,
      saldo: -50,
    },
  ],
};

vi.mock("../atomic-crm/providers/supabase/supabase", () => ({
  getSupabaseClient: () => ({
    from: (tabella: string) => ({
      select: () => {
        const risposta = (data: unknown[]) => {
          const p = Promise.resolve({ data, error: null });
          return Object.assign(p, {
            order: () => Object.assign(p, { limit: () => p }),
            limit: () => p,
          });
        };
        if (tabella === "cruscotto")
          return {
            order: () => ({
              limit: () => Promise.resolve({ data: [RIGA], error: null }),
            }),
          };
        if (tabella === "utile_accesso")
          return { limit: () => Promise.resolve({ data: [], error: null }) };
        return {
          eq: (_c: string, tipo: string) =>
            risposta(
              tipo === "avanzo" ? [{ mese: "info", valori: AVANZO }] : [],
            ),
        };
      },
    }),
  }),
}));

const Indietro = () => {
  const vai = useNavigate();
  return (
    <button type="button" onClick={() => vai(-1)}>
      indietro di prova
    </button>
  );
};

const app = (da = "/") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[da]}>
        <Routes>
          <Route path="/" element={<Cruscotto />} />
          <Route
            path="/cruscotto/:voce"
            element={
              <>
                <Indietro />
                <CruscottoDettaglio />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Agenzia (general plan of 03/12/2026)", () => {
  it("shows the four big tiles from January, without technical labels on the tiles", async () => {
    const screen = await app();
    await expect.element(screen.getByText("Come va l'agenzia")).toBeVisible();
    await expect
      .element(screen.getByText("Provvigioni", { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Incassi netti auto + RE", { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Portafoglio cresciuto"))
      .toBeVisible();
    // the label "per competenza" moved into the explanation of the number
    expect(screen.container.textContent).not.toMatch(/per competenza/);
    // no period switch on the main page: the month view is in the details
    await expect
      .element(screen.getByRole("button", { name: "Mese", exact: true }))
      .not.toBeInTheDocument();
  });

  it("the portfolio tile is the car delta plus the RE delta", async () => {
    const screen = await app();
    // invented deltas: 100 - 40 = 60 each, together +120
    await expect.element(screen.getByText(/^\+120\s/).first()).toBeVisible();
  });

  it("a click on the number opens its list and stays on the main page", async () => {
    const screen = await app();
    await screen
      .getByRole("button", {
        name: /^Provvigioni da gennaio al 10\/02\/2030: come si calcola/,
      })
      .click();
    await expect
      .element(screen.getByRole("heading", { name: /mese per mese/ }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "‹ Cruscotto" }))
      .not.toBeInTheDocument();
  });

  it("the movements of the premium account can be filtered by exits and by text", async () => {
    const screen = await app("/cruscotto/avanzo");
    await expect.element(screen.getByText(/rimessa di prova/)).toBeVisible();
    await screen
      .getByRole("combobox", { name: "Entrate o uscite" })
      .selectOptions("uscita");
    await expect.element(screen.getByText(/bonifico di prova/)).toBeVisible();
    await expect
      .element(screen.getByText(/rimessa di prova/))
      .not.toBeInTheDocument();
    await screen
      .getByRole("combobox", { name: "Entrate o uscite" })
      .selectOptions("tutti");
    await screen
      .getByRole("searchbox", { name: "Cerca nella descrizione" })
      .fill("rimessa");
    await expect.element(screen.getByText(/rimessa di prova/)).toBeVisible();
    await expect
      .element(screen.getByText(/bonifico di prova/))
      .not.toBeInTheDocument();
  });

  it("one Back after Dettagli returns to Agenzia (review R041)", async () => {
    const screen = await app();
    // keyboard, not the mouse: in a small test window a hover panel can cover the link
    const link = screen.getByRole("link", {
      name: "Provvigioni: apri il dettaglio",
    });
    await expect.element(link).toBeVisible();
    (link.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await screen.getByText("indietro di prova").click();
    await expect.element(screen.getByText("Come va l'agenzia")).toBeVisible();
  });
});
