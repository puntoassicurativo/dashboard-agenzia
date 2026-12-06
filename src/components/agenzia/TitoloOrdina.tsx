/**
 * Clickable column heading (owner 02/12/2026, every list sortable): first click sorts, second reverses, third goes back
 * to the list's own order. Used by the full lists behind the numbers (ElencoCompleto) and by the page tables.
 */
import { cn } from "@/lib/utils";

import type { Ordine, Verso } from "./ordinaElenco";

// U+FE0E: text form of the arrows (without it Windows may draw "↕" as a coloured emoji)
const FRECCIA: Record<Verso, string> = { giu: "↓︎", su: "↑︎" };
const DA_ORDINARE = "↕︎";

export const TitoloOrdina = ({
  testo,
  colonna,
  ordine,
  onClick,
  destra,
  className,
}: {
  testo: string;
  colonna: number;
  ordine: Ordine | null;
  onClick: () => void;
  /** amounts: heading aligned right, arrow on the left so the words line up with the figures */
  destra?: boolean;
  className?: string;
}) => {
  const attiva = ordine?.colonna === colonna ? ordine.verso : null;
  return (
    <th
      aria-sort={
        attiva === "su"
          ? "ascending"
          : attiva === "giu"
            ? "descending"
            : undefined
      }
      className={cn(
        "py-1 pr-2 sm:pr-3 font-normal align-bottom",
        destra ? "text-right" : "text-left",
        className,
      )}
    >
      <button
        type="button"
        className={cn(
          "inline-flex items-baseline gap-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-pa-blu",
          destra && "flex-row-reverse",
          attiva && "font-semibold text-foreground",
        )}
        title="Clic per ordinare"
        onClick={onClick}
      >
        <span>{testo}</span>
        {/* plan v5 block 16: on the phone the grey arrows of the unsorted columns are hidden, they pushed the last
            column (Differenza of the commissions by line) out of the screen; the sorted column keeps its arrow */}
        <span
          aria-hidden="true"
          className={cn(!attiva && "hidden opacity-40 sm:inline")}
        >
          {attiva ? FRECCIA[attiva] : DA_ORDINARE}
        </span>
      </button>
    </th>
  );
};
