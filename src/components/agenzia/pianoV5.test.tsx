/** Tests of the improvement plan v5 (05/12/2026), blocks 4, 5 and 6. Invented data only. */
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { costoCalcolato, ricalcola } from "./calcoloCostiPrevisti";
import { PonteBanca } from "./ContoAgenzia";
import { spiegaVoce } from "./spiegaSoldi";
import { dicembreDa } from "./Cruscotto";
import { fattureSoci } from "./FattureSoci";
import { statoCassetto } from "./fattureCassetto";
import type { FatturaCassetto } from "./fattureUnite";
import { aCredito, euroResta, nomeResta } from "./formato";
import { haPaginaPrima, Indietro } from "./Indietro";
import {
  meseDiPartenza,
  mesiDaScegliere,
  serveDicembrePrima,
} from "./MeseCruscotto";
import { spiegaDaParte, spiegaResta } from "./spiegaSoldi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { RigaLato } from "./datiLati";
import { type DatiCosa, ListaTueCose, tueCose } from "./TueCose";

const Dove = () => <p>pagina {useLocation().pathname}</p>;

const conIndietro = (voci: string[]) =>
  render(
    <MemoryRouter initialEntries={voci} initialIndex={voci.length - 1}>
      <Routes>
        <Route
          path="/cruscotto/:voce"
          element={
            <>
              <Indietro poi="/" />
              <Dove />
            </>
          }
        />
        <Route path="*" element={<Dove />} />
      </Routes>
    </MemoryRouter>,
  );

describe("Indietro", () => {
  it("goes back to the page the detail was opened from", async () => {
    const screen = await conIndietro(["/soldi", "/cruscotto/avanzo"]);
    await screen.getByRole("button", { name: /Indietro/ }).click();
    await expect.element(screen.getByText("pagina /soldi")).toBeVisible();
  });

  it("opened straight from a link it goes to the page the detail belongs to", async () => {
    const screen = await conIndietro(["/cruscotto/avanzo"]);
    await screen.getByRole("button", { name: /Indietro/ }).click();
    await expect.element(screen.getByText("pagina /")).toBeVisible();
  });

  it("knows the first page of a visit", () => {
    expect(haPaginaPrima("default")).toBe(false);
    expect(haPaginaPrima(undefined)).toBe(false);
    expect(haPaginaPrima("k3x9a")).toBe(true);
  });
});

describe("first days of January", () => {
  const gennaio = {
    mese: "2031-01",
    parziale: true,
    fino_al: "2031-01-01",
    provv: 0,
  };
  const dicembre = {
    mese: "2030-12",
    parziale: false,
    fino_al: "2030-12-31",
    provv: 41250.5,
  };

  it("on 02/01 the details open on the December of the year before", () => {
    const mesi = mesiDaScegliere([gennaio], dicembre);
    expect(mesi.map((m) => m.mese)).toEqual(["2030-12", "2031-01"]);
    const m = meseDiPartenza(mesi);
    expect(m.mese).toBe("2030-12");
    expect(m.provv).not.toBe(0);
  });

  it("needs December only in the first days of January", () => {
    expect(serveDicembrePrima([gennaio])).toBe(true);
    expect(serveDicembrePrima([{ ...gennaio, fino_al: "2031-01-06" }])).toBe(
      false,
    );
    expect(
      serveDicembrePrima([
        { ...gennaio, mese: "2031-03", fino_al: "2031-03-02" },
      ]),
    ).toBe(false);
  });

  it("without the row of the year before, or with another month, nothing changes", () => {
    expect(mesiDaScegliere([gennaio], null)).toEqual([gennaio]);
    expect(
      mesiDaScegliere([gennaio], { ...dicembre, mese: "2029-12" }),
    ).toEqual([gennaio]);
    expect(
      mesiDaScegliere([{ ...gennaio, fino_al: "2031-01-08" }], dicembre),
    ).toHaveLength(1);
  });

  it("takes December from the last row of the year before only when it is there", () => {
    const riga = (mesi: { mese: string }[]) =>
      ({ valori: { mesi } }) as unknown as Parameters<typeof dicembreDa>[0];
    expect(
      dicembreDa(riga([{ mese: "2030-11" }, { mese: "2030-12" }]))?.mese,
    ).toBe("2030-12");
    expect(dicembreDa(riga([{ mese: "2030-11" }]))).toBeNull();
    expect(dicembreDa(null)).toBeNull();
  });
});

