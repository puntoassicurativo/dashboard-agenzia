import { describe, expect, it } from "vitest";

import { cosaDaFare } from "./DaFare";
import { conChi, inizioNuove, isNuova, riassuntoLista } from "./chiNuove";

// Invented data and names: real people and figures never go into the repository.
const oggi = new Date("2030-04-16T12:00:00");

describe("rows new this week", () => {
  it("counts a row first seen in the last seven days as new, an older one as not new", () => {
    expect(inizioNuove(oggi)).toBe("2030-04-09");
    expect(isNuova("2030-04-16", oggi)).toBe(true);
    expect(isNuova("2030-04-09", oggi)).toBe(true);
    expect(isNuova("2030-04-08", oggi)).toBe(false);
  });

  it("treats a missing first-seen date as not new", () => {
    expect(isNuova(null, oggi)).toBe(false);
    expect(isNuova(undefined, oggi)).toBe(false);
  });

  it("crosses the month boundary correctly", () => {
    expect(inizioNuove(new Date("2030-03-03T08:00:00"))).toBe("2030-02-24");
  });
});

describe("list summary", () => {
  it("adds the new rows and the person after the count", () => {
    expect(riassuntoLista("12 da fare su 30", 3, "Persona")).toBe(
      "12 da fare su 30 · 3 nuove · Persona",
    );
    expect(riassuntoLista("12 da fare su 30", 1, "Persona")).toBe(
      "12 da fare su 30 · 1 nuova · Persona",
    );
  });

  it("leaves out zero new rows and a missing or empty person", () => {
    expect(riassuntoLista("5 righe", 0, undefined)).toBe("5 righe");
    expect(riassuntoLista("5 righe", null, "  ")).toBe("5 righe");
    expect(riassuntoLista("5 righe", 2, 42)).toBe("5 righe · 2 nuove");
  });
});

describe("who handles a deadline", () => {
  it("writes the person after the deadline line of what needs doing now", () => {
    const voci = cosaDaFare(
      oggi,
      [],
      [],
      [
        {
          scadenza: "2030-04-16",
          cosa: "F24 del 16",
          stato: "da fare",
          chi: "Persona",
        },
        { scadenza: "2030-04-17", cosa: "Senza nome", stato: "da fare" },
      ],
    );
    expect(voci).toEqual([
      "16/04/2030 F24 del 16 (da fare) · Persona",
      "17/04/2030 Senza nome (da fare)",
    ]);
  });

  it("does not add a separator for an empty person", () => {
    expect(conChi("riga", "")).toBe("riga");
    expect(conChi("riga", null)).toBe("riga");
  });
});
