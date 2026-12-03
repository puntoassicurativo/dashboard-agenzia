/**
 * One tile of the Cruscotto (moved out of CruscottoSemplice.tsx on 01/12/2026 so new tiles live in their own files).
 */
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";

import { type Spiegazione, Spiegato } from "./Spiega";

interface SchedaProps {
  /** detail page (/cruscotto/<voce>); without it the tile does not open anything */
  voce?: string;
  ricerca: string;
  titolo: string;
  valore: string;
  spiega: Spiegazione;
  /** how the number counts: per competenza, per cassa, ... (03/12/2026: the Agenzia page puts it in the explanation) */
  etichetta?: string;
  /** the four main tiles of the Agenzia page: a bigger number */
  grande?: boolean;
  spiegaEtichetta?: string;
  allarme?: boolean;
  valoreRosso?: boolean;
  differenza?: ReactNode;
  righe?: ReactNode;
  sotto?: ReactNode;
}

/**
 * One tile. Computer: card with label, number, pill, notes and bars. Phone: one row, label on the left and number on
 * the right (bars and notes hidden). A click anywhere opens the detail page; the number keeps its own explanation.
 */
export const Scheda = ({
  voce,
  ricerca,
  titolo,
  valore,
  spiega,
  etichetta,
  spiegaEtichetta,
  allarme,
  valoreRosso,
  differenza,
  righe,
  sotto,
  grande,
}: SchedaProps) => {
  const vai = useNavigate();
  const indirizzo = voce ? `/cruscotto/${voce}${ricerca}` : null;
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 rounded-2xl border border-l-4 bg-card px-3 py-2.5 shadow-sm sm:p-4 ${
        allarme ? "border-l-pa-rosso" : "border-l-transparent"
      } ${indirizzo ? "cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md" : ""}`}
      onClick={indirizzo ? () => vai(indirizzo) : undefined}
    >
      <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-stretch sm:gap-1">
        <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
          <div className="text-sm text-muted-foreground">{titolo}</div>
          {etichetta && (
            <span
              className="self-start whitespace-nowrap rounded-md bg-pa-blu-chiaro px-1.5 py-0.5 text-[11px] font-medium text-pa-blu"
              title={spiegaEtichetta}
            >
              {etichetta}
            </span>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 sm:items-start">
          <div
            className={`font-bold tabular-nums tracking-tight ${grande ? "text-xl sm:text-3xl xl:text-4xl" : "text-lg sm:text-2xl xl:text-3xl"} ${
              valoreRosso ? "text-pa-rosso" : "text-foreground"
            }`}
          >
            <Spiegato spiega={spiega}>{valore}</Spiegato>
          </div>
          {differenza}
        </div>
      </div>
      {righe && (
        <div className="hidden flex-col gap-0.5 text-xs text-muted-foreground tabular-nums sm:flex sm:text-sm">
          {righe}
        </div>
      )}
      {sotto}
      {indirizzo && (
        <Link
          to={indirizzo}
          className="hidden min-h-10 items-center self-start text-sm font-medium text-pa-blu no-underline hover:underline sm:inline-flex"
          aria-label={`${titolo}: apri il dettaglio`}
          // the tile navigates too: stop the click here, or Back has to be pressed twice (review R041)
          onClick={(e) => e.stopPropagation()}
        >
          Dettagli ›
        </Link>
      )}
    </div>
  );
};
