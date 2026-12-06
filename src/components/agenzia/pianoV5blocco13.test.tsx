/** Tests of the improvement plan v5 (05/12/2026), block 13: "Segnala pagata". Invented data only. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { daCassetto } from "./fattureCassetto";
import { FattureSoci, fattureSoci } from "./FattureSoci";
import type { FatturaCassetto } from "./fattureUnite";
import {
  applicaSegnalate,
  chiaveSegnala,
  giorno,
  infoDa,
  type Segnalata,
} from "./segnalate";

const F = (
  fornitore: string,
  data: string,
  stato: FatturaCassetto["stato"],
  extra: Partial<FatturaCassetto> = {},
): FatturaCassetto => ({
  fornitore,
  numero: "7",
  data,
  ritenuta: 0,
  totale: 122,
  netto: 122,
  modalita: "MP05",
  categoria: "fornitore",
  stato,
  ...extra,
});

const CASSETTO = {
  "2030-11": {
    fatture: [
      F("Ditta Alfa", "2030-11-03", "da pagare"),
      F("Ditta Beta", "2030-11-10", "da pagare"),
      F("Broker Inventato", "2030-11-12", "da pagare", {
        categoria: "broker",
      }),
      F("Ditta Gamma", "2030-11-15", "pagata"),
    ],
  },
};
const ALFA = chiaveSegnala(CASSETTO["2030-11"].fatture[0]);
const BETA = chiaveSegnala(CASSETTO["2030-11"].fatture[1]);
const SEGN = (chiave: string, quando: string, id = "s1"): Segnalata => ({
  id,
  chiave,
  chi_nome: "Socio",
  quando,
  importo: 122,
});
// midday local time: the same day in every time zone of the tests
const OGGI = new Date(2030, 11, 5, 12);

describe("Segnala pagata, the rules", () => {
  it("the key is supplier|number|date, as the backend (segnalate.chiave)", () => {
    expect(ALFA).toBe("Ditta Alfa|7|2030-11-03");
    expect(daCassetto(CASSETTO["2030-11"].fatture[2], 0).segnala).toBe(
      undefined,
    );
  });

  it("15 days from the local day of the flag", () => {
    const i = infoDa(SEGN(ALFA, new Date(2030, 10, 25, 23, 50).toISOString()));
    expect([i.quando, i.fino]).toEqual(["2030-11-25", "2030-12-10"]);
    expect(giorno(OGGI)).toBe("2030-12-05");
  });

  it("without the table the rows stay as the run wrote them", () => {
    const righe = fattureSoci(CASSETTO, undefined, OGGI);
    expect(righe.daPagare.map((f) => f.fornitore)).toEqual([
      "Ditta Alfa",
      "Ditta Beta",
      "Broker Inventato",
    ]);
    expect(righe.segnalate).toEqual([]);
  });

  it("a flag moves the invoice out of the ones to pay for 15 days, then it comes back with the warning", () => {
    const s = [SEGN(ALFA, new Date(2030, 10, 25, 9).toISOString())];
    const dentro = fattureSoci(CASSETTO, s, OGGI);
    expect(dentro.daPagare.map((f) => f.fornitore)).toEqual([
      "Ditta Beta",
      "Broker Inventato",
    ]);
    expect(
      dentro.segnalate.map((f) => [f.fornitore, f.stato, f.pagata]),
    ).toEqual([["Ditta Alfa", "segnalata pagata", "segnalata il 25/11/2030"]]);
    const ultimo = fattureSoci(CASSETTO, s, new Date(2030, 11, 10, 12));
    expect(ultimo.segnalate.length).toBe(1);
    const dopo = fattureSoci(CASSETTO, s, new Date(2030, 11, 11, 12));
    expect(dopo.segnalate).toEqual([]);
    const alfa = dopo.daPagare.find((f) => f.fornitore === "Ditta Alfa");
    expect(alfa?.segnalata?.scaduta).toBe(true);
    expect(String(alfa?.spiega.cosa)).toContain("è tornata fra le da pagare");
  });

  it("a paid invoice stays paid; a flag withdrawn brings the run's 'segnalata pagata' back to pay", () => {
    const pagata = chiaveSegnala(CASSETTO["2030-11"].fatture[3]);
    const r = fattureSoci(
      CASSETTO,
      [SEGN(pagata, new Date(2030, 11, 1).toISOString())],
      OGGI,
    );
    expect(
      r.mesi[0].righe.find((f) => f.fornitore === "Ditta Gamma")?.stato,
    ).toBe("pagata");
    const dalGiro = daCassetto(
      F("Ditta Delta", "2030-11-20", "segnalata pagata", {
        segnalata: {
          chi_nome: "Socio",
          quando: "2030-12-01",
          fino: "2030-12-16",
        },
      }),
      0,
    );
    expect(dalGiro.pagata).toBe("segnalata il 01/12/2030");
    expect(applicaSegnalate([dalGiro], undefined, OGGI)[0].stato).toBe(
      "segnalata pagata",
    );
    expect(applicaSegnalate([dalGiro], [], OGGI)[0].stato).toBe("da pagare");
  });
});

// ------------------------------------------------------------------ the page

let tabellaC = true;
let lette: Segnalata[] = [];
const scritte: unknown[] = [];

vi.mock("../atomic-crm/providers/supabase/supabase", () => ({
  getSupabaseClient: () => ({
    from: (tabella: string) => ({
      select: () => {
        if (tabella === "utile_accesso")
          return {
            limit: () =>
              Promise.resolve({
                data: [{ user_id: "u1", controlli: false }],
                error: null,
              }),
          };
        if (tabella === "fatture_segnalate")
          return {
            eq: () =>
              Promise.resolve(
                tabellaC
                  ? { data: lette, error: null }
                  : {
                      data: null,
                      error: { code: "PGRST205", message: "no table" },
                    },
              ),
          };
        return {
          eq: () => {
            const r = Promise.resolve({
              data: Object.entries(CASSETTO).map(([mese, valori]) => ({
                mese,
                valori,
              })),
              error: null,
            });
            return Object.assign(r, { order: () => r });
          },
        };
      },
      insert: (riga: unknown) => {
        scritte.push(["insert", riga]);
        lette = [
          ...lette,
          SEGN(
            (riga as { chiave: string }).chiave,
            new Date().toISOString(),
            "nuova",
          ),
        ];
        return Promise.resolve({ error: null });
      },
      update: (campi: unknown) => ({
        eq: (_c: string, id: string) => {
          scritte.push(["update", campi, id]);
          lette = lette.filter((s) => s.id !== id);
          return Promise.resolve({ error: null });
        },
      }),
    }),
  }),
}));

const pagina = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={["/fatture"]}>
        <FattureSoci />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  tabellaC = true;
  lette = [];
  scritte.length = 0;
});

describe("Segnala pagata, the page", () => {
  it("no table (migration not applied): no button", async () => {
    tabellaC = false;
    const s = await pagina();
    await expect.element(s.getByText("Ditta Beta").first()).toBeVisible();
    expect(document.body.textContent).not.toContain("Segnala pagata");
  });

  it("press, confirm: the invoice moves under 'Segnalate pagate' and can be withdrawn", async () => {
    const s = await pagina();
    await expect
      .element(s.getByRole("button", { name: "Segnala pagata" }).first())
      .toBeVisible();
    // two invoices to pay of suppliers, the broker has no button
    expect(
      s.getByRole("button", { name: "Segnala pagata" }).elements().length,
    ).toBe(2);
    await s.getByRole("button", { name: "Segnala pagata" }).first().click();
    await s.getByRole("button", { name: "Sì, pagata" }).click();
    await expect
      .element(s.getByText("Segnalate pagate, si aspetta la banca"))
      .toBeVisible();
    expect(scritte[0]).toEqual(["insert", { chiave: ALFA, importo: 122 }]);
    await s.getByRole("button", { name: "Annulla" }).click();
    await expect
      .element(s.getByText("Segnalate pagate, si aspetta la banca"))
      .not.toBeInTheDocument();
    expect(scritte[1]).toEqual(["update", { annullata: true }, "nuova"]);
    expect(BETA).toBe("Ditta Beta|7|2030-11-10");
  });
});
