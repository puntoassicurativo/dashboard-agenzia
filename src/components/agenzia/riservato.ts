/**
 * Presentation mode (17/12/2026): when a partner shows the dashboard to someone else, the eye button in the header
 * hides every amount and the private names. Percentages, growth and charts stay. The choice is kept on the device
 * (localStorage) until the button is pressed again.
 *
 * The page is masked after it is drawn (ModoRiservato.tsx watches the page and rewrites the texts), so no amount
 * escapes because a page formats it on its own. The private words come from the data of the run (nomi().riservate):
 * the code of the site is public and never contains them.
 */
const CHIAVE = "agenzia-riservato";

export const MASCHERA = "•••";

export const isRiservato = (): boolean => {
  try {
    return localStorage.getItem(CHIAVE) === "1";
  } catch {
    return false;
  }
};

export const impostaRiservato = (acceso: boolean): void => {
  try {
    if (acceso) localStorage.setItem(CHIAVE, "1");
    else localStorage.removeItem(CHIAVE);
  } catch {
    // storage blocked (private window): the mode lasts until the page is reloaded
  }
};

// Amounts, in this order: thousands with the dot ("1.234,56", "12.345"), two decimals ("98,06"), a whole number before
// the euro sign ("98 €"), chart values ("400k"). A number followed by "%" is a percentage and stays; years ("2026") and dates stay.
const CIFRE: RegExp[] = [
  /[-+−]?\d{1,3}(?:\.\d{3})+(?:,\d+)?(?![\d,.]|\s*%)/g,
  /[-+−]?\d+,\d{2}(?![\d,]|\s*%)/g,
  /[-+−]?\d+(?=\s*€)/g,
  // chart axes write thousands as "400k" or "1,2M"
  /[-+−]?\d+(?:[.,]\d+)?\s?[kKM](?![\p{L}\d])/gu,
];

let fonteParole = "";
let regexParole: RegExp | null = null;

/** The private words as one case-insensitive regex (null when the run sent none), compiled once per source. */
export const paroleRiservate = (fonte: string | undefined): RegExp | null => {
  const f = (fonte ?? "").trim();
  if (f !== fonteParole) {
    fonteParole = f;
    try {
      regexParole = f ? new RegExp(`\\b(?:${f})\\b`, "gi") : null;
    } catch {
      regexParole = null;
    }
  }
  return regexParole;
};

/** The text with every amount and every private word replaced by the mask. */
export const mascheraTesto = (testo: string, parole: RegExp | null): string => {
  if (!testo) return testo;
  let t = testo;
  for (const r of CIFRE) t = t.replace(r, MASCHERA);
  if (parole) t = t.replace(parole, MASCHERA);
  return t;
};
