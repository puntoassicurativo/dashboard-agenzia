/**
 * Plan v5 block 13 (05/12/2026): the "Segnala pagata" button of an invoice to pay, and "Annulla" on one flagged.
 * The table fatture_segnalate exists only after the migration 20261205120000 (owner's ok): until then the read fails,
 * the hook says "not available" and the buttons are not shown. RLS: partners and owner (utile_accesso) only; who and
 * when are written by the database.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { getSupabaseClient } from "../atomic-crm/providers/supabase/supabase";
import type { Fattura } from "./fattureUnite";
import { dataIt } from "./formato";
import { GIORNI_SEGNALATA, type Segnalata } from "./segnalate";

const CHIAVE = ["fatture_segnalate"];

/** Active flags, or undefined when the table is not there (migration not applied) or cannot be read. */
export const useSegnalate = (): Segnalata[] | undefined => {
  const q = useQuery({
    queryKey: CHIAVE,
    queryFn: async (): Promise<Segnalata[]> => {
      const { data, error } = await getSupabaseClient()
        .from("fatture_segnalate")
        .select("id, chiave, chi_nome, quando, importo")
        .eq("annullata", false);
      if (error) throw error;
      return (data ?? []) as Segnalata[];
    },
    retry: false, // no table yet: say it at once, the page works as before
    staleTime: 60 * 1000,
  });
  return q.isSuccess ? q.data : undefined;
};

const BOTTONE =
  "rounded-md border px-2 py-0.5 text-xs font-medium hover:bg-muted disabled:opacity-50";

/** The button of one row; nothing when the row cannot be flagged or the table is not there. */
export const SegnalaPagata = ({
  f,
  disponibile,
}: {
  f: Fattura;
  disponibile: boolean;
}) => {
  const qc = useQueryClient();
  const [chiedi, setChiedi] = useState(false);
  const fatto = () => {
    setChiedi(false);
    qc.invalidateQueries({ queryKey: CHIAVE });
  };
  const segnala = useMutation({
    mutationFn: async () => {
      const { error } = await getSupabaseClient()
        .from("fatture_segnalate")
        .insert({ chiave: f.segnala, importo: f.importo });
      // 23505: someone flagged it a moment ago, the list is just old
      if (error && error.code !== "23505") throw error;
    },
    onSuccess: fatto,
  });
  const annulla = useMutation({
    mutationFn: async () => {
      const { error } = await getSupabaseClient()
        .from("fatture_segnalate")
        .update({ annullata: true })
        .eq("id", f.segnalata?.id ?? "");
      if (error) throw error;
    },
    onSuccess: fatto,
  });
  if (!disponibile || !f.segnala) return null;
  const errore = segnala.error ?? annulla.error;
  if (f.stato === "segnalata pagata" && f.segnalata?.id)
    return (
      <span className="block text-xs text-muted-foreground">
        segnalata{f.segnalata.chi_nome ? ` da ${f.segnalata.chi_nome}` : ""},
        conta fino al {dataIt(f.segnalata.fino)}{" "}
        <button
          type="button"
          className={BOTTONE}
          disabled={annulla.isPending}
          onClick={() => annulla.mutate()}
        >
          Annulla
        </button>
        {errore && <span className="ml-1 text-pa-rosso">non riuscito</span>}
      </span>
    );
  if (f.stato !== "da pagare") return null;
  return (
    <span className="block text-xs">
      {f.segnalata?.scaduta && (
        <span className="block text-pa-rosso">
          Segnalata pagata il {dataIt(f.segnalata.quando)}, la banca non la
          mostra
        </span>
      )}
      {chiedi ? (
        <span className="inline-flex flex-wrap items-center gap-1">
          <span className="text-muted-foreground">
            Pagata? Esce dalle da pagare per {GIORNI_SEGNALATA} giorni.
          </span>
          <button
            type="button"
            className={`${BOTTONE} border-pa-blu text-pa-blu`}
            disabled={segnala.isPending}
            onClick={() => segnala.mutate()}
          >
            Sì, pagata
          </button>
          <button
            type="button"
            className={BOTTONE}
            onClick={() => setChiedi(false)}
          >
            No
          </button>
        </span>
      ) : (
        <button
          type="button"
          className={`${BOTTONE} text-pa-blu`}
          onClick={() => setChiedi(true)}
        >
          Segnala pagata
        </button>
      )}
      {errore && (
        <span className="ml-1 text-pa-rosso">non riuscito, riprova</span>
      )}
    </span>
  );
};
