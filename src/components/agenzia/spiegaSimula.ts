/**
 * Explanations of the cells of Tasse > Simula tasse (30/11/2026, plan step 9, review R013): every figure of the three
 * columns says how it is made and where the starting numbers come from. Pure function, same formulas as tasse.ts.
 */
import { euroIntero } from "./formato";
import type { RigaCalcolo, Spiegazione } from "./Spiega";
import { IRAP_RATE, MONTHS_PER_YEAR, type TaxSplit } from "./tasse";

export interface ColonnaSimula {
  utile: number;
  split: TaxSplit;
  diChiFattura: number | null;
  totale: number;
}

export type RigaSimula =
  | "utile"
  | "irap"
  | "socio0"
  | "socio1"
  | "chi_fattura"
  | "totale"
  | "ritenute"
  | "resta"
  | "mese";

const FONTE_GIRO =
  "utile fiscale e ritenute dal calcolo del giro di ogni mattina (estratti conto, BusinessObjects, posta)";
const FONTE_LIBERA = "i numeri scritti in questa pagina (non si salvano)";

const pct = (r: number) => `${(r * 100).toLocaleString("it-IT")}%`;

export const spiegaSimula = (
  riga: RigaSimula,
  colonna: string,
  c: ColonnaSimula,
  libera: boolean,
  soci: string[],
): Spiegazione => {
  const fonte = libera ? FONTE_LIBERA : FONTE_GIRO;
  const titolo = (t: string) => `${t}, ${colonna.toLowerCase()}`;
  const s = c.split;
  const soci2: RigaCalcolo[] = s.partners.map((p, i) => ({
    voce: `Tasse e contributi di ${soci[i] ?? `socio ${i + 1}`}`,
    valore: p.total,
    segno: "+" as const,
  }));
  switch (riga) {
    case "utile":
      return {
        titolo: titolo("Utile fiscale"),
        cosa: libera
          ? "Utile di partenza più o meno le voci scritte qui sotto."
          : "Ricavi meno costi che si possono dedurre, come li calcola il giro.",
        calcolo: [{ voce: "Utile fiscale", valore: c.utile, segno: "=" }],
        fonte,
      };
    case "irap":
      return {
        titolo: titolo("IRAP della SNC"),
        cosa: "IRAP sull'utile fiscale della società (zero se l'utile è negativo).",
        calcolo: [
          { voce: "Utile fiscale", valore: c.utile },
          {
            voce: `aliquota ${pct(IRAP_RATE)}`,
            valore: pct(IRAP_RATE),
            segno: "x",
          },
          { voce: "IRAP", valore: s.irap, segno: "=" },
        ],
        fonte,
      };
    case "socio0":
    case "socio1": {
      const i = riga === "socio0" ? 0 : 1;
      const p = s.partners[i];
      return {
        titolo: titolo(`Tasse e contributi di ${soci[i] ?? `socio ${i + 1}`}`),
        cosa: `Calcolate sulla sua quota di utile (${euroIntero(p.share)}): contributi INPS, IRPEF a scaglioni sulla quota meno i contributi, addizionali.`,
        calcolo: [
          { voce: "Contributi INPS", valore: p.inps },
          { voce: "IRPEF", valore: p.irpef, segno: "+" },
          { voce: "Addizionali", valore: p.surtax, segno: "+" },
          { voce: "Tasse e contributi", valore: p.total, segno: "=" },
        ],
        fonte,
      };
    }
    case "chi_fattura":
      return {
        titolo: titolo("Tasse di chi fattura alla SNC"),
        cosa: "Imposta e INPS dei forfettari che fatturano alla SNC, solo per le voci segnate come fattura di un forfettario.",
        calcolo: [
          {
            voce: "Totale dei forfettari",
            valore: c.diChiFattura ?? 0,
            segno: "=",
          },
        ],
        fonte,
      };
    case "totale":
      return {
        titolo: titolo("Imposte totali"),
        cosa: "Tutte le imposte insieme: società, due soci e chi fattura alla SNC.",
        calcolo: [
          { voce: "IRAP della SNC", valore: s.irap },
          ...soci2,
          {
            voce: "Chi fattura alla SNC",
            valore: c.diChiFattura ?? 0,
            segno: "+",
          },
          { voce: "Imposte totali", valore: c.totale, segno: "=" },
        ],
        fonte,
      };
    case "ritenute":
      return {
        titolo: titolo("Ritenute già trattenute"),
        cosa: "Ritenute d'acconto già trattenute dalla compagnia sulle provvigioni: sono tasse già pagate e si tolgono.",
        calcolo: [{ voce: "Ritenute", valore: s.withheld, segno: "=" }],
        fonte: FONTE_GIRO,
      };
    case "resta":
      return {
        titolo: titolo("Resta da versare"),
        cosa: "Imposte della SNC e dei soci meno le ritenute già trattenute (le tasse dei forfettari le pagano loro).",
        calcolo: [
          { voce: "IRAP della SNC", valore: s.irap },
          ...soci2,
          { voce: "Ritenute già trattenute", valore: s.withheld, segno: "-" },
          { voce: "Resta da versare", valore: s.stillToPay, segno: "=" },
        ],
        fonte,
      };
    case "mese":
      return {
        titolo: titolo("Da mettere da parte ogni mese"),
        cosa: "Quello che resta da versare diviso per dodici mesi.",
        calcolo: [
          { voce: "Resta da versare", valore: s.stillToPay },
          { voce: "mesi", valore: MONTHS_PER_YEAR, segno: ":" },
          { voce: "Al mese", valore: s.perMonth, segno: "=" },
        ],
        fonte,
      };
  }
};
