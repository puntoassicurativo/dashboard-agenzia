/** Tests of the improvement plan v5 (05/12/2026), block 10: renewals by point of sale and producer. Invented data. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import {
  contoPeriodo,
  periodoRinnovi,
  type RinnoviInfo,
  type RinnoviMese,
  tasso,
} from "./rinnovi";
import { RinnoviPerPunto } from "./RinnoviPerPunto";
import { type PerseMese, persePer, quadroRinnovi } from "./rinnoviPunti";

const c = (scadenza: number, rinnovate: number, tolte: number) => ({
  scadenza,
  rinnovate,
  tolte,
  motivi: {},
});

// two of "our" points, a sub-agent and a broker, invented names
const MESE = (k: number): RinnoviMese => ({
  auto: c(30 * k, 24 * k, 2 * k),
  re: c(10 * k, 9 * k, 0),
  per_punto: {
    auto: {
      "PUNTO A": [20 * k, 16 * k, 2 * k],
      "PUNTO B": [10 * k, 8 * k, 0],
      "SUB INVENTATO": [10 * k, 3 * k, 0],
      "BROKER INVENTATO": [5 * k, 4 * k, 0],
    },
    re: { "PUNTO A": [10 * k, 9 * k, 0] },
  },
  per_produttore: {
    auto: {
      "PRODUTTORE X": [30 * k, 24 * k, 2 * k],
      "PRODUTTORE Y": [15 * k, 7 * k, 0],
    },
    re: { "PRODUTTORE X": [10 * k, 9 * k, 0] },
  },
});

const DATI: Record<string, RinnoviMese> = {
  "2030-01": MESE(1),
  "2030-02": MESE(2),
  "2029-01": MESE(1),
  "2029-02": MESE(1),
};
const TIPI = {
  "PUNTO A": "nostro",
  "PUNTO B": "nostro",
  "SUB INVENTATO": "subagente",
  "BROKER INVENTATO": "broker",
} as const;
const INFO: RinnoviInfo = {
  fino_a: "2030-02",
  dati_al: "2030-05-01",
  giorni_chiusura: 60,
  finestra_giorni: 200,
  riferimento: "",
  fonte: "",
  per_punto: true,
  tipi_punto: { ...TIPI },
};

describe("renewals by point of sale", () => {
  const p = periodoRinnovi("anno", "", "2030-02")!;

  it("our points together give the same rate as the tile", () => {
    const q = quadroRinnovi(DATI, p.mesi, p.mesiAp, "insieme", "punto", {
      ...TIPI,
    });
    expect(tasso(q.nostri)).toBe(tasso(contoPeriodo(DATI, p.mesi, "insieme")));
  });

  it("the average counts every point, sub-agents and brokers too", () => {
    const q = quadroRinnovi(DATI, p.mesi, p.mesiAp, "auto", "punto", {
      ...TIPI,
    });
    // due 45 x 3 = 135, removed 6, renewed 31 x 3 = 93
    expect(q.media).toEqual(c(135, 93, 6));
    expect(q.barre.map((b) => b.nome)).toEqual([
      "PUNTO A",
      "PUNTO B",
      "SUB INVENTATO",
      "BROKER INVENTATO",
    ]);
    const sub = q.barre.find((b) => b.nome === "SUB INVENTATO")!;
    expect(sub.tipo).toBe("subagente");
    expect(sub.tasso).toBe(30);
    expect(sub.perse).toBe(21);
  });

  it("by producer, no kind of point", () => {
    const q = quadroRinnovi(
      DATI,
      p.mesi,
      p.mesiAp,
      "insieme",
      "produttore",
      {},
    );
    expect(q.barre[0].nome).toBe("PRODUTTORE X");
    expect(q.barre[0].tipo).toBeNull();
  });

  it("the lost list of a bar keeps its point, line and months", () => {
    const perse: Record<string, PerseMese> = {
      "2030-01": {
        perse: [
          {
            linea: "auto",
            punto: "PUNTO A",
            produttore: "PRODUTTORE X",
            polizza: "1",
            scadenza: "2030-01-10",
            nome: "A",
            compagnia: "C",
            stato: "*",
          },
          {
            linea: "re",
            punto: "PUNTO A",
            produttore: "PRODUTTORE X",
            polizza: "2",
            scadenza: "2030-01-11",
            nome: "B",
            compagnia: null,
            stato: "I",
          },
          {
            linea: "auto",
            punto: "PUNTO B",
            produttore: "PRODUTTORE Y",
            polizza: "3",
            scadenza: "2030-01-12",
            nome: "C",
            compagnia: null,
            stato: "*",
          },
        ],
      },
      "2029-12": {
        perse: [
          {
            linea: "auto",
            punto: "PUNTO A",
            produttore: "PRODUTTORE X",
            polizza: "4",
            scadenza: "2029-12-10",
            nome: "D",
            compagnia: null,
            stato: "*",
          },
        ],
      },
    };
    expect(
      persePer(perse, ["2030-01"], "auto", "punto", "PUNTO A").map(
        (x) => x.polizza,
      ),
    ).toEqual(["1"]);
    expect(
      persePer(perse, ["2030-01"], "insieme", "produttore", "PRODUTTORE X").map(
        (x) => x.polizza,
      ),
    ).toEqual(["1", "2"]);
  });
});

describe("RinnoviPerPunto", () => {
  const p = periodoRinnovi("anno", "", "2030-02")!;
  const monta = (info: RinnoviInfo) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RinnoviPerPunto dati={DATI} info={info} p={p} />
      </QueryClientProvider>,
    );

  it("switch off: nothing", async () => {
    const screen = await monta({ ...INFO, per_punto: undefined });
    expect(screen.container.textContent).toBe("");
  });

  it("switch on: a bar per point, the average and the producers on a tap", async () => {
    const screen = await monta(INFO);
    await expect.element(screen.getByText("Chi rinnova poco")).toBeVisible();
    await expect.element(screen.getByText("SUB INVENTATO")).toBeVisible();
    await expect.element(screen.getByText("30,0%").first()).toBeVisible();
    await screen.getByRole("button", { name: "Produttore" }).click();
    await expect.element(screen.getByText("PRODUTTORE Y")).toBeVisible();
  });
});
