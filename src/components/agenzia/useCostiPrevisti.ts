/**
 * Read and write the costi_previsti table (plan of 30/11/2026, step 3). RLS: only the users in utile_accesso read or
 * write; "chi" and "quando" are set by the database. Nothing is deleted: "Togli" sets annullata = true.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getSupabaseClient } from "../atomic-crm/providers/supabase/supabase";
import type { RigaCostoPrevisto } from "./calcoloCostiPrevisti";

const CHIAVE = ["tasse", "costi_previsti"];

export const useCostiPrevisti = (anno: number) =>
  useQuery({
    queryKey: [...CHIAVE, anno],
    queryFn: async () => {
      const sb = getSupabaseClient();
      const [c, s] = await Promise.all([
        sb
          .from("costi_previsti")
          .select("*")
          .eq("anno", anno)
          .eq("annullata", false),
        sb.from("sales").select("user_id, first_name, last_name"),
      ]);
      if (c.error) throw c.error;
      const nomi = new Map(
        (
          (s.data ?? []) as {
            user_id: string;
            first_name: string | null;
            last_name: string | null;
          }[]
        ).map((x) => [
          x.user_id,
          `${x.first_name ?? ""} ${x.last_name ?? ""}`.trim(),
        ]),
      );
      const righe = ((c.data ?? []) as RigaCostoPrevisto[]).map((r) => ({
        ...r,
        importo: Number(r.importo),
        pagato_a_mano: r.pagato_a_mano == null ? null : Number(r.pagato_a_mano),
      }));
      return { righe, nomi };
    },
  });

/** The fields the page writes; id present = change that row. */
export interface CostoDaSalvare {
  id?: string;
  anno: number;
  voce: string;
  importo: number;
  mese: number | null;
  cerca: string | null;
  pagato_a_mano: number | null;
  nota: string | null;
}

export const useSalvaCosto = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: CostoDaSalvare) => {
      const sb = getSupabaseClient().from("costi_previsti");
      const { id, ...campi } = c;
      const { error } = id
        ? await sb.update(campi).eq("id", id)
        : await sb.insert({ ...campi, annullata: false });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHIAVE }),
  });
};

export const useTogliCosto = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getSupabaseClient()
        .from("costi_previsti")
        .update({ annullata: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: CHIAVE }),
  });
};
