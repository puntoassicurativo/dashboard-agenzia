/** Tests of the improvement plan v5 (05/12/2026), block 8: the band of the forecast. Invented data only. */
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { ricalcola } from "./calcoloCostiPrevisti";
import type { ParametriCascata } from "./cascata";
import { CascataTasse } from "./CascataTasse";
import { type Forchetta, latoAlto } from "./forchetta";
import fixture from "./forchettaPython.fixture.json";
import { PARAMETRI_NUOVI, fiscaleDiProva, tasseDiProva } from "./soldiProva";
import { spiegaForchetta } from "./spiegaForchetta";
import { spiegaDaParte } from "./spiegaSoldi";
import { StrisciaSoldi } from "./StrisciaSoldi";
import type { BloccoTasse } from "./TasseAnno";
import { calcolaSoldi, type DatiSoldi } from "./useSoldi";

const P = fixture.parametri as unknown as ParametriCascata;

const BASE = {
  utileSenzaPrevisti: 200000,
  ritenute: 30000,
  inpsPagati: 3000,
  accontiIrap: 1500,
  mesiAlSaldo: 6,
  parametri: PARAMETRI_NUOVI,
  irapInPiu: 3000,
  anno: 2030,
};

const FORCHETTA: Forchetta = {
  anno_misura: 2029,
  mesi: 11,
  quota: 0.02,
  banda: 6000,
  ricavi_previsti: 300000,
  errore_stessi_mesi: {
    mesi: 11,
    previsione: 294000,
    vero: 300000,
    errore: -6000,
    quota: -0.02,
  },
  errori: [
    { mesi: 10, previsione: 291000, vero: 300000, errore: -9000, quota: -0.03 },
    { mesi: 11, previsione: 294000, vero: 300000, errore: -6000, quota: -0.02 },
  ],
  fonte: "Prospetto Competenze di prova",
};

describe("the high side of the site is the run's", () => {
  it("gives the same figures as the Python run, to the cent, on every case of the fixture", () => {
    for (const c of fixture.casi) {
      const a = latoAlto({
        utile: c.utile,
        banda: c.banda,
        ritenute: c.ritenute,
        inpsPagati: c.inps,
        accontiIrap: c.acconti_irap,
        accontiSoci: c.acconti_soci,
        mesi: c.mesi,
        parametri: PARAMETRI_NUOVI,
        irapInPiu: 3000,
        cascata: c.cascata ? P : null,
        anno: c.anno,
        daParteCentro: 0,
      })!;
      const atteso = c.risultato;
      expect(
        {
          banda: a.banda,
          utile_basso: a.utileBasso,
          utile_alto: a.utileAlto,
          tasse_alte: a.tasseAlte.total,
          resta_alto: a.restaAlto,
          esce_alto: a.cascataAlta?.esce_entro_novembre ?? null,
          da_parte_al_mese: a.daParteAlMese,
        },
        `utile ${c.utile}, cascata ${c.cascata}`,
      ).toEqual(atteso);
    }
  });

  it("has no high side without a band", () => {
    expect(
      latoAlto({
        utile: 1,
        banda: 0,
        ritenute: 0,
        inpsPagati: 0,
        accontiIrap: 0,
        accontiSoci: 0,
        mesi: 1,
        anno: 2030,
        daParteCentro: 0,
      }),
    ).toBeNull();
  });
});

describe("the amount to put aside with the band", () => {
  it("is computed on the high side and keeps the central figure beside it", () => {
    const senza = ricalcola([], [], BASE);
    const con = ricalcola([], [], { ...BASE, banda: 6000 });
    expect(senza.forchetta).toBeNull();
    expect(con.utile).toBe(senza.utile);
    expect(con.forchetta!.daParteCentro).toBe(senza.daParteAlMese);
    expect(con.daParteAlMese).toBe(con.forchetta!.daParteAlMese);
    expect(con.daParteAlMese).toBeGreaterThan(senza.daParteAlMese);
    expect(con.forchetta!.utileAlto).toBe(senza.utile + 6000);
  });

  it("explains it with the high side, on the waterfall too", () => {
    const con = ricalcola([], [], { ...BASE, banda: 6000, cascata: P });
    const s = spiegaDaParte(con);
    expect(s.titolo).toContain("lato alto");
    expect(s.calcolo?.[0]).toMatchObject({
      voce: "Esce entro novembre, lato alto",
      valore: con.forchetta!.cascataAlta!.esce_entro_novembre,
    });
    expect(s.calcolo?.at(-1)?.valore).toBe(con.daParteAlMese);
  });

  it("explains the band with the projection redone on the year before", () => {
    const con = ricalcola([], [], { ...BASE, banda: 6000 });
    const s = spiegaForchetta(FORCHETTA, con.forchetta!, con.utile);
    expect(s.calcolo?.at(-1)?.valore).toBe(6000);
    expect(s.elenco?.righe).toHaveLength(2);
    expect(s.elenco?.righe[0][0]).toBe("10 mesi");
  });
});

const dati = (forchetta: Forchetta | null, cascata = false): DatiSoldi => {
  const tasse = {
    ...tasseDiProva(),
    ...(cascata ? { cascata: { parametri: P } } : {}),
  } as unknown as BloccoTasse;
  return calcolaSoldi(
    { ...fiscaleDiProva(), forchetta },
    tasse,
    undefined,
  ) as DatiSoldi;
};

describe("the blue box with the band", () => {
  it("shows the range under the profit and says the amount is on the high side", async () => {
    const d = dati(FORCHETTA);
    const s = await render(<StrisciaSoldi d={d} />);
    await expect
      .element(s.getByText(/quanto ci si è sbagliati sul 2029/))
      .toBeVisible();
    await expect.element(s.getByText(/^fra /)).toBeVisible();
    await expect
      .element(s.getByText("sul lato alto della forchetta"))
      .toBeVisible();
  });

  it("is as before without the band", async () => {
    const s = await render(<StrisciaSoldi d={dati(null)} />);
    expect(s.container.textContent).not.toContain("forchetta");
    expect(s.container.textContent).not.toContain("sbagliati");
  });

  it("puts the central and the high figure side by side under the waterfall", async () => {
    const d = dati(FORCHETTA, true);
    const s = await render(<CascataTasse d={d} />);
    await expect
      .element(s.getByText(/sul lato alto della forchetta \(la cifra in cima/))
      .toBeVisible();
  });
});
