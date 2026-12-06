/**
 * "Controlli" (general plan of 02-03/12/2026, phase 2): the owner's area. Everything that leaves the partners' view
 * comes here, nothing is lost: upload of files, the complete invoices (outflows without an invoice, on their way, to
 * check), staff, withholdings, mortgages, broker statements, checks and corrections, decade check H, the questions for
 * the studio, the taxable profit and the taxes in full. On top "Da guardare": the checks waiting for the owner.
 * The database keeps the same split (migration 20261203120000, utile_accesso.controlli).
 */
import { useLocation } from "react-router";

import { PerControlli } from "./accesso";
import { ControlliMese } from "./Andamento";
import { EstrattiBroker } from "./AmministrazionePagine";
import { CaricaFile } from "./CaricaFile";
import { UtileFiscaleSolo } from "./CruscottoDettaglio";
import { DaDecidere } from "./DaDecidere";
import { Fatture } from "./Fatture";
import { chiedeIndietro, Indietro } from "./Indietro";
import { Lato } from "./Lato";
import { Mutui } from "./Mutui";
import { PerLoStudio } from "./PerLoStudio";
import { Personale } from "./Personale";
import { Ritenute } from "./Ritenute";
import { SezionePage } from "./Sezioni";
import { TasseAnno } from "./TasseAnno";

/** Plan v5 (block 4): Controlli is a menu page; opened from another page (Fatture of Soldi) it shows "‹ Indietro". */
const IndietroSeChiesto = () =>
  chiedeIndietro(useLocation().state) ? <Indietro poi="/soldi" /> : null;

export const ControlliPagina = () => (
  <PerControlli>
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-0 md:pt-0">
      <IndietroSeChiesto />
      <h1 className="text-2xl font-semibold text-pa-blu">Controlli</h1>
      <div className="mt-3">
        <DaDecidere per="controlli" />
      </div>
    </div>
    <Lato
      base="/controlli"
      voci={[
        { chiave: "fatture", titolo: "Fatture", elemento: <Fatture /> },
        {
          chiave: "carica-file",
          titolo: "Carica file",
          elemento: <CaricaFile />,
        },
        { chiave: "personale", titolo: "Personale", elemento: <Personale /> },
        { chiave: "ritenute", titolo: "Ritenute", elemento: <Ritenute /> },
        { chiave: "mutui", titolo: "Mutui", elemento: <Mutui /> },
        {
          chiave: "broker",
          titolo: "Estratti broker",
          elemento: <EstrattiBroker />,
        },
        {
          chiave: "correzioni",
          titolo: "Controlli e correzioni",
          elemento: <ControlliMese />,
        },
        {
          chiave: "decade",
          titolo: "Decade H",
          elemento: (
            <div className="mx-auto w-full max-w-6xl px-4 pb-28 md:px-0 md:pb-8">
              <SezionePage sezione="H" dentro />
            </div>
          ),
        },
        {
          chiave: "studio",
          titolo: "Per lo studio",
          elemento: <PerLoStudio />,
        },
        {
          chiave: "utile-fiscale",
          titolo: "Utile fiscale",
          elemento: <UtileFiscaleSolo />,
        },
        {
          chiave: "tasse",
          titolo: "Tasse per esteso",
          elemento: <TasseAnno />,
        },
      ]}
    />
  </PerControlli>
);
