/**
 * Private names of the agency (plan of 30/11/2026, step 2). The code of the site is public, so it only has roles
 * ("partner 1", "bank A", "premium account"); the real names come from the data of the morning run: andamento_blocchi
 * row type "nomi", month "info", readable only by the partners (RLS). Everyone else, and the tests, get the neutral
 * labels below.
 *
 * The labels are read with nomi() also by the plain functions that build the texts (spiega*.ts): ConNomi loads the row
 * once, before the pages, and stores it here.
 */
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { getSupabaseClient } from "../atomic-crm/providers/supabase/supabase";
import { Carico } from "./accesso";

export interface Nomi {
  /** the two partners, in the order of the tax split (first partner = the share typed in Simula tasse) */
  soci: [string, string];
  /** bank A holds the premium account and the operating account; bank B the second operating and premium accounts */
  banca_a: string;
  banca_a_breve: string;
  banca_b: string;
  banca_b_breve: string;
  /** account numbers as the partners call them */
  conto_premi: string;
  conto_gest: string;
  conto_premi_b: string;
  conto_gest_b: string;
  /** words of the flat-rate people the partnership pays with an invoice (Simula tasse) */
  forfettari: string[];
  /** title of the agency box on the main page */
  titolo: string;
  /** 17/12/2026: private words as a regex source, masked by the presentation mode (riservato.ts) */
  riservate: string;
}

export const NOMI_NEUTRI: Nomi = {
  soci: ["Socio 1", "Socio 2"],
  banca_a: "Banca A",
  banca_a_breve: "Banca A",
  banca_b: "Banca B",
  banca_b_breve: "Banca B",
  conto_premi: "P1",
  conto_gest: "G1",
  conto_premi_b: "P2",
  conto_gest_b: "G2",
  forfettari: [],
  titolo: "Agenzia",
  riservate: "",
};

let correnti: Nomi = NOMI_NEUTRI;

/** The labels in use: the agency's after ConNomi has read them, the neutral ones before (and in the tests). */
export const nomi = (): Nomi => correnti;

/** Merges a row of the run over the neutral labels; null goes back to the neutral ones. */
export const impostaNomi = (n: Partial<Nomi> | null | undefined): Nomi => {
  correnti = { ...NOMI_NEUTRI, ...(n ?? {}) };
  return correnti;
};

export const useNomi = () =>
  useQuery({
    queryKey: ["andamento", "nomi"],
    queryFn: async (): Promise<Partial<Nomi> | null> => {
      const { data, error } = await getSupabaseClient()
        .from("andamento_blocchi")
        .select("valori")
        .eq("tipo", "nomi")
        .eq("mese", "info")
        .limit(1);
      if (error) throw error;
      return ((data ?? [])[0]?.valori ?? null) as Partial<Nomi> | null;
    },
    staleTime: 60 * 60 * 1000,
  });

/** Wraps the pages: waits for the names once; a failed read keeps the neutral labels (the pages show their own errors). */
export const ConNomi = ({ children }: { children: ReactNode }) => {
  const q = useNomi();
  if (q.isPending) return <Carico />;
  impostaNomi(q.isError ? null : q.data);
  return <>{children}</>;
};

/** "conto premi <number>" style labels, one place for the wording. */
export const conto = {
  premi: () => `conto premi ${nomi().conto_premi}`,
  gest: () => `conto gestionale ${nomi().conto_gest}`,
};
