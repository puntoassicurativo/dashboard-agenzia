import type { ReactNode } from "react";
import { Link, useParams } from "react-router";

import { cn } from "@/lib/utils";

import { Indietro } from "./Indietro";

export interface VoceLato {
  chiave: string;
  titolo: string;
  elemento: ReactNode;
}

/**
 * One "side" of the dashboard (Contabilita' or Amministrazione, decision D1 of the 13/11/2026 plan): a row of tabs,
 * one per page, with the page below. The active tab is in the URL (#/contabilita/fatture) so a saved link reopens it.
 */
export const Lato = ({ base, voci }: { base: string; voci: VoceLato[] }) => {
  const { voce } = useParams();
  const attiva = voci.find((v) => v.chiave === voce) ?? voci[0];
  return (
    <div className="flex flex-col gap-2">
      <nav
        aria-label="Pagine"
        className="max-w-6xl mx-auto w-full px-4 pt-2 md:px-0 overflow-x-auto"
      >
        <div className="flex gap-1 border-b min-w-max">
          {voci.map((v) => (
            <Link
              key={v.chiave}
              to={`${base}/${v.chiave}`}
              className={cn(
                "px-3 py-2 text-sm whitespace-nowrap border-b-2 -mb-px no-underline",
                v.chiave === attiva.chiave
                  ? "border-primary font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {v.titolo}
            </Link>
          ))}
        </div>
      </nav>
      {attiva.elemento}
    </div>
  );
};

/** Common frame for the new pages: same width and phone padding as Andamento. */
export const Pagina = ({
  titolo,
  sotto,
  dentro = false,
  indietro,
  azioni,
  children,
}: {
  titolo: string;
  sotto?: ReactNode;
  /** plan v5 block 12: buttons on the title line (Esporta) */
  azioni?: ReactNode;
  /** plan v5 (05/12/2026): a detail page: "‹ Indietro" on top, to this page when there is no page before it */
  indietro?: string;
  /** 23/11/2026: inside another page (Da fare): no page margins, the title comes from the block around it. */
  dentro?: boolean;
  children: ReactNode;
}) =>
  dentro ? (
    <div className="flex flex-col gap-3">
      {(sotto || azioni) && (
        <div className="flex flex-wrap items-start justify-between gap-2">
          {sotto && <p className="text-sm text-muted-foreground">{sotto}</p>}
          {azioni && <div className="ml-auto">{azioni}</div>}
        </div>
      )}
      {children}
    </div>
  ) : (
    <div className="flex flex-col gap-4 max-w-6xl mx-auto w-full px-4 pb-28 md:px-0 md:pb-8">
      <div>
        {indietro && <Indietro poi={indietro} />}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-pa-blu">
            {titolo}
          </h1>
          {azioni}
        </div>
        {sotto && <p className="text-sm text-muted-foreground mt-1">{sotto}</p>}
      </div>
      {children}
    </div>
  );
