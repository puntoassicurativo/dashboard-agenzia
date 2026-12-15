import { describe, expect, it } from "vitest";

import { ricalcola } from "./calcoloCostiPrevisti";
import { vociPer } from "./MenuLato";
import { appenaIniziato, meseDiPartenza } from "./MeseCruscotto";
import { fattureSoci } from "./FattureSoci";
import { ruoloDa } from "./accesso";
import { simula } from "./simula";
import {
  datiDiProva,
  fiscaleDiProva,
  PARAMETRI_NUOVI,
  tasseDiProva,
} from "./soldiProva";
import { calcolaSoldi, type DatiSoldi } from "./useSoldi";
import { PARAMETRI_VECCHI, taxesLikeAgent } from "./tasse";
import fixture from "./tassePython.fixture.json";
import type { FatturaCassetto } from "./fattureUnite";

describe("one tax formula (general plan of 03/12/2026)", () => {
  it("gives the same figures as the Python run, to the cent, on every case of the fixture", () => {
    for (const c of fixture.casi) {
      const t = taxesLikeAgent(c.utile_fiscale, PARAMETRI_NUOVI, c.irap_in_piu);
      expect(t.irap, `IRAP su ${c.utile_fiscale}`).toBe(c.irap);
      expect(t.firstPartner, `socio su ${c.utile_fiscale}`).toBe(c.tasse_socio);
      expect(
        Math.round((t.firstPartner + t.secondPartner) * 100) / 100,
        `due soci su ${c.utile_fiscale}`,
      ).toBe(c.tasse_due_soci);
      expect(t.inps).toBe(c.inps_socio);
    }
  });

  it("keeps the formula of before when the run has no parameters yet", () => {
    // 50% of 170.000 = 85.000, INPS 24,48% on all of it, IRAP 3,9% of the profit
    const t = taxesLikeAgent(170000, PARAMETRI_VECCHI, 9999);
    expect(t.inps).toBe(20808);
    expect(t.irap).toBe(6630);
  });

  it("stops the INPS at the ceiling with the new rates", () => {
    const a = taxesLikeAgent(400000, PARAMETRI_NUOVI);
    const b = taxesLikeAgent(500000, PARAMETRI_NUOVI);
    expect(a.inps).toBe(b.inps);
  });
});

describe("Simula tasse and Soldi give the same figure", () => {
  it("with the expected costs as expenses: same taxes and same still to pay as the Soldi page", () => {
    const d = datiDiProva();
    const s = simula(
      d.r.utileSenzaPrevisti,
      d.r.voci.map((v) => ({
        label: v.riga.voce,
        amount: v.resta,
        flatRate: false,
      })),
      d.parametri,
      d.irapInPiu,
      { ritenute: d.r.ritenute, inpsPagati: d.r.inpsPagati },
    );
    expect(s.con.utile).toBe(d.r.utile);
    expect(s.con.tasse.total).toBe(d.r.tasse.total);
    expect(s.restaDaPagare).toBe(d.r.restaDaPagare);
  });

  it("subtracts the fixed INPS already paid, like Soldi (before, the two pages gave different figures)", () => {
    const d = datiDiProva();
    const s = simula(d.r.utileSenzaPrevisti, [], d.parametri, d.irapInPiu, {
      ritenute: d.r.ritenute,
      inpsPagati: d.r.inpsPagati,
    });
    const soldiSenzaCosti = ricalcola([], [], {
      utileSenzaPrevisti: d.r.utileSenzaPrevisti,
      ritenute: d.r.ritenute,
      inpsPagati: d.r.inpsPagati,
      mesiAlSaldo: 7,
      parametri: d.parametri,
      irapInPiu: d.irapInPiu,
    });
    expect(s.restaDaPagare).toBe(soldiSenzaCosti.restaDaPagare);
  });

  it("subtracts the IRAP advances already paid, the same in Soldi and Simula (accounting check of 03/12/2026)", () => {
    const t = tasseDiProva();
    const conAcconti = calcolaSoldi(
      fiscaleDiProva(),
      { ...t, dicembre: { ...t.dicembre!, acconti_irap_pagati: 1234.5 } },
      undefined,
    ) as DatiSoldi;
    const senza = datiDiProva();
    expect(conAcconti.r.accontiIrap).toBe(1234.5);
    expect(conAcconti.r.restaDaPagare).toBeCloseTo(
      senza.r.restaDaPagare - 1234.5,
      2,
    );
    const s = simula(
      conAcconti.r.utileSenzaPrevisti,
      conAcconti.r.voci.map((v) => ({
        label: v.riga.voce,
        amount: v.resta,
        flatRate: false,
      })),
      conAcconti.parametri,
      conAcconti.irapInPiu,
      {
        ritenute: conAcconti.r.ritenute,
        inpsPagati: conAcconti.r.inpsPagati,
        accontiIrap: conAcconti.r.accontiIrap,
      },
    );
    expect(s.restaDaPagare).toBe(conAcconti.r.restaDaPagare);
  });

  it("counts the taxes of the flat-rate person in the saving", () => {
    const d = datiDiProva();
    const conForfettario = simula(
      250000,
      [{ label: "x", amount: 10000, flatRate: true }],
      d.parametri,
      d.irapInPiu,
      { ritenute: 0, inpsPagati: 0 },
    );
    const senza = simula(
      250000,
      [{ label: "x", amount: 10000, flatRate: false }],
      d.parametri,
      d.irapInPiu,
      { ritenute: 0, inpsPagati: 0 },
    );
    // INPS 25% of 78% of 10.000 = 1.950, tax 5% of (7.800 - 1.950) = 292,50 (art. 1 c. 64 L. 190/2014)
    expect(senza.risparmio - conForfettario.risparmio).toBeCloseTo(2242.5, 2);
    expect(conForfettario.perVoce[0].risparmio).toBe(conForfettario.risparmio);
  });
});

