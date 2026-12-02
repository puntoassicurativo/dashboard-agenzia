/**
 * Year-to-date block (andamento_blocchi type "anno", one row per year, computed by the local agent anno.py): months from
 * January to the last complete month, current month apart, December projection without one-off items. Since 30/11/2026
 * (step 7) only the data hook is left: the "Da gennaio" card of the old Andamento page is shown by Utile a blocchi.
 */
import { useQuery } from "@tanstack/react-query";

import { getSupabaseClient } from "../atomic-crm/providers/supabase/supabase";

type Somme = {
  provvigioni: number;
  girato: number;
  broker: number;
  una_tantum: number;
  avanzo: number;
  altre_uscite: number;
};
type Totali = {
  entrate: number;
  uscite: number;
  utile: number;
  prelievi_soci: number;
  entrate_una_tantum: number;
  uscite_una_tantum?: number;
  su_100_uscite: number | null;
};
export type Anno = {
  anno: string;
  mesi: string[];
  dal: string | null;
  al: string | null;
  cassa_gest: Totali;
  /** since 2026-11-11: accrued commissions and costs including brokers (null until the agent writes it) */
  modello?: Totali | null;
  voci: {
    entrate: Record<string, number>;
    uscite: Record<string, number>;
    sotto: Record<string, number>;
  };
  saldi: Somme;
  saldi_anno_prima: Somme;
  anno_prima: string;
  proiezione: {
    entrate: number | null;
    uscite: number | null;
    utile: number | null;
    provvigioni: number | null;
    girato: number | null;
    una_tantum_entrate: number;
    una_tantum_uscite_saldi: number;
    mesi_usati: number;
  };
  in_corso: {
    mese: string;
    banca_al: string | null;
    saldi_al: string | null;
    entrate: number | null;
    uscite: number | null;
    provvigioni: number | null;
    girato: number | null;
  } | null;
  confronto_uscite: string;
};

export const useBloccoAnno = () =>
  useQuery({
    queryKey: ["andamento", "anno"],
    queryFn: async () => {
      const { data, error } = await getSupabaseClient()
        .from("andamento_blocchi")
        .select("mese, valori, aggiornato_il")
        .eq("tipo", "anno")
        .order("mese");
      if (error) throw error;
      const r = (data ?? []).at(-1) as
        | { valori: Anno; aggiornato_il: string }
        | undefined;
      return r ? { a: r.valori, aggiornato: r.aggiornato_il } : null;
    },
  });