describe("a credito, put aside never below zero", () => {
  const base = { ritenute: 0, inpsPagati: 0, mesiAlSaldo: 7 };

  it("with more paid than the taxes: put aside zero and the credit without the minus", () => {
    const r = ricalcola([], [], {
      ...base,
      utileSenzaPrevisti: 40000,
      ritenute: 30000,
    });
    expect(r.restaDaPagare).toBeLessThan(0);
    expect(r.daParteAlMese).toBe(0);
    expect(r.aCredito).toBe(Math.round(-r.restaDaPagare * 100) / 100);
    expect(spiegaResta(r).titolo).toBe("A credito (stima)");
    expect(spiegaResta(r).calcolo?.at(-1)?.valore).toBe(r.aCredito);
    expect(spiegaDaParte(r).calcolo?.at(-1)?.valore).toBe(0);
  });

  it("with taxes still to pay nothing changes", () => {
    const r = ricalcola([], [], { ...base, utileSenzaPrevisti: 120000 });
    expect(r.aCredito).toBe(0);
    expect(r.daParteAlMese).toBeGreaterThan(0);
    expect(spiegaResta(r).titolo).toBe("Resta da pagare (stima)");
  });

  it("writes a credit in words, never with the minus sign", () => {
    expect(aCredito(-1200)).toBe(true);
    expect(aCredito(0)).toBe(false);
    expect(nomeResta(-1200)).toBe("A credito");
    expect(nomeResta(500)).toBe("Resta da pagare");
    expect(euroResta(-1200, 0)).toBe("a credito 1.200 €");
    expect(euroResta(500, 0)).toBe("500 €");
  });
});

describe("invoices before the bank statements", () => {
  const f = (
    data: string,
    stato: FatturaCassetto["stato"],
    totale: number,
  ): FatturaCassetto => ({
    fornitore: "Fornitore inventato",
    numero: data,
    data,
    ritenuta: null,
    totale,
    stato,
    estratti_dal: stato === "non verificabile" ? "2030-11-10" : undefined,
  });

  it("are not among the invoices to pay, and stay in their month", () => {
    const r = fattureSoci({
      "2025-11": {
        fatture: [
          f("2025-11-03", "non verificabile", 600),
          f("2025-11-06", "non verificabile", 100),
        ],
      },
      "2026-11": { fatture: [f("2026-11-27", "da pagare", 300)] },
    });
    expect(r.daPagare.map((x) => x.importo)).toEqual([300]);
    expect(
      r.mesi.find((m) => m.mese === "2025-11")?.righe.map((x) => x.stato),
    ).toEqual(["non verificabile", "non verificabile"]);
  });

  it("keep the status the run wrote", () => {
    expect(statoCassetto(f("2025-11-03", "non verificabile", 600))).toBe(
      "non verificabile",
    );
  });
});

