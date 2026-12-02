/**
 * Plan of 30/11/2026, step 8: who handles each row of Da fare and which rows of the lists are new this week.
 * The names come with the data (chi_fa_cosa.json of the scheduled agent), never from this code.
 */

/** A list row is "new" when the agent first saw it in the last week. */
export const GIORNI_NUOVE = 7;

const isoGiorno = (d: Date): string => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** First day (ISO) that still counts as "this week" for prima_vista. */
export const inizioNuove = (oggi: Date): string =>
  isoGiorno(
    new Date(
      oggi.getFullYear(),
      oggi.getMonth(),
      oggi.getDate() - GIORNI_NUOVE,
    ),
  );

export const isNuova = (
  primaVista: string | null | undefined,
  oggi: Date,
): boolean => !!primaVista && primaVista.slice(0, 10) >= inizioNuove(oggi);

/** "12 da fare su 30" + " · 3 nuove" + " · <person>": the summary line of a list block. */
export const riassuntoLista = (
  base: string,
  nuove: number | null | undefined,
  chi: unknown,
): string => {
  const parti = [base];
  if (nuove) parti.push(nuove === 1 ? "1 nuova" : `${nuove} nuove`);
  if (typeof chi === "string" && chi.trim()) parti.push(chi.trim());
  return parti.join(" · ");
};

/** The person written after a line of "Cosa c'è da fare adesso". */
export const conChi = (
  testo: string,
  chi: string | null | undefined,
): string => (chi && chi.trim() ? `${testo} · ${chi.trim()}` : testo);
