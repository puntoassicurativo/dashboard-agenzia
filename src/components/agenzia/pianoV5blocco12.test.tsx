/** Tests of the improvement plan v5 (05/12/2026), block 12: Esporta in every list. Invented data only. */
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { Esporta } from "./Esporta";
import { Esportabile } from "./Esportabile";
import {
  cellaCsv,
  colonneNumeriche,
  csvDa,
  datiDaTabella,
  nomeFile,
  testoCella,
} from "./esportaDati";
import { elencoFatture, filtriFatture } from "./esportaFatture";
import { elencoSchede, elencoScadenze } from "./esportaLati";
import { EsportaPermesso } from "./esportaPermesso";
import type { Fattura } from "./fattureUnite";
import { ElencoCompleto, type Elenco } from "./Spiega";
import { StampaPagina } from "./StampaPagina";

const conPermesso = (figli: ReactNode, attivo = true) => (
  <EsportaPermesso.Provider value={{ attivo, chi: "Socio Inventato" }}>
    {figli}
  </EsportaPermesso.Provider>
);

/** Captures what the CSV download would save. */
const catturaCsv = () => {
  const blob: Blob[] = [];
  vi.spyOn(URL, "createObjectURL").mockImplementation((b) => {
    blob.push(b as Blob);
    return "blob:prova";
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  // text() drops the BOM: the bytes say it is there
  return async () => {
    const b = new Uint8Array(await blob[0].arrayBuffer());
    expect([...b.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    return blob[0].text();
  };
};

beforeEach(() => {
  vi.spyOn(window, "print").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.classList.remove("stampa-foglio");
});

describe("CSV for Italian Excel", () => {
  it("semicolons, comma decimals without thousands dot, BOM, quotes only where needed", () => {
    const csv = csvDa({
      titolo: "Prova",
      colonne: ["Fornitore", "Importo"],
      righe: [
        ["Rossi; Bianchi", 1234.5],
        ['Ditta "Uno"', -12.3],
      ],
      totale: ["Totale", 1222.2],
    });
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Fornitore;Importo",
      '"Rossi; Bianchi";1234,50',
      '"Ditta ""Uno""";-12,30',
      "Totale;1222,20",
      "",
    ]);
  });

  it("numbers written by the page become numbers again, codes with leading zeros stay text", () => {
    expect(cellaCsv("1.234,56 €")).toBe("1234,56");
    expect(cellaCsv("-1.305")).toBe("-1305");
    expect(cellaCsv("0000136688")).toBe("0000136688");
    expect(cellaCsv("+3,4%")).toBe("+3,4%");
    expect(cellaCsv("05/12/2030")).toBe("05/12/2030");
  });

  it("file name without accents and spaces, with the date", () => {
    expect(nomeFile("Ritenute d'acconto", "csv", new Date(2030, 0, 5))).toBe(
      "ritenute-d-acconto_2030-01-05.csv",
    );
  });
});

describe("printed sheet", () => {
  it("thousands dot also under 10.000, only the columns of figures on the right", () => {
    expect(testoCella(5237.91)).toBe("5.237,91");
    expect(
      colonneNumeriche({
        titolo: "x",
        colonne: ["Data", "Fornitore", "Importo", "Quota", "Stato"],
        righe: [
          ["01/12/2030", "Uno", 10, "+3,4%", "pagata"],
          ["02/12/2030", "Due", null, "", ""],
        ],
        totale: ["Totale (2)", "", 10, "", ""],
      }),
    ).toEqual([false, false, true, true, false]);
  });
});

describe("reading a table of the page", () => {
  it("heading without the sort arrows, rows as shown, spanning cells kept aligned, total from tfoot", () => {
    const t = document.createElement("table");
    t.innerHTML = `<thead><tr><th>Mese <span>↕︎</span></th><th>Importo ↓︎</th></tr></thead>
      <tbody><tr><th colspan="2">Entrate</th></tr><tr><td>gennaio</td><td>1.000,00</td></tr><tr><td></td><td></td></tr></tbody>
      <tfoot><tr><td>Totale</td><td>1.000,00</td></tr></tfoot>`;
    expect(datiDaTabella(t)).toEqual({
      colonne: ["Mese", "Importo"],
      righe: [
        ["Entrate", ""],
        ["gennaio", "1.000,00"],
      ],
      totale: ["Totale", "1.000,00"],
    });
  });
});

describe("Esporta button", () => {
  const ELENCO = {
    colonne: ["Nome", "Importo"],
    righe: [["Uno", 10]],
  };

  it("only for the owner and the partners: without permission nothing", async () => {
    const screen = await render(
      conPermesso(<Esporta titolo="Prova" elenco={ELENCO} />, false),
    );
    expect(screen.container.textContent).toBe("");
  });

  it("PDF: the agency sheet with title, filters and who printed it, then the browser's print; gone after printing", async () => {
    const screen = await render(
      conPermesso(
        <Esporta
          titolo="Elenco di prova"
          filtri="solo il mese"
          datiAl="04/12/2030"
          elenco={ELENCO}
        />,
      ),
    );
    await screen.getByRole("button", { name: "Esporta" }).click();
    await screen.getByRole("menuitem", { name: "PDF da stampare" }).click();
    const foglio = document.querySelector("[data-testid=foglio-stampa]");
    expect(foglio?.parentElement).toBe(document.body);
    expect(foglio?.textContent).toContain("Elenco di prova");
    expect(foglio?.textContent).toContain("solo il mese");
    expect(foglio?.textContent).toContain("dati al 04/12/2030");
    expect(foglio?.textContent).toContain("da Socio Inventato");
    expect(foglio?.textContent).toContain("10,00");
    expect(document.documentElement.classList.contains("stampa-foglio")).toBe(
      true,
    );
    await vi.waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    window.dispatchEvent(new Event("afterprint"));
    await vi.waitFor(() =>
      expect(document.querySelector("[data-testid=foglio-stampa]")).toBeNull(),
    );
    expect(document.documentElement.classList.contains("stampa-foglio")).toBe(
      false,
    );
  });

  it("Excel from a page table: the rows in the order the user sorted them", async () => {
    const leggi = catturaCsv();
    const elenco: Elenco = {
      titolo: "Movimenti",
      colonne: ["Voce", "Importo"],
      righe: [
        ["Alfa", 30],
        ["Beta", 10],
        ["Gamma", 20],
      ],
    };
    const screen = await render(
      conPermesso(<ElencoCompleto elenco={elenco} />),
    );
    await screen.getByRole("button", { name: /Importo/ }).click();
    await screen.getByRole("button", { name: "Esporta" }).click();
    await screen.getByRole("menuitem", { name: "Excel" }).click();
    const righe = (await leggi()).trim().split("\r\n");
    expect(righe[0]).toBe("Voce;Importo");
    // first click on an amount column: largest first, as on the screen
    expect(righe.slice(1)).toEqual(["Alfa;30,00", "Gamma;20,00", "Beta;10,00"]);
  });

  it("Esportabile reads the table inside it at the click", async () => {
    const leggi = catturaCsv();
    const screen = await render(
      conPermesso(
        <Esportabile titolo="Mutui" testa={<h2>Anno per anno</h2>}>
          <table>
            <thead>
              <tr>
                <th>Anno</th>
                <th>Interessi</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>2030</td>
                <td>1.234,56</td>
              </tr>
            </tbody>
          </table>
        </Esportabile>,
      ),
    );
    await expect.element(screen.getByText("Anno per anno")).toBeVisible();
    await screen.getByRole("button", { name: "Esporta" }).click();
    await screen.getByRole("menuitem", { name: "Excel" }).click();
    expect(await leggi()).toBe("Anno;Interessi\r\n2030;1234,56\r\n");
  });
});

describe("PDF della pagina", () => {
  it("copies the page under the agency head, without buttons and pickers", async () => {
    const screen = await render(
      conPermesso(
        <div data-pagina>
          <div data-no-stampa>
            <h1>Agenzia</h1>
            <StampaPagina titolo="Agenzia" datiAl="04/12/2030" />
          </div>
          <p>Utile previsto 123.456 €</p>
        </div>,
      ),
    );
    await screen.getByRole("button", { name: "PDF della pagina" }).click();
    const foglio = document.querySelector("[data-testid=foglio-pagina]");
    expect(foglio?.textContent).toContain("Utile previsto 123.456 €");
    expect(foglio?.textContent).toContain("dati al 04/12/2030");
    expect(foglio?.querySelector("button")).toBeNull();
    await vi.waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    window.dispatchEvent(new Event("afterprint"));
    await vi.waitFor(() =>
      expect(document.querySelector("[data-testid=foglio-pagina]")).toBeNull(),
    );
  });
});

describe("lists built from the data", () => {
  const fattura = (p: Partial<Fattura>): Fattura =>
    ({
      chiave: "k",
      data: "2030-11-03",
      mese: "2030-11",
      tipo: "subagenti",
      fornitore: "Fornitore Inventato",
      dettaglio: "n. 1",
      importo: 100,
      ritenuta: 10,
      stato: "pagata",
      pagata: "05/11/2030",
      ...p,
    }) as Fattura;

  it("invoices: every column also from the phone, total of amounts and withholdings", () => {
    const e = elencoFatture([
      fattura({}),
      fattura({ importo: 50.5, ritenuta: null }),
    ]);
    expect(e.colonne).toContain("Dettaglio");
    expect(e.righe[0][0]).toBe("03/11/2030");
    expect(e.totale).toEqual(["Totale (2)", "", "", "", 150.5, 10, "", ""]);
    expect(
      filtriFatture({
        tipo: "tutte",
        stato: "da pagare",
        mese: "",
        cerca: " rossi ",
      }),
    ).toBe('filtri: stato da pagare, fornitore "rossi"');
  });

  it("cards of a Da fare list: fields in the agent's order, money as numbers, the message out", () => {
    const e = elencoSchede(
      [
        {
          dati: {
            Cliente: "ROSSI MARIO",
            _campi: ["Cliente", "Polizza", "Premio", "Mesi"],
            Polizza: "0000136688",
            Premio: 321.5,
            Mesi: 4,
            telefono: "39333",
            testo: "messaggio pronto",
          },
          gruppo: "PUNTO NORD",
          fatto: false,
          nota: null,
          attiva: true,
        },
      ],
      "Cliente",
      (k) => k === "Premio",
    );
    expect(e.colonne).toEqual([
      "Cliente",
      "Gruppo",
      "Polizza",
      "Premio",
      "Mesi",
      "Telefono",
      "Fatto",
      "Nota",
    ]);
    expect(e.righe[0]).toEqual([
      "ROSSI MARIO",
      "PUNTO NORD",
      "0000136688",
      321.5,
      "4",
      "+39333",
      "",
      "",
    ]);
  });

  it("deadlines from the nearest, done ones said as done", () => {
    const e = elencoScadenze([
      {
        dati: {
          scadenza: "2030-12-16",
          cosa: "F24",
          stato: "da fare",
          dettaglio: "",
        },
        fatto: true,
        nota: null,
      },
      {
        dati: {
          scadenza: "2030-12-02",
          cosa: "Banca B",
          stato: "da fare",
          dettaglio: "",
        },
        fatto: false,
        nota: "ok",
      },
    ]);
    expect(e.righe.map((r) => [r[1], r[3]])).toEqual([
      ["Banca B", "da fare"],
      ["F24", "fatto"],
    ]);
  });
});
