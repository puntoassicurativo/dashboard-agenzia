/** Tests of the improvement plan v5 (05/12/2026), block 7: the tax waterfall. Invented data only. */
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { ricalcola } from "./calcoloCostiPrevisti";
import { barreCascata, calcolaCascata, type ParametriCascata } from "./cascata";
import { CascataTasse } from "./CascataTasse";
import fixture from "./cascataPython.fixture.json";
import { PARAMETRI_NUOVI, fiscaleDiProva, tasseDiProva } from "./soldiProva";
import { spiegaDaParte, spiegaResta } from "./spiegaSoldi";
import { taxesLikeAgent } from "./tasse";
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

describe("the waterfall of the site is the run's", () => {
  it("gives the same figures as the Python run, to the cent, on every case of the fixture", () => {
    for (const c of fixture.casi) {
      const t = taxesLikeAgent(c.utile_fiscale, PARAMETRI_NUOVI, c.irap_in_piu);
      const r = calcolaCascata(
        t,
        c.ritenute,
        c.acconti_irap,
        P,
        c.mesi,
        c.anno,
      );
      expect(r, `utile ${c.utile_fiscale}`).toEqual(c.risultato);
    }
  });

  it("puts the bars one after the other, totals from zero", () => {
    const t = taxesLikeAgent(200000, PARAMETRI_NUOVI, 3000);
    const c = calcolaCascata(t, 30000, 1500, P, 6, 2030);
    const b = barreCascata(c.passi);
    expect(b[0]).toMatchObject({ da: 0, a: c.passi[0].valore });
    expect(b[1].a).toBe(c.passi[0].valore);
    const resta = b.find((x) => x.passo.chiave === "resta")!;
    expect(resta).toMatchObject({ da: 0, a: c.resta });
    const acconto = b.find((x) => x.passo.chiave === "acconto_dopo")!;
    expect(acconto.da).toBeCloseTo(c.resta - c.irap_luglio, 2);
  });
});

describe("the Soldi figures with the waterfall", () => {
  it("subtracts the partners' advances and puts aside what leaves by June", () => {
    const senza = ricalcola([], [], BASE);
    const con = ricalcola([], [], { ...BASE, cascata: P });
    expect(senza.cascata).toBeNull();
    expect(con.accontiSoci).toBe(P.acconti_soci_pagati);
    expect(
      Math.round((senza.restaDaPagare - con.restaDaPagare) * 100) / 100,
    ).toBe(P.acconti_soci_pagati);
    expect(con.daParteAlMese).toBe(con.cascata!.da_parte_al_mese);
    expect(con.cascata!.resta).toBe(con.restaDaPagare);
  });

  it("explains the amount to put aside with what leaves by November, and the advances in what is left", () => {
    const con = ricalcola([], [], { ...BASE, cascata: P });
    expect(spiegaDaParte(con).calcolo?.[0]).toMatchObject({
      voce: "Esce entro novembre",
    });
    expect(spiegaResta(con).calcolo?.map((x) => x.voce)).toContain(
      "Acconti dei soci già pagati (F24)",
    );
  });
});

const datiConCascata = (): DatiSoldi => {
  const tasse = {
    ...tasseDiProva(),
    cascata: { parametri: P },
  } as unknown as BloccoTasse;
  return calcolaSoldi(fiscaleDiProva(), tasse, undefined) as DatiSoldi;
};

describe("Come si arriva alla rata", () => {
  it("shows every step from the taxes to what leaves by November, and the amount a month", async () => {
    const d = datiConCascata();
    const s = await render(<CascataTasse d={d} />);
    for (const voce of [
      "Tasse 2026",
      "Acconti soci pagati",
      "Resta da pagare",
      "IRAP a luglio",
      "1° acconto 2027",
      "INPS fissi maggio 2027",
      "Esce entro giugno",
      "IRAP a luglio 2027",
      "INPS fissi agosto e novembre 2027",
      "2° acconto 2027 dei soci",
      "2° acconto IRAP 2027",
      "Esce entro novembre",
    ])
      await expect.element(s.getByText(voce, { exact: true })).toBeVisible();
    await expect
      .element(s.getByText(/al mese fino a novembre 2027/))
      .toBeVisible();
  });

  it("shows nothing without the run's waterfall (the page keeps the table)", async () => {
    const d = calcolaSoldi(
      fiscaleDiProva(),
      tasseDiProva(),
      undefined,
    ) as DatiSoldi;
    const s = await render(<CascataTasse d={d} />);
    expect(s.container.textContent).toBe("");
  });
});
