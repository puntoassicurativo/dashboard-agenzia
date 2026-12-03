/**
 * Cruscotto explanations: expected taxable profit, target and expected costs (split out of spiegaCruscotto.ts on 30/11/2026, plan step 9, review R060).
 * Pure functions: the tests check that every list adds up to the number on the page.
 */
import { meseSolo, nomeMeseAnno, numero, tondo } from "./formato";
import type { Cella, Elenco, RigaCalcolo, Spiegazione } from "./Spiega";
import { nomi } from "./nomi";
import { somma } from "./spiegaBase";

export interface FiscaleCruscotto {
  dal: string;
  al: string;
  mesi_usati: number;
  obiettivo?: number;
  soglia: number;
  obiettivo_da?: string;
  costi_mancanti?: number;
  utile_fiscale_con_previsti?: number;
  sopra_obiettivo?: number;
  costi_previsti?: {
    totale: number;
    voci: {
      voce: string;
      importo: number;
      pagato: number;
      resta: number;
      fonte: string;
    }[];
    nota?: string;
  };
  da_gennaio: { ricavi: number; deducibili: number; utile_fiscale: number };
  proiezione: { ricavi: number; deducibili: number; utile_fiscale: number };
  per_mese: Record<
    string,
    { utile: number; provvigioni: number; utile_fiscale: number }
  >;
  /** 22/11/2026: the steps of the projection (fiscale.passi_proiezione); older rows do not have them. */
  proiezione_passi?: PassiProiezione | null;
}
export interface PassiProiezione {
  mesi: number;
  ricavi: {
    da_gennaio: number;
    arag: number;
    una_tantum: number;
    di_cui_incentivi_marzo: number;
    ricorrenti: number;
    al_mese: number;
    per_12: number;
    arag_anno: number;
    totale: number;
  };
  deducibili: {
    da_gennaio: number;
    mutui_pagati: number;
    una_tantum: number;
    ricorrenti: number;
    al_mese: number;
    per_12: number;
    mutui_resto_anno: number;
    totale: number;
  };
}

/** The steps from January-to-date to December, as a list (shown in the detail page and behind the number). */
export const elencoPassi = (p: PassiProiezione, dal: string, al: string) => {
  const r = p.ricavi;
  const d = p.deducibili;
  const periodo = `${meseSolo(dal)}-${meseSolo(al)}`;
  return {
    titolo: "Come si arriva alla proiezione di dicembre",
    colonne: ["Passaggio", "Ricavi", "Costi deducibili"],
    righe: [
      [`Da ${periodo} (${p.mesi} mesi)`, r.da_gennaio, d.da_gennaio],
      ["meno ARAG (si conta a parte)", -r.arag, null],
      [
        `meno voci una tantum${r.di_cui_incentivi_marzo ? ` (con incentivi annuali di marzo ${numero(r.di_cui_incentivi_marzo, 2)})` : ""}`,
        -r.una_tantum,
        -d.una_tantum,
      ],
      ["meno interessi e oneri dei mutui già pagati", null, -d.mutui_pagati],
      ["= parte che si ripete ogni mese", r.ricorrenti, d.ricorrenti],
      [`al mese (diviso ${p.mesi})`, r.al_mese, d.al_mese],
      ["per 12 mesi", r.per_12, d.per_12],
      ["più voci una tantum, una volta sola", r.una_tantum, d.una_tantum],
      ["più ARAG su 12 mesi", r.arag_anno, null],
      [
        "più mutui: già pagati e rate fino a dicembre",
        null,
        tondo(d.mutui_pagati + d.mutui_resto_anno),
      ],
      ["= previsto a dicembre", r.totale, d.totale],
    ] as Cella[][],
    nota: "Ricavi previsti meno costi deducibili previsti = utile fiscale previsto. Le righe con = sono i risultati.",
  };
};

// a function: the bank names come from the private names of the run (nomi.tsx)
const fonteFiscale = (): string =>
  `estratti conto ${nomi().banca_a_breve} e ${nomi().banca_b_breve}, foglio Saldi, partite della compagnia (BO), fatture; regole in Per lo studio`;

export const spiegaUtileFiscale = (f: FiscaleCruscotto): Spiegazione => {
  return {
    titolo: "Utile fiscale previsto a dicembre",
    cosa: `Proiezione dell'anno: media dei mesi completi (${meseSolo(f.dal)}-${meseSolo(f.al)}, ${f.mesi_usati} mesi) per 12, con le voci una tantum contate una volta sola. Da ${meseSolo(f.dal)} a ${meseSolo(f.al)}: ricavi ${numero(f.da_gennaio.ricavi, 2)} meno costi deducibili ${numero(f.da_gennaio.deducibili, 2)} = ${numero(f.da_gennaio.utile_fiscale, 2)}.`,
    calcolo: [
      ...(f.proiezione_passi
        ? [
            {
              voce: `Ricavi che si ripetono: ${numero(f.proiezione_passi.ricavi.al_mese, 2)} al mese per 12`,
              valore: f.proiezione_passi.ricavi.per_12,
            },
            {
              voce: "più ricavi una tantum e ARAG",
              valore: tondo(
                f.proiezione_passi.ricavi.una_tantum +
                  f.proiezione_passi.ricavi.arag_anno,
              ),
              segno: "+" as const,
            },
          ]
        : []),
      { voce: "Ricavi previsti", valore: f.proiezione.ricavi, segno: "=" },
      {
        voce: "Costi deducibili previsti",
        valore: f.proiezione.deducibili,
        segno: "-",
      },
      {
        voce: "Utile fiscale previsto",
        valore: f.proiezione.utile_fiscale,
        segno: "=",
      },
    ],
    fonte: fonteFiscale(),
    // the list behind the projected number ends on the projected number (review R016c); the months are in
    // elencoMesiFiscale, shown in the detail page
    elenco: f.proiezione_passi
      ? elencoPassiUtile(f.proiezione_passi, f)
      : elencoMesiFiscale(f),
  };
};

