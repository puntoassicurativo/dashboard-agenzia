import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { coloreMovimento } from "./coloriMovimenti";
import {
  chiave,
  ordinaOggetti,
  ordinaRighe,
  prossimoOrdine,
} from "./ordinaElenco";
import { type Elenco, ElencoCompleto } from "./Spiega";

// Invented figures: real agency numbers never go into the repository.
const movimenti: Elenco = {
  titolo: "Movimenti di prova",
  colonne: ["Data e descrizione", "Entrata", "Uscita", "Saldo"],
  colori: "movimenti",
  fisse: 1,
  righe: [
    ["Saldo al 31/12/2029", null, null, 1000],
    ["02/01/2030 entrata: polizza A", 300, null, 1300],
    ["15/02/2030 uscita: giroconto", null, 500, 800],
    ["03/01/2030 entrata: polizza B", 50, null, 850],
  ],
  totale: ["Totale del periodo", 350, 500, 850],
};

const testi = (screen: Awaited<ReturnType<typeof render>>) =>
  [...screen.container.querySelectorAll("tbody tr")].map(
    (tr) => tr.querySelector("td")?.textContent ?? "",
  );

describe("ordinaElenco", () => {
  it("reads dates, months and amounts as values that grow with time", () => {
    expect(chiave("15/02/2030 uscita")).toBeGreaterThan(
      chiave("31/01/2030 entrata") as number,
    );
    expect(chiave("2030-03-01")).toBe(20300301);
    expect(chiave("dicembre 2029")).toBeLessThan(
      chiave("gennaio 2030") as number,
    );
    expect(chiave(12.5)).toBe(12.5);
    expect(chiave("")).toBeNull();
    expect(chiave("Rossi")).toBe("Rossi");
  });

  it("amounts start from the largest, then the smallest, then back to the list's order", () => {
    const righe = movimenti.righe.slice(1);
    const primo = prossimoOrdine(null, 1, righe);
    expect(primo).toEqual({ colonna: 1, verso: "giu" });
    const secondo = prossimoOrdine(primo, 1, righe);
    expect(secondo).toEqual({ colonna: 1, verso: "su" });
    expect(prossimoOrdine(secondo, 1, righe)).toBeNull();
  });

  it("keeps the fixed rows on top, puts empty cells last and hides subtotals", () => {
    const righe = [
      ["Partenza", null],
      ["a", 10],
      ["= 2030", 40],
      ["b", null],
      ["c", 30],
    ];
    expect(
      ordinaRighe(righe, { colonna: 1, verso: "giu" }, 1).map((r) => r[0]),
    ).toEqual(["Partenza", "c", "a", "b"]);
    expect(
      ordinaRighe(righe, { colonna: 1, verso: "su" }, 1).map((r) => r[0]),
    ).toEqual(["Partenza", "a", "c", "b"]);
    expect(ordinaRighe(righe, null, 1)).toBe(righe);
  });

  it("sorts text from A to Z the Italian way and keeps ties in the list's order", () => {
    const xs = [
      { n: "zeta", v: 1 },
      { n: "Àlfa", v: 2 },
      { n: "beta", v: 1 },
    ];
    expect(
      ordinaOggetti(xs, (x) => x.n, { colonna: 0, verso: "su" }).map(
        (x) => x.n,
      ),
    ).toEqual(["Àlfa", "beta", "zeta"]);
    expect(
      ordinaOggetti(xs, (x) => x.v, { colonna: 0, verso: "giu" }).map(
        (x) => x.n,
      ),
    ).toEqual(["Àlfa", "zeta", "beta"]);
  });

  it("colours only the lists of bank movements", () => {
    expect(coloreMovimento(movimenti, 1, 300)).toContain("green");
    expect(coloreMovimento(movimenti, 2, 500)).toContain("red");
    expect(coloreMovimento(movimenti, 3, 850)).toBeUndefined();
    const importo = {
      colonne: ["Voce", "Importo"],
      colori: "movimenti" as const,
    };
    expect(coloreMovimento(importo, 1, -20)).toContain("red");
    expect(coloreMovimento(importo, 1, 20)).toContain("green");
    expect(
      coloreMovimento({ colonne: ["Voce", "Importo"] }, 1, -20),
    ).toBeUndefined();
  });
});

describe("ElencoCompleto", () => {
  it("sorts by a column when its heading is clicked, three clicks go back", async () => {
    const screen = await render(<ElencoCompleto elenco={movimenti} />);
    const data = screen.getByRole("button", { name: /Data e descrizione/ });
    expect(testi(screen)).toEqual([
      "Saldo al 31/12/2029",
      "02/01/2030 entrata: polizza A",
      "15/02/2030 uscita: giroconto",
      "03/01/2030 entrata: polizza B",
    ]);
    await data.click(); // most recent first, opening balance stays on top
    expect(testi(screen)).toEqual([
      "Saldo al 31/12/2029",
      "15/02/2030 uscita: giroconto",
      "03/01/2030 entrata: polizza B",
      "02/01/2030 entrata: polizza A",
    ]);
    expect(
      screen.container.querySelector("th")?.getAttribute("aria-sort"),
    ).toBe("descending");
    await data.click();
    expect(testi(screen)[1]).toBe("02/01/2030 entrata: polizza A");
    await data.click();
    expect(testi(screen)).toEqual(movimenti.righe.map((r) => r[0]));
  });

  it("shows entries in green and exits in red", async () => {
    const screen = await render(<ElencoCompleto elenco={movimenti} />);
    const celle = [
      ...screen.container.querySelectorAll("tbody tr"),
    ][1].querySelectorAll("td");
    expect(celle[1].className).toContain("text-green-700");
    const uscita = [
      ...screen.container.querySelectorAll("tbody tr"),
    ][2].querySelectorAll("td");
    expect(uscita[2].className).toContain("text-red-700");
    expect(uscita[3].className).not.toContain("text-red-700");
  });
});
