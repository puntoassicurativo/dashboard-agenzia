import { describe, expect, it } from "vitest";

import { avviaMaschera } from "./ModoRiservato";
import { impostaNomi } from "./nomi";
import { MASCHERA, mascheraTesto, paroleRiservate } from "./riservato";

const M = MASCHERA;

describe("presentation mode (17/12/2026)", () => {
  it("hides amounts in every format the pages write", () => {
    expect(mascheraTesto("Provvigioni 142.059,44 €", null)).toBe(
      `Provvigioni ${M} €`,
    );
    expect(mascheraTesto("in tutto 3.759.749 €", null)).toBe(`in tutto ${M} €`);
    expect(mascheraTesto("rimborso di 98,06", null)).toBe(`rimborso di ${M}`);
    expect(mascheraTesto("98 €", null)).toBe(`${M} €`);
    expect(mascheraTesto("-1.234,50 €", null)).toBe(`${M} €`);
    expect(mascheraTesto("400k", null)).toBe(M);
    expect(mascheraTesto("1,2M", null)).toBe(M);
    expect(mascheraTesto("16 km", null)).toBe("16 km");
  });

  it("keeps percentages, years and dates", () => {
    expect(mascheraTesto("+1,7% sul 2025", null)).toBe("+1,7% sul 2025");
    expect(mascheraTesto("80,00 %", null)).toBe("80,00 %");
    expect(mascheraTesto("Dati al 16/12/2026 alle 18:45", null)).toBe(
      "Dati al 16/12/2026 alle 18:45",
    );
  });

  it("hides the private words the run sends, whole words only", () => {
    const parole = paroleRiservate("rossi|banca prova");
    expect(mascheraTesto("Subagente ROSSI, Banca Prova", parole)).toBe(
      `Subagente ${M}, ${M}`,
    );
    expect(mascheraTesto("Rossini resta", parole)).toBe("Rossini resta");
    expect(paroleRiservate("")).toBeNull();
    expect(paroleRiservate("(rotta")).toBeNull();
  });

  it("masks the page and the texts drawn afterwards", async () => {
    impostaNomi({ riservate: "rossi" });
    const box = document.createElement("div");
    box.innerHTML = `<p title="Totale 1.000,00 €">Rossi 2.500,00 €</p>`;
    document.body.appendChild(box);
    const ferma = avviaMaschera(box);
    try {
      expect(box.textContent).toBe(`${M} ${M} €`);
      expect(box.querySelector("p")?.getAttribute("title")).toBe(
        `Totale ${M} €`,
      );
      const nuovo = document.createElement("span");
      nuovo.textContent = "poi 12.345 €";
      box.appendChild(nuovo);
      await new Promise((r) => setTimeout(r, 0));
      expect(nuovo.textContent).toBe(`poi ${M} €`);
      const testo = nuovo.firstChild as Text;
      testo.nodeValue = "cambiato 77,10";
      await new Promise((r) => setTimeout(r, 0));
      expect(nuovo.textContent).toBe(`cambiato ${M}`);
      // names that arrive after the page was drawn: everything is masked again
      const tardi = document.createElement("b");
      tardi.textContent = "Bianchi";
      box.appendChild(tardi);
      await new Promise((r) => setTimeout(r, 0));
      expect(tardi.textContent).toBe("Bianchi");
      impostaNomi({ riservate: "rossi|bianchi" });
      await new Promise((r) => setTimeout(r, 700));
      expect(tardi.textContent).toBe(M);
    } finally {
      ferma();
      box.remove();
      impostaNomi(null);
    }
  });
});
