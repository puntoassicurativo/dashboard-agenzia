import { describe, expect, it } from "vitest";

import { daCassetto } from "./fattureCassetto";

// Invented invoice: 2026, no outflow in the bank, paid with a card by the partners' rule (27/11/2026).
describe("invoices paid with a card, to match from 2027", () => {
  it("shows as paid with the card, with the reason", () => {
    const r = daCassetto(
      {
        fornitore: "Fornitore Inventato",
        numero: "1",
        data: "2026-03-10",
        ritenuta: null,
        totale: 122,
        stato: "pagata",
        pagato_con: "carta_da_riscontrare",
        categoria: "fornitore",
      },
      0,
    );
    expect(r.stato).toBe("pagata");
    expect(r.pagata).toBe("carta (da riscontrare)");
    expect(r.spiega.cosa).toContain("dal 2027");
    expect(r.spiega.fonte).toContain("regola dei soci");
  });
});
