import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { CostiPrevisti } from "./CostiPrevisti";

// In-memory stand-in for the costi_previsti table and the sales names (invented data). RLS is simulated with
// `socio`: a user outside utile_accesso reads no rows.
const db = vi.hoisted(() => ({
  socio: true,
  rows: [] as Record<string, unknown>[],
  inserts: [] as Record<string, unknown>[],
  updates: [] as { id: string; patch: Record<string, unknown> }[],
}));

vi.mock("../atomic-crm/providers/supabase/supabase", () => {
  const lettura = (table: string) => {
    const filtri: [string, unknown][] = [];
    const risposta = () =>
      Promise.resolve({
        data:
          table === "sales"
            ? [{ user_id: "u1", first_name: "Socio", last_name: "Prova" }]
            : db.socio
              ? db.rows.filter((r) => filtri.every(([k, v]) => r[k] === v))
              : [],
        error: null,
      });
    const q = {
      eq: (k: string, v: unknown) => {
        filtri.push([k, v]);
        return q;
      },
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
        risposta().then(ok, ko),
    };
    return q;
  };
  return {
    getSupabaseClient: () => ({
      from: (table: string) => ({
        select: () => lettura(table),
        insert: (row: Record<string, unknown>) => {
          db.inserts.push(row);
          db.rows = [
            ...db.rows,
            {
              ...row,
              id: `n${db.inserts.length}`,
              chi: "u1",
              quando: "2030-12-01T09:00:00Z",
            },
          ];
          return Promise.resolve({ error: null });
        },
        update: (patch: Record<string, unknown>) => ({
          eq: (_k: string, id: string) => {
            db.updates.push({ id, patch });
            db.rows = db.rows.map((r) =>
              r.id === id ? { ...r, ...patch } : r,
            );
            return Promise.resolve({ error: null });
          },
        }),
      }),
    }),
  };
});

const RIGA = {
  id: "a",
  anno: 2030,
  voce: "Fattura del consulente",
  importo: 40000,
  mese: 12,
  cerca: "rossi",
  pagato_a_mano: null,
  nota: "detto dal socio",
  chi: null,
  quando: "2030-11-30T10:00:00Z",
  annullata: false,
};

const mostra = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CostiPrevisti
        anno={2030}
        giro={[
          {
            id: "a",
            voce: "Fattura del consulente",
            importo: 40000,
            cerca: "rossi",
            pagato_banca: 12000,
            pagato: 12000,
            resta: 28000,
          },
        ]}
        utileSenzaPrevisti={250000}
        ritenute={6000}
        inpsPagati={0}
        mesiAlSaldo={7}
        utileDelGiro={222000}
      />
    </QueryClientProvider>,
  );

describe("CostiPrevisti", () => {
  beforeEach(() => {
    db.socio = true;
    db.rows = [{ ...RIGA }];
    db.inserts = [];
    db.updates = [];
  });

  it("lists the costs with what is left and the profit of the run", async () => {
    const screen = await mostra();
    await expect
      .element(screen.getByText("Fattura del consulente"))
      .toBeVisible();
    await expect.element(screen.getByText("28.000,00 €").first()).toBeVisible();
    await expect.element(screen.getByText("222.000,00 €")).toBeVisible();
    await expect.element(screen.getByText(/Inserito dal giro/)).toBeVisible();
    await expect
      .element(screen.getByText(/Con le modifiche di oggi/))
      .not.toBeInTheDocument();
  });

  it("adds a cost and recomputes the profit at once", async () => {
    const screen = await mostra();
    await screen
      .getByRole("button", { name: "Aggiungi un costo previsto" })
      .click();
    await screen.getByLabelText("Voce").fill("Auto");
    await screen.getByLabelText("Importo (€)").fill("10.000");
    await screen.getByRole("button", { name: "Aggiungi" }).click();
    await expect
      .element(screen.getByText("212.000,00 €", { exact: true }).first())
      .toBeVisible();
    expect(db.inserts).toEqual([
      {
        anno: 2030,
        voce: "Auto",
        importo: 10000,
        mese: null,
        cerca: null,
        pagato_a_mano: null,
        nota: null,
        annullata: false,
      },
    ]);
    await expect
      .element(screen.getByText(/Con le modifiche di oggi/))
      .toBeVisible();
  });

  it("refuses an amount that is not a number", async () => {
    const screen = await mostra();
    await screen
      .getByRole("button", { name: "Aggiungi un costo previsto" })
      .click();
    await screen.getByLabelText("Voce").fill("Auto");
    await screen.getByLabelText("Importo (€)").fill("tanto");
    await screen.getByRole("button", { name: "Aggiungi" }).click();
    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent(/importo/);
    expect(db.inserts).toEqual([]);
  });

  it("removes a cost only after the confirmation, without deleting it", async () => {
    const screen = await mostra();
    await screen.getByRole("button", { name: "Togli" }).click();
    await screen.getByRole("button", { name: "Sì, togli" }).click();
    await expect
      .element(screen.getByText("Nessun costo previsto."))
      .toBeVisible();
    expect(db.updates).toEqual([{ id: "a", patch: { annullata: true } }]);
    await expect
      .element(screen.getByText("250.000,00 €").first())
      .toBeVisible();
  });

  it("a user outside the partners gets no rows from the table", async () => {
    db.socio = false;
    const screen = await mostra();
    await expect
      .element(screen.getByText("Nessun costo previsto."))
      .toBeVisible();
    await expect
      .element(screen.getByText("Fattura del consulente"))
      .not.toBeInTheDocument();
  });
});
