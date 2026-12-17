/**
 * One tile of the Cruscotto (moved out of CruscottoSemplice.tsx on 01/12/2026 so new tiles live in their own files).
 */
import { ChevronRight, type LucideIcon } from "lucide-react";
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
  /** 17/12/2026: shown on the phone too (the new production bars of Vita and Protezione) */
  evidenza?: ReactNode;
  sotto?: ReactNode;
  /** plan v5: the icon in the bubble next to the name */
  icona?: LucideIcon;
}

/** Icon bubble of the tiles and of the link cards (plan v5: light blue square with the blue icon). */
export const Bolla = ({
  icona: Icona,
  verde,
}: {
  icona: LucideIcon;
  verde?: boolean;
}) => (
  <span
    aria-hidden
    className={`flex size-8 shrink-0 items-center justify-center rounded-[10px] ${
      verde
        ? "bg-pa-verde-chiaro text-pa-verde-scuro"
        : "bg-pa-blu-chiaro text-pa-blu"
    }`}
  >
    <Icona className="size-[18px]" />
  </span>
);

/**
 * One tile. Plan v5 block 3 (05/12/2026): icon bubble and name on top, the number big in blue, the pill, notes and
 * month bars (notes and bars only on the computer), "Dettagli" with the arrow at the bottom. The same card on the
 * phone, two per row. A click anywhere opens the detail page; the number keeps its own explanation. A tile in alarm
 * (below -10%) keeps a red mark on the left.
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
  evidenza,
  sotto,
  grande,
  icona,
}: SchedaProps) => {
  const vai = useNavigate();
  const indirizzo = voce ? `/cruscotto/${voce}${ricerca}` : null;
  return (
    <div
      className={`relative flex min-w-0 flex-col gap-1.5 overflow-hidden rounded-2xl border bg-card p-3.5 sm:p-4 ${
        indirizzo
          ? "cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md"
          : ""
      }`}
      onClick={indirizzo ? () => vai(indirizzo) : undefined}
      data-allarme={allarme ? "si" : undefined}
    >
      {allarme && (
        <span
          aria-hidden
          className="absolute inset-y-3 left-0 w-1 rounded-r bg-pa-rosso"
        />
      )}
      <div className="flex min-w-0 items-center gap-2.5">
        {icona && <Bolla icona={icona} />}
        <div className="min-w-0 text-[13.5px] font-medium leading-tight text-slate-600">
          {titolo}
        </div>
        {etichetta && (
          <span
            className="ml-auto self-start whitespace-nowrap rounded-md bg-pa-blu-chiaro px-1.5 py-0.5 text-[11px] font-medium text-pa-blu"
            title={spiegaEtichetta}
          >
            {etichetta}
          </span>
        )}
      </div>
      <div
        className={`num mt-1 font-extrabold leading-tight ${
          grande
            ? "text-[21px] sm:text-3xl xl:text-[32px]"
            : "text-[21px] sm:text-2xl xl:text-3xl"
        } ${valoreRosso ? "text-pa-rosso" : "text-pa-blu"}`}
      >
        <Spiegato spiega={spiega}>{valore}</Spiegato>
      </div>
      {differenza && <div className="flex flex-wrap">{differenza}</div>}
      {evidenza}
      {righe && (
        <div className="hidden flex-col gap-0.5 text-xs text-muted-foreground tabular-nums sm:flex sm:text-sm">
          {righe}
        </div>
      )}
      {sotto && <div className="hidden sm:block">{sotto}</div>}
      {indirizzo && (
        <Link
          to={indirizzo}
          className="mt-auto hidden min-h-10 items-center justify-between pt-1 text-sm font-semibold text-pa-blu no-underline hover:underline sm:flex"
          aria-label={`${titolo}: apri il dettaglio`}
          // the tile navigates too: stop the click here, or Back has to be pressed twice (review R041)
          onClick={(e) => e.stopPropagation()}
        >
          Dettagli
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      )}
    </div>
  );
};