/** The projection steps with a third column that closes on the projected taxable profit. */
const elencoPassiUtile = (p: PassiProiezione, f: FiscaleCruscotto): Elenco => {
  const e = elencoPassi(p, f.dal, f.al);
  return {
    titolo: "Come si arriva all'utile fiscale previsto",
    colonne: [...e.colonne, "Utile fiscale"],
    righe: e.righe.map((r): Cella[] => [...r, null]),
    totale: [
      "Utile fiscale previsto",
      p.ricavi.totale,
      p.deducibili.totale,
      f.proiezione.utile_fiscale,
    ],
    nota: e.nota,
  };
};

/** Month by month from January: the "Utile" column is the same profit as Utile e costi (no ARAG), ARAG goes only in the
 * taxable profit column (review R051). */
export const elencoMesiFiscale = (f: FiscaleCruscotto): Elenco => {
  const mesi = Object.keys(f.per_mese).sort();
  const arag = f.proiezione_passi?.ricavi.arag ?? 0;
  const tot = somma([...mesi.map((m) => f.per_mese[m].utile_fiscale), arag]);
  const scarto = tondo(tot - f.da_gennaio.utile_fiscale);
  return {
    titolo: "Utile fiscale mese per mese",
    colonne: ["Mese", "Provvigioni", "Utile", "Utile fiscale"],
    righe: [
      ...mesi.map((m): Cella[] => [
        nomeMeseAnno(m),
        f.per_mese[m].provvigioni,
        f.per_mese[m].utile,
        f.per_mese[m].utile_fiscale,
      ]),
      ...(arag
        ? [
            [
              "Provvigioni ARAG (arrivano una volta, in nessun mese)",
              null,
              null,
              arag,
            ] as Cella[],
          ]
        : []),
    ],
    totale: [
      "Da gennaio",
      somma(mesi.map((m) => f.per_mese[m].provvigioni)),
      somma(mesi.map((m) => f.per_mese[m].utile)),
      tot,
    ],
    nota:
      Math.abs(scarto) > 0.005
        ? `Il totale dei mesi differisce di ${numero(scarto, 2)} euro dall'utile fiscale da gennaio (${numero(f.da_gennaio.utile_fiscale, 2)}).`
        : `Totale dei mesi = utile fiscale da ${meseSolo(f.dal)} a ${meseSolo(f.al)}. ARAG è solo nell'utile fiscale: l'utile è lo stesso del percorso dei soldi (pagina Soldi).`,
  };
};

export const spiegaObiettivo = (f: FiscaleCruscotto): Spiegazione => {
  const obiettivo = f.obiettivo ?? f.soglia;
  const mancanti =
    f.costi_mancanti ?? tondo(f.proiezione.utile_fiscale - obiettivo);
  return {
    titolo: "Obiettivo di utile fiscale",
    cosa: `Obiettivo di utile fiscale dei soci${f.obiettivo_da ? ` (dal ${f.obiettivo_da})` : ""}: oltre questa cifra conviene avere altri costi deducibili.`,
    calcolo: [
      { voce: "Utile fiscale previsto", valore: f.proiezione.utile_fiscale },
      { voce: "Obiettivo", valore: obiettivo, segno: "-" },
      {
        voce: mancanti > 0 ? "Costi che mancano" : "Sotto l'obiettivo di",
        valore: Math.abs(mancanti),
        segno: "=",
      },
    ],
    fonte: "obiettivo detto dai soci; utile fiscale previsto come sopra",
  };
};

export const spiegaConPrevisti = (
  f: FiscaleCruscotto,
): Spiegazione | undefined => {
  const cp = f.costi_previsti;
  if (!cp || f.utile_fiscale_con_previsti == null) return undefined;
  return {
    titolo: "Utile fiscale coi costi previsti",
    cosa: cp.nota ?? "Costi che i soci prevedono di pagare entro dicembre.",
    calcolo: [
      { voce: "Utile fiscale previsto", valore: f.proiezione.utile_fiscale },
      ...cp.voci.map(
        (v): RigaCalcolo => ({ voce: v.voce, valore: v.resta, segno: "-" }),
      ),
      {
        voce: "Coi costi previsti",
        valore: f.utile_fiscale_con_previsti,
        segno: "=",
      },
      {
        voce: `Rispetto all'obiettivo di ${f.obiettivo ?? numero(f.soglia)}`,
        valore: tondo(f.utile_fiscale_con_previsti - (f.obiettivo ?? f.soglia)),
      },
    ],
    fonte: cp.voci
      .map((v) => v.fonte)
      .filter((x, i, a) => a.indexOf(x) === i)
      .join(", "),
    elenco: {
      titolo: "Costi previsti dai soci",
      colonne: ["Voce", "Importo", "Già pagato", "Resta"],
      righe: cp.voci.map((v) => [v.voce, v.importo, v.pagato, v.resta]),
      totale: [
        "Totale",
        somma(cp.voci.map((v) => v.importo)),
        somma(cp.voci.map((v) => v.pagato)),
        somma(cp.voci.map((v) => v.resta)),
      ],
      nota: "Il previsto scende quando il pagamento compare negli estratti conto.",
    },
  };
};
