/**
 * Test data for the money pages (Soldi, Simula tasse, Agenzia strip): invented figures, the rates written by the Python
 * run in tassePython.fixture.json (test_fase1.py), so the tests use the same parameters as the morning run.
 */
import type { Fiscale } from "./Fiscale";
import fixture from "./tassePython.fixture.json";
import type { ParametriTasse } from "./tasse";
import type { BloccoTasse } from "./TasseAnno";
import { calcolaSoldi, type DatiSoldi } from "./useSoldi";

export const PARAMETRI_NUOVI = fixture.parametri as unknown as ParametriTasse;

export const fiscaleDiProva = (): Fiscale =>
  ({
    anno: "2026",
    al: "2026-10",
    dal: "2026-01",
    mesi_usati: 10,
    da_gennaio: { utile_fiscale: 200000 },
    proiezione: { utile_fiscale: 250000 },
    obiettivo: 160000,
    soglia: 160000,
    costi_previsti: {
      voci: [
        {
          id: "a",
          voce: "Fattura inventata",
          importo: 40000,
          fonte: "prova",
          pagato: 0,
          resta: 40000,
        },
        {
          id: "b",
          voce: "Auto",
          importo: 20000,
          fonte: "prova",
          pagato: 0,
          resta: 20000,
        },
      ],
      totale: 60000,
      nota: "",
    },
    utile_fiscale_con_previsti: 190000,
    parametri_tasse: PARAMETRI_NUOVI,
    irap_in_piu_anno: 5000,
  }) as unknown as Fiscale;

export const tasseDiProva = (): BloccoTasse =>
  ({
    anno: "2026",
    al: "2026-10",
    calcolato_il: "2026-12-03",
    dicembre: { ritenute: 30000, inps_pagati: 4600 },
    mesi_al_saldo: 11,
    saldo_entro: "2027-11-30",
  }) as unknown as BloccoTasse;

export const datiDiProva = (): DatiSoldi =>
  calcolaSoldi(fiscaleDiProva(), tasseDiProva(), undefined) as DatiSoldi;
