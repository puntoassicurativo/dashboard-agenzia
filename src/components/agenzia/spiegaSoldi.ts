/**
 * Explanations of the money figures (Soldi, Agenzia, costi previsti): every number shows its calculation and source.
 * Moved out of CostiPrevisti.tsx on 03/12/2026 (general plan, phase 2) so all the pages explain the same figures alike.
 */
import type { CostoCalcolato, Ricalcolo } from "./calcoloCostiPrevisti";
import type { Cascata } from "./cascata";
import { euro } from "./formato";
import { nomi } from "./nomi";
import type { RigaCalcolo, Spiegazione } from "./Spiega";
import { spiegaDaParteAlto } from "./spiegaForchetta";
import { PARAMETRI_VECCHI, type ParametriTasse } from "./tasse";

const FONTE_TABELLA =
  "elenco dei costi previsti (pagina Soldi); pagato in banca dal giro del mattino (estratti conto)";

const pct = (v: number): string =>
  `${(v * 100).toLocaleString("it-IT", { maximumFractionDigits: 2 })}%`;

/** The INPS rule in words, from the rates of the run. */
export const testoInps = (p: ParametriTasse): string => {
  if (p.inps.length === 1)
    return `INPS ${pct(p.inps[0][1])} su tutta la quota.`;
  const parti = p.inps.map(([lim, a], i) =>
    i === 0
      ? `${pct(a)} fino a ${euro(lim ?? 0)}`
      : `${pct(a)} fino a ${euro(lim ?? 0)}`,
  );
  return `INPS ${parti.join(", ")}, oltre niente${p.inps_fonte ? ` (${p.inps_fonte})` : ""}.`;
};

export const spiegaVoce = (v: CostoCalcolato): Spiegazione => ({
  titolo: v.riga.voce,
  cosa: v.riga.cerca
    ? `Importo previsto meno quanto già pagato. In banca il giro cerca "${v.riga.cerca}" fra le uscite dell'anno${
        v.bancaDaAggiornare
          ? ": il nome è nuovo o cambiato, il pagato in banca arriva col giro di domattina"
          : ""
      }.`
    : "Importo previsto meno quanto già pagato, segnato a mano: senza nome in banca il giro non lo cerca.",
  calcolo: [
    { voce: "Importo previsto", valore: v.riga.importo },
    { voce: "Pagato in banca", valore: v.pagatoBanca, segno: "-" },
    // plan v5 block 6: an invoice that arrived is already a cost of the year (accrual), paid or not
    ...(v.pagatoFatture
      ? [
          {
            voce: "Fattura arrivata, già nei costi (competenza)",
            valore: v.pagatoFatture,
            segno: "-" as const,
          },
        ]
      : []),
    { voce: "Pagato segnato a mano", valore: v.pagatoAMano, segno: "-" },
    { voce: "Resta da pagare (mai sotto zero)", valore: v.resta, segno: "=" },
  ],
  fonte: FONTE_TABELLA,
});

export const spiegaTotale = (r: Ricalcolo): Spiegazione => ({
  titolo: "Costi previsti ancora da pagare",
  cosa: "La somma di quanto resta da pagare di ogni costo previsto.",
  calcolo: [
    ...r.voci.map(
      (v, i): RigaCalcolo => ({
        voce: v.riga.voce,
        valore: v.resta,
        segno: i ? "+" : undefined,
      }),
    ),
    { voce: "Totale", valore: r.totaleResta, segno: "=" },
  ],
  fonte: FONTE_TABELLA,
});

export const spiegaUtile = (r: Ricalcolo): Spiegazione => ({
  titolo: "Utile fiscale previsto con i costi previsti",
  cosa: "La proiezione a dicembre del giro meno i costi previsti ancora da pagare. Le tasse si calcolano su questa cifra.",
  calcolo: [
    {
      voce: "Utile fiscale previsto senza i costi previsti",
      valore: r.utileSenzaPrevisti,
    },
    {
      voce: "Costi previsti ancora da pagare",
      valore: r.totaleResta,
      segno: "-",
    },
    { voce: "Utile fiscale previsto", valore: r.utile, segno: "=" },
  ],
  fonte: `proiezione del giro del mattino; ${FONTE_TABELLA}`,
});

export const spiegaSocio = (
  r: Ricalcolo,
  i: 0 | 1,
  p: ParametriTasse = PARAMETRI_VECCHI,
): Spiegazione => {
  const chi = nomi().soci[i];
  const valore = i === 0 ? r.tasse.firstPartner : r.tasse.secondPartner;
  const pezzi = r.tasse.inps + r.tasse.irpef + r.tasse.surtax;
  const centesimo = Math.round((valore - pezzi) * 100) / 100;
  return {
    titolo: `Tasse di ${chi}`,
    cosa: `Sulla metà dell'utile fiscale (${euro(r.tasse.share)}): contributi INPS, IRPEF e addizionali. ${testoInps(p)}${
      p.addizionali_fonte ? ` Addizionali: ${p.addizionali_fonte}.` : ""
    }`,
    calcolo: [
      { voce: "INPS commercianti", valore: r.tasse.inps },
      { voce: "IRPEF", valore: r.tasse.irpef, segno: "+" },
      { voce: "Addizionali", valore: r.tasse.surtax, segno: "+" },
      ...(centesimo
        ? [
            {
              voce: "arrotondamento al centesimo",
              valore: Math.abs(centesimo),
              segno: centesimo < 0 ? ("-" as const) : ("+" as const),
            },
          ]
        : []),
      { voce: `Tasse di ${chi}`, valore, segno: "=" },
    ],
    fonte: "aliquote del giro del mattino (riga fiscale)",
  };
};

