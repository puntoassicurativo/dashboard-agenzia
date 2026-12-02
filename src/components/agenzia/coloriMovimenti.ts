/**
 * Colours of bank movements (owner 02/12/2026): entries green, exits red, only in the lists of bank movements
 * (Elenco.colori = "movimenti"). Nowhere else: on the tiles red keeps meaning "below -10%".
 */
import type { Cella, Elenco } from "./Spiega";

export const VERDE_ENTRATA = "text-green-700 dark:text-green-400";
export const ROSSO_USCITA = "text-red-700 dark:text-red-400";

/** Colour of an amount in a list of bank movements, undefined everywhere else. Columns "Entrata"/"Entrate" green,
 * "Uscita"/"Uscite" red, "Importo" by its sign. */
export const coloreMovimento = (
  elenco: Pick<Elenco, "colori" | "colonne">,
  colonna: number,
  c: Cella,
): string | undefined => {
  if (elenco.colori !== "movimenti" || typeof c !== "number" || c === 0)
    return undefined;
  const nome = elenco.colonne[colonna];
  if (nome === "Entrata" || nome === "Entrate") return VERDE_ENTRATA;
  if (nome === "Uscita" || nome === "Uscite") return ROSSO_USCITA;
  if (nome === "Importo") return c > 0 ? VERDE_ENTRATA : ROSSO_USCITA;
  return undefined;
};