describe("who sees what", () => {
  it("partners see Agenzia, Soldi and Da fare; the owner Controlli too; the staff Da fare", () => {
    const titoli = (r: Parameters<typeof vociPer>[0]) =>
      vociPer(r, false).map((v) => v.titolo);
    expect(titoli(ruoloDa([{ controlli: false }]))).toEqual([
      "Agenzia",
      "Soldi",
      "Da fare",
    ]);
    expect(titoli(ruoloDa([{ controlli: true }]))).toEqual([
      "Agenzia",
      "Soldi",
      "Da fare",
      "Controlli",
    ]);
    expect(titoli(ruoloDa([]))).toEqual(["Da fare"]);
  });

  it("block 6: without an explicit true a partner does not see Controlli", () => {
    expect(ruoloDa([{}])).toEqual({ socio: true, controlli: false });
    expect(ruoloDa([{ controlli: null }])).toEqual({
      socio: true,
      controlli: false,
    });
  });
});

describe("first days of the month", () => {
  const mesi = [
    { mese: "2026-11", parziale: false, fino_al: "2026-11-30" },
    { mese: "2026-12", parziale: true, fino_al: "2026-12-02" },
  ];
  it("opens the details on the month just closed in the first five days", () => {
    expect(meseDiPartenza(mesi).mese).toBe("2026-11");
    expect(appenaIniziato(mesi[1])).toBe(true);
  });
  it("opens on the running month from the sixth day", () => {
    const dopo = [mesi[0], { ...mesi[1], fino_al: "2026-12-06" }];
    expect(meseDiPartenza(dopo).mese).toBe("2026-12");
  });
});

describe("Fatture of the partners", () => {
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
  });
  it("opens on the invoices to pay and starts in November 2025", () => {
    const r = fattureSoci({
      "2025-10": { fatture: [f("2025-10-05", "da pagare", 10)] },
      "2025-11": { fatture: [f("2025-11-05", "pagata", 20)] },
      "2026-11": {
        fatture: [
          f("2026-11-27", "da pagare", 300),
          f("2026-11-02", "da verificare", 5),
        ],
      },
    });
    expect(r.daPagare.map((x) => x.importo)).toEqual([300]);
    expect(r.mesi.map((m) => m.mese)).toEqual(["2026-11", "2025-11"]);
  });
});