export const spiegaTasse = (r: Ricalcolo): Spiegazione => ({
  titolo: "Tasse dell'anno con i costi previsti",
  cosa: "I due soci e l'IRAP della società sull'utile fiscale previsto.",
  calcolo: [
    { voce: `Tasse di ${nomi().soci[0]}`, valore: r.tasse.firstPartner },
    {
      voce: `Tasse di ${nomi().soci[1]}`,
      valore: r.tasse.secondPartner,
      segno: "+",
    },
    { voce: "IRAP della SNC", valore: r.tasse.irap, segno: "+" },
    { voce: "Totale", valore: r.tasse.total, segno: "=" },
  ],
  fonte: "aliquote del giro del mattino (riga fiscale)",
});

export const spiegaIrap = (
  r: Ricalcolo,
  p: ParametriTasse = PARAMETRI_VECCHI,
  irapInPiu = 0,
): Spiegazione => ({
  titolo: "IRAP della SNC",
  cosa:
    p.nuove && p.irap_nota
      ? p.irap_nota
      : "Imposta regionale della società, sull'utile fiscale previsto.",
  calcolo: [
    { voce: "Utile fiscale previsto", valore: r.utile },
    ...(p.nuove && irapInPiu
      ? [
          {
            voce: "interessi e oneri dei mutui (l'IRAP non li deduce)",
            valore: irapInPiu,
            segno: "+" as const,
          },
        ]
      : []),
    {
      voce: "aliquota",
      valore: `${(p.aliq_irap * 100).toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`,
      segno: "x",
    },
    { voce: "IRAP", valore: r.tasse.irap, segno: "=" },
  ],
  fonte: "aliquote del giro del mattino (riga fiscale)",
});

export const spiegaResta = (r: Ricalcolo): Spiegazione => ({
  titolo: r.aCredito ? "A credito (stima)" : "Resta da pagare (stima)",
  cosa: r.aCredito
    ? "Tasse dell'anno meno quello che è già stato versato: si è versato di più, la differenza è a credito. Si recupera con la dichiarazione (la cifra vera la dà lo studio)."
    : "Tasse dell'anno meno quello che è già stato versato.",
  calcolo: [
    { voce: "Tasse dell'anno", valore: r.tasse.total },
    { voce: "Ritenute già trattenute", valore: r.ritenute, segno: "-" },
    { voce: "INPS fissi già pagati", valore: r.inpsPagati, segno: "-" },
    ...(r.accontiIrap
      ? [
          {
            voce: "Acconti IRAP già pagati (F24)",
            valore: r.accontiIrap,
            segno: "-" as const,
          },
        ]
      : []),
    ...(r.accontiSoci
      ? [
          {
            voce: "Acconti dei soci già pagati (F24)",
            valore: r.accontiSoci,
            segno: "-" as const,
          },
        ]
      : []),
    r.aCredito
      ? {
          voce: "A credito (pagato più delle tasse)",
          valore: r.aCredito,
          segno: "=",
        }
      : { voce: "Resta da pagare", valore: r.restaDaPagare, segno: "=" },
  ],
  fonte: "ritenute e INPS dalla riga tasse del giro del mattino",
});

/** Amount to put aside every month with the waterfall: what leaves by June divided by the months left. */
export const spiegaDaParteCascata = (
  c: Cascata,
  anno: number,
): Spiegazione => ({
  titolo: "Da mettere da parte ogni mese (stima)",
  cosa: `Quello che esce entro il 30 novembre ${anno + 1} diviso i mesi che mancano: il pagamento di giugno si fa a rate fino a novembre. Non scende mai sotto zero.`,
  calcolo: [
    {
      voce: "Esce entro novembre",
      valore: Math.max(c.esce_entro_novembre, 0),
    },
    { voce: "mesi", valore: String(c.mesi), segno: ":" },
    { voce: "Al mese", valore: c.da_parte_al_mese, segno: "=" },
  ],
  fonte: "riga tasse del giro del mattino",
});

export const spiegaDaParte = (r: Ricalcolo): Spiegazione =>
  r.forchetta
    ? spiegaDaParteAlto(r, r.forchetta)
    : r.cascata
      ? spiegaDaParteCascata(r.cascata, r.annoTasse)
      : spiegaDaParteResta(r);

const spiegaDaParteResta = (r: Ricalcolo): Spiegazione => ({
  titolo: "Da mettere da parte ogni mese (stima)",
  cosa: r.aCredito
    ? "Niente da mettere da parte: quello già versato copre le tasse previste e avanza (a credito). La cifra non scende mai sotto zero."
    : "Quello che resta da pagare diviso i mesi che mancano a fine novembre (il saldo di giugno si paga a rate fino a novembre).",
  calcolo: [
    r.aCredito
      ? { voce: "Resta da pagare (a credito: conta zero)", valore: 0 }
      : { voce: "Resta da pagare", valore: r.restaDaPagare },
    { voce: "mesi", valore: String(r.mesiAlSaldo), segno: ":" },
    { voce: "Al mese", valore: r.daParteAlMese, segno: "=" },
  ],
  fonte: "riga tasse del giro del mattino",
});