describe("Le tue cose (block 5)", () => {
  const riga = (
    chiave: string,
    scadenza: string,
    chi: string,
    stato = "da fare",
    fatto = false,
  ): RigaLato<DatiCosa> => ({
    sezione: "SCA",
    chiave,
    gruppo: scadenza.slice(0, 7),
    ordine: null,
    dati: {
      scadenza,
      cosa: `Cosa ${chiave}`,
      stato,
      chi,
      come: `Come si fa ${chiave}`,
      dettaglio: `Dove va ${chiave}`,
    },
    attiva: true,
    fatto,
    nota: null,
    modificato_da: null,
    modificato_il: null,
  });
  const righe = [
    riga("b", "2030-12-16", "Mario"),
    riga("a", "2030-12-09", "mario", "in ritardo"),
    riga("c", "2030-12-10", "Mario", "fatto (visto in automatico)"),
    riga("d", "2030-12-11", "Mario", "da fare", true),
    riga("e", "2030-12-12", "Anna"),
  ];

  it("keeps only the open rows of the person, oldest first", () => {
    expect(tueCose(righe, "Mario Rossi").map((r) => r.chiave)).toEqual([
      "a",
      "b",
    ]);
    expect(tueCose(righe, "ANNA").map((r) => r.chiave)).toEqual(["e"]);
    expect(tueCose(righe, "")).toEqual([]);
    expect(tueCose(righe, undefined)).toEqual([]);
  });

  it("shows how it is done and where the file goes", async () => {
    const s = await render(
      <QueryClientProvider client={new QueryClient()}>
        <ListaTueCose righe={tueCose(righe, "Mario")} />
      </QueryClientProvider>,
    );
    await expect.element(s.getByText("Le tue cose (2)")).toBeVisible();
    await expect.element(s.getByText("Come si fa a")).toBeVisible();
    await expect.element(s.getByText("Dove va b")).toBeVisible();
    await expect.element(s.getByText("in ritardo")).toBeVisible();
  });

  it("says when everything is closed", async () => {
    const s = await render(
      <QueryClientProvider client={new QueryClient()}>
        <ListaTueCose righe={[]} />
      </QueryClientProvider>,
    );
    await expect
      .element(s.getByText("Niente da fare: tutto chiuso."))
      .toBeVisible();
  });
});

describe("Competenza (block 6)", () => {
  const riga = {
    id: "p1",
    anno: 2030,
    voce: "Fattura prevista",
    importo: 50000,
    mese: null,
    cerca: "PREVISTA",
    pagato_a_mano: null,
    nota: null,
    chi: null,
    quando: "2030-01-01",
    annullata: false,
  };

  it("an invoice that arrived lowers the expected cost, paid or not", () => {
    const v = costoCalcolato(riga, [
      {
        id: "p1",
        voce: "Fattura prevista",
        importo: 50000,
        cerca: "PREVISTA",
        pagato_banca: 0,
        pagato_fatture: 20000,
        pagato: 20000,
        resta: 30000,
      },
    ]);
    expect([v.pagatoFatture, v.pagato, v.resta]).toEqual([20000, 20000, 30000]);
    expect(spiegaVoce(v).calcolo?.map((c) => c.voce)).toContain(
      "Fattura arrivata, già nei costi (competenza)",
    );
  });

  it("without the switch the explanation is as before", () => {
    const v = costoCalcolato(riga, [
      {
        id: "p1",
        voce: "Fattura prevista",
        importo: 50000,
        cerca: "PREVISTA",
        pagato_banca: 1000,
        pagato: 1000,
        resta: 49000,
      },
    ]);
    expect(v.pagatoFatture).toBe(0);
    expect(spiegaVoce(v).calcolo).toHaveLength(4);
  });

  it("the bank bridge shows the accrual on both sides", async () => {
    const s = await render(
      <PonteBanca
        mese="marzo"
        p={{
          provvigioni: 1000,
          altre_entrate_gest: 0,
          broker: 100,
          una_tantum_foglio: 0,
          uscite_gest: 500,
          utile_agenzia: 150,
          rimasto_gest: 250,
          tornato_conto_premi: 0,
          girato_banca_b: 100,
          rimasto_conto_premi: 50,
          competenza: 250,
        }}
      />,
    );
    await expect
      .element(
        s.getByText("Fatture contate nel mese della fattura (competenza)"),
      )
      .toBeVisible();
    await expect
      .element(
        s.getByText(
          "fatture contate qui ma pagate in un altro mese, o non ancora pagate",
        ),
      )
      .toBeVisible();
  });
});
