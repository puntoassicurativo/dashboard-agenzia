/**
 * Who is a partner (review R014/R027/R064, 23/11/2026): the user has a row in utile_accesso. A failed read is an ERROR,
 * never "not a partner": a network drop must not take the partners' menu away or send partner to Da fare.
 * One guard for every partners' page; the data is protected by RLS anyway.
 */
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Navigate } from "react-router";

import { getSupabaseClient } from "../atomic-crm/providers/supabase/supabase";
import { ErroreCaricamento } from "./ErroreCaricamento";

export const useAccessoUtile = () =>
  useQuery({
    queryKey: ["utile", "accesso"],
    queryFn: async () => {
      const { data, error } = await getSupabaseClient()
        .from("utile_accesso")
        .select("user_id")
        .limit(1);
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
    staleTime: 10 * 60 * 1000,
  });

export interface Ruolo {
  /** a row in utile_accesso: Agenzia, Soldi and the figures */
  socio: boolean;
  /** the Controlli area (general plan of 03/12/2026): utile_accesso.controlli. Since block 6 of the December
   * corrections only an explicit true opens it: a new user without the value does not see it (the database default
   * becomes false with migration 20261215120000) */
  controlli: boolean;
}

/** Pure: the role from the user's own utile_accesso rows (RLS returns only the user's row). */
export const ruoloDa = (righe: { controlli?: boolean | null }[]): Ruolo => ({
  socio: righe.length > 0,
  controlli: righe.length > 0 && righe[0].controlli === true,
});

/**
 * Who sees what (general plan of 02-03/12/2026, phase 2): partners Agenzia, Soldi, Da fare; the owner also Controlli;
 * the staff only Da fare. "select *" so the page works before and after the migration that adds the column. The
 * database enforces the same split (migration 20261203120000).
 */
export const useRuolo = () =>
  useQuery({
    queryKey: ["utile", "ruolo"],
    queryFn: async (): Promise<Ruolo> => {
      const { data, error } = await getSupabaseClient()
        .from("utile_accesso")
        .select("*")
        .limit(1);
      if (error) throw error;
      return ruoloDa((data ?? []) as { controlli?: boolean | null }[]);
    },
    staleTime: 10 * 60 * 1000,
  });

export const Carico = () => (
  <div className="p-4 text-muted-foreground">Carico...</div>
);

/** A partners' page: the others go to Da fare; a failed read shows the error with "Ricarica". */
export const PerSoci = ({ children }: { children: ReactNode }) => {
  const accesso = useAccessoUtile();
  if (accesso.isPending) return <Carico />;
  if (accesso.isError)
    return <ErroreCaricamento cosa="i permessi" errore={accesso.error} />;
  return accesso.data ? <>{children}</> : <Navigate to="/da-fare" replace />;
};

/** A page of the Controlli area: a partner without it goes to `altrimenti` (Soldi), the staff to Da fare. */
export const PerControlli = ({
  children,
  altrimenti = "/soldi",
}: {
  children: ReactNode;
  altrimenti?: string;
}) => {
  const ruolo = useRuolo();
  if (ruolo.isPending) return <Carico />;
  if (ruolo.isError)
    return <ErroreCaricamento cosa="i permessi" errore={ruolo.error} />;
  if (ruolo.data.controlli) return <>{children}</>;
  return <Navigate to={ruolo.data.socio ? altrimenti : "/da-fare"} replace />;
};
