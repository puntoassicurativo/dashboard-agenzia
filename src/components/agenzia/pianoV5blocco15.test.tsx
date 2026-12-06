/** Tests of the improvement plan v5 (05/12/2026), block 15: the person's menu and "Cosa manca". Invented data only. */
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { daScadenza } from "./CaricaFile";
import { cosaManca, oggiLocale, temaDi } from "./cosaManca";
import { frase, RigheCosaManca } from "./CosaMancaFile";
import type { RigaLato } from "./datiLati";
import { iniziale, ruoloPersona } from "./MenuPersona";
import type { DatiCosa } from "./TueCose";

const R = (
  chiave: string,
  cosa: string,
  scadenza: string,
  extra: Partial<DatiCosa> = {},
  fatto = false,
): RigaLato<DatiCosa> => ({
  sezione: "SCA",
  chiave,
  gruppo: scadenza.slice(0, 7),
  ordine: Number(scadenza.replace(/-/g, "")),
  dati: { scadenza, cosa, stato: "da fare", chi: "Persona Uno", ...extra },
  attiva: true,
  fatto,
  nota: null,
  modificato_da: null,
  modificato_il: null,
});

const OGGI = "2030-12-07";

describe("person's menu", () => {
  it("names the role from utile_accesso", () => {
    expect(ruoloPersona(undefined)).toBe("");
    expect(ruoloPersona({ socio: true, controlli: true })).toBe(
      "accesso completo",
    );
    expect(ruoloPersona({ socio: true, controlli: false })).toBe("socio");
    expect(ruoloPersona({ socio: false, controlli: false })).toBe("collega");
  });

  it("takes the initial from the name", () => {
    expect(iniziale("  mario rossi")).toBe("M");
    expect(iniziale("")).toBe("?");
    expect(iniziale(undefined)).toBe("?");
  });
});

describe("Cosa manca, the rules", () => {
  it("knows which rows are files", () => {
    expect(temaDi("Estratto Banca A (1 e 2) di lunedì 07/12")).toBe("banca");
    expect(temaDi("Estratti conto di 2030-11 da scaricare (A, B)")).toBe(
      "banca",
    );
    expect(temaDi("Estratti conto broker di 2030-11")).toBeNull();
    expect(temaDi("File della decade del 30/11 da Newage")).toBe("decade");
    expect(temaDi("Fatture di 2030-11 dal cassetto fiscale (XML)")).toBe(
      "cassetto",
    );
    expect(temaDi("Zip delle fatture del cassetto fiscale")).toBe("cassetto");
    expect(temaDi("Cedolini di 2030-11 dallo studio")).toBe("cedolini");
    expect(
      temaDi("Mail dello studio per l'F24 del 16 (ritenute e contributi)"),
    ).toBe("studio_f24");
    expect(temaDi("F24 del 16 (ritenute, contributi, IRPEF dipendenti)")).toBe(
      null,
    );
    expect(temaDi("Mail della decade del 30/11 ai subagenti")).toBeNull();
  });

  it("lists only open rows that are due, for the themes asked, oldest first", () => {
    const righe = [
      R("a", "Estratto Banca A (1 e 2) di lunedì 07/12", "2030-12-07"),
      R("b", "Estratto Banca B (3 e 4) di novembre 2030", "2030-12-02"),
      R("c", "Estratto Banca A (1 e 2) di lunedì 14/12", "2030-12-14"),
      R("d", "File della decade del 30/11 da Newage", "2030-12-03"),
      R(
        "e",
        "Fatture di 2030-11 dal cassetto fiscale (XML)",
        "2030-12-05",
        {},
        true,
      ),
      R("f", "Cedolini di 2030-11 dallo studio", "2030-12-01", {
        stato: "fatto (visto in automatico)",
      }),
    ];
    const m = cosaManca(righe, ["banca", "cassetto", "cedolini"], OGGI);
    expect(m.map((x) => x.chiave)).toEqual(["b", "a"]);
    expect(m[0].ritardo).toBe(true);
    expect(m[1].ritardo).toBe(false);
    expect(cosaManca(righe, ["decade"], OGGI).map((x) => x.chiave)).toEqual([
      "d",
    ]);
  });

  it("says which file, who sends it and what waits for it", () => {
    const [b] = cosaManca(
      [R("b", "Fatture di 2030-11 dal cassetto fiscale (XML)", "2030-12-05")],
      ["cassetto"],
      OGGI,
    );
    expect(frase(b)).toBe(
      "Fatture di novembre 2030 dal cassetto fiscale (XML): se ne occupa Persona Uno, era per il 05/12/2030. Aspettano questo file le fatture del mese e i costi per competenza.",
    );
    expect(frase(b, "persona uno")).toContain(": tocca a te, era per");
    const [c] = cosaManca(
      [R("c", "Cedolini di 2030-11", "2030-12-07", { chi: "" })],
      ["cedolini"],
      OGGI,
    );
    expect(frase(c)).toBe(
      "Cedolini di novembre 2030, è per oggi. Aspettano questo file il costo del personale del mese.",
    );
  });

  it("uses the local date", () => {
    expect(oggiLocale(new Date(2030, 0, 3, 0, 30))).toBe("2030-01-03");
  });

  it("finds the upload of the new bank rows of block 5", () => {
    const s = daScadenza(
      {
        cosa: "Estratto Banca B (3 e 4) di novembre 2030",
        scadenza: "2030-12-02",
        stato: "da fare",
        dettaglio: "",
      },
      "k",
    );
    expect(s?.tipo).toBe("banca");
    expect(s?.sotto).toBe("banca_b");
    expect(
      daScadenza(
        {
          cosa: "Estratto Banca A (1 e 2) di lunedì 07/12",
          scadenza: "2030-12-07",
          stato: "da fare",
          dettaglio: "",
        },
        "k",
      )?.sotto,
    ).toBe("banca_a");
  });
});

describe("Cosa manca, the line", () => {
  const FILE = cosaManca(
    [
      R("d", "File della decade del 30/11 da Newage", "2030-12-03"),
      R("b", "Estratto Banca B (3 e 4) di novembre 2030", "2030-12-02"),
    ],
    ["banca", "decade"],
    OGGI,
  );

  it("shows nothing when nothing is missing", async () => {
    const s = await render(
      <MemoryRouter>
        <div data-testid="vuoto">
          <RigheCosaManca file={[]} carica />
        </div>
      </MemoryRouter>,
    );
    expect(s.getByTestId("vuoto").element().textContent).toBe("");
  });

  it("lists the files with the upload link only for the Controlli area", async () => {
    const s = await render(
      <MemoryRouter>
        <RigheCosaManca file={FILE} carica />
      </MemoryRouter>,
    );
    await expect
      .element(s.getByText("Alcuni numeri aspettano 2 file"))
      .toBeVisible();
    const link = s.getByRole("link", { name: "Carica" }).first();
    expect(link.element().getAttribute("href")).toBe(
      "/controlli/carica-file?tipo=banca&data=banca_b",
    );
    const s2 = await render(
      <MemoryRouter>
        <RigheCosaManca file={FILE.slice(0, 1)} carica={false} />
      </MemoryRouter>,
    );
    await expect
      .element(s2.getByText("Un numero aspetta un file"))
      .toBeVisible();
    expect(s2.container.querySelectorAll("a").length).toBe(0);
  });
});
