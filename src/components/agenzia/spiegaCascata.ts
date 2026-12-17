/**
 * Explanations of the tax waterfall (improvement plan v5, block 7): every bar opens its calculation and source.
 * The names of the partners come with the data (nomi), never written here.
 */
import type { Ricalcolo } from "./calcoloCostiPrevisti";
import type { Cascata, ParametriCascata } from "./cascata";
import { dataIt, tondo } from "./formato";
import { nomi } from "./nomi";
import type { RigaCalcolo, Spiegazione } from "./Spiega";
import { spiegaTasse } from "./spiegaSoldi";

export { spiegaDaParteCascata } from "./spiegaSoldi";

const pct = (v: number): string =>
  `${(v * 100).toLocaleString("it-IT", { maximumFractionDigits: 2 })}%`;

const fonteF24 = (p: ParametriCascata): string =>
  p.stima_da
    ? `stima del giro sulle tasse ${p.stima_da} (F24 dei soci non ancora letti)`
    : `F24 dei soci letti il ${dataIt(p.letto_il)} (dati privati del giro)`;

const nomeSocio = (i: number): string => nomi().soci[i] ?? `socio ${i + 1}`;

const spiegaAccontiSoci = (p: ParametriCascata, anno: number): Spiegazione => {
  const stimati = p.acconti_per_socio
    .map((_, i) => (p.stimati?.[i] ? nomeSocio(i) : null))
    .filter((x): x is string => !!x);
  if (p.stima_da)
    return {
      titolo: "Acconti dei soci già pagati",
      cosa: `Gli F24 ${anno} dei soci non sono ancora stati letti: gli acconti ${anno} sono stimati sulle tasse ${p.stima_da} (metodo storico) e restano dentro il "resta da pagare" con la loro scadenza, fine giugno e fine novembre, finché non si leggono gli F24 veri. Per prudenza nessun acconto stimato è contato come già pagato.`,
      calcolo: [{ voce: "Acconti soci pagati", valore: p.acconti_soci_pagati }],
      fonte: fonteF24(p),
    };
  return {
    titolo: "Acconti dei soci già pagati",
    cosa: `Il primo acconto ${anno} dei soci (INPS sul reddito e addizionale comunale), preso dagli F24 veri e non stimato dagli estratti.${
      stimati.length
        ? ` Per ${stimati.join(" e ")} gli F24 non sono stati letti: la cifra è stimata uguale all'altro socio (la più bassa, per prudenza).`
        : ""
    } Il secondo acconto di novembre non pagato resta dentro il "resta da pagare".`,
    calcolo: [
      ...p.acconti_per_socio.map(
        (v, i): RigaCalcolo => ({
          voce: `${nomeSocio(i)}${p.stimati?.[i] ? " (stima)" : ""}`,
          valore: v,
          ...(i ? { segno: "+" as const } : {}),
        }),
      ),
      {
        voce: "Acconti soci pagati",
        valore: p.acconti_soci_pagati,
        segno: "=",
      },
    ],
    fonte: fonteF24(p),
  };
};

const spiegaAccontoDopo = (
  c: Cascata,
  p: ParametriCascata,
  anno: number,
): Spiegazione => ({
  titolo: `Primo acconto ${anno + 1} dei soci (stima)`,
  cosa: `Si paga insieme al saldo ${anno}, entro il 30 giugno. Calcolato sulle tasse ${anno} di questa pagina col metodo storico: ${pct(p.quota_acconto_irpef)} dell'IRPEF tolte le ritenute, ${pct(p.quota_acconto_inps)} dei contributi INPS sopra le rate fisse, ${pct(p.quota_acconto_comunale)} dell'addizionale comunale. Metodo da confermare con lo studio.`,
  calcolo: [
    {
      voce: "IRPEF meno metà delle ritenute, per socio",
      valore: c.acconto_socio.irpef,
    },
    {
      voce: "INPS sopra le rate fisse, per socio",
      valore: c.acconto_socio.inps,
      segno: "+",
    },
    {
      voce: "addizionale comunale, per socio",
      valore: c.acconto_socio.comunale,
      segno: "+",
    },
    { voce: "per socio", valore: c.acconto_socio.totale, segno: "=" },
    { voce: "soci", valore: "2", segno: "x" },
    { voce: `1° acconto ${anno + 1}`, valore: c.acconto_dopo, segno: "=" },
  ],
  fonte: "formula del giro sulle tasse di questa pagina",
});

/** The explanation of one bar of the waterfall, by its key. */
export const spiegaPasso = (
  chiave: string,
  r: Ricalcolo,
  c: Cascata,
  p: ParametriCascata,
  anno: number,
): Spiegazione => {
  const passo = c.passi.find((x) => x.chiave === chiave);
  const v = Math.abs(passo?.valore ?? 0);
  switch (chiave) {
    case "tasse":
      return spiegaTasse(r);
    case "ritenute":
      return {
        titolo: "Ritenute già subite",
        cosa: "Le ritenute che la compagnia ha trattenuto sulle provvigioni (codice 5601) e quella di ARAG: sono tasse dei soci già versate.",
        calcolo: [{ voce: "Ritenute già subite", valore: v }],
        fonte: "riga tasse del giro del mattino (compagnia, ARAG)",
      };
    case "inps_pagati":
      return {
        titolo: "INPS fissi già pagati",
        cosa: `Le rate fisse INPS ${anno} dei soci già pagate. Quella di febbraio ${anno + 1} è l'ultima rata del ${anno}: non è pagata e sta dentro il "resta da pagare".`,
        calcolo: [{ voce: "INPS fissi pagati", valore: v }],
        fonte: fonteF24(p),
      };
    case "acconti_irap":
      return {
        titolo: "Acconti IRAP già pagati",
        cosa: `Gli acconti IRAP ${anno} pagati con gli F24 della società.`,
        calcolo: [{ voce: "Acconti IRAP pagati", valore: v }],
        fonte: "F24 della società (cassetto fiscale)",
      };
    case "acconti_soci":
      return spiegaAccontiSoci(p, anno);
    case "resta":
      return {
        titolo: "Resta da pagare delle tasse dell'anno",
        cosa: `Tasse ${anno} meno quello che è già stato versato. Dentro ci sono il saldo, il secondo acconto dei soci non pagato a novembre e l'ultima rata INPS di febbraio.`,
        calcolo: c.passi.slice(0, 6).map((x, i) => ({
          voce: x.voce,
          valore: Math.abs(x.valore),
          ...(i === 0
            ? {}
            : { segno: i === 5 ? ("=" as const) : ("-" as const) }),
        })),
        fonte: "riga tasse del giro del mattino",
      };
    case "irap_luglio":
      return {
        titolo: "IRAP pagata a luglio",
        cosa: `Saldo e secondo acconto IRAP ${anno} si pagano a luglio (con lo 0,40% in più), dopo il 30 giugno: restano fuori da quello che esce entro giugno e rientrano più sotto, in quello che esce entro novembre.`,
        calcolo: [
          { voce: `IRAP ${anno}`, valore: r.tasse.irap },
          {
            voce: "acconti IRAP già pagati",
            valore: r.accontiIrap,
            segno: "-",
          },
          { voce: "IRAP a luglio", valore: c.irap_luglio, segno: "=" },
        ],
        fonte: "riga tasse del giro del mattino",
      };
    case "acconto_dopo":
      return spiegaAccontoDopo(c, p, anno);
    case "inps_maggio":
      return {
        titolo: `INPS fissi di maggio ${anno + 1}`,
        cosa: `La prima rata fissa INPS ${anno + 1} dei due soci, il 16 maggio: è dell'anno dopo, si aggiunge. Stimata uguale all'ultima rata pagata (l'INPS aggiorna il minimale a febbraio).`,
        calcolo: [
          { voce: "rata fissa per socio", valore: p.inps_fisso_rata },
          { voce: "soci", valore: "2", segno: "x" },
          { voce: "INPS fissi di maggio", valore: c.inps_maggio, segno: "=" },
        ],
        fonte: fonteF24(p),
      };
    case "irap_dopo":
      return {
        titolo: `IRAP di luglio ${anno + 1}`,
        cosa: `A luglio ${anno + 1} si pagano il saldo IRAP ${anno} e il primo acconto IRAP ${anno + 1} (metà dell'IRAP dell'anno). Si paga dopo giugno, ma è nella cifra da mettere da parte fino a novembre.`,
        calcolo: [
          { voce: "Saldo IRAP", valore: c.irap_luglio },
          {
            voce: "1° acconto IRAP (metà)",
            valore: tondo(r.tasse.irap * 0.5),
            segno: "+",
          },
          { voce: "IRAP a luglio", valore: v, segno: "=" },
        ],
        fonte: "riga tasse del giro del mattino",
      };
    case "inps_dopo":
      return {
        titolo: `INPS fissi di agosto e novembre ${anno + 1}`,
        cosa: `Seconda e terza rata fissa INPS ${anno + 1} dei due soci (20 agosto e 16 novembre), stimate uguali all'ultima rata pagata.`,
        calcolo: [
          { voce: "rata fissa per socio", valore: p.inps_fisso_rata },
          { voce: "rate (2 soci x 2 mesi)", valore: "4", segno: "x" },
          { voce: "INPS di agosto e novembre", valore: v, segno: "=" },
        ],
        fonte: fonteF24(p),
      };
    case "acconto2_dopo":
      return {
        titolo: `Secondo acconto ${anno + 1} dei soci`,
        cosa: `Si paga entro il 30 novembre ${anno + 1}: l'altra metà dell'acconto IRPEF e INPS sulle tasse ${anno}, per i due soci.`,
        calcolo: [{ voce: "2° acconto dei due soci", valore: v }],
        fonte: "riga tasse del giro del mattino (metodo storico)",
      };
    case "irap_acconto2":
      return {
        titolo: `Secondo acconto IRAP ${anno + 1}`,
        cosa: `Si paga entro il 30 novembre ${anno + 1}: l'altra metà dell'IRAP ${anno}, come acconto dell'anno dopo.`,
        calcolo: [{ voce: "2° acconto IRAP (metà)", valore: v }],
        fonte: "riga tasse del giro del mattino (metodo storico)",
      };
    case "esce": {
      const fine = c.passi.findIndex((x) => x.chiave === "esce");
      return {
        titolo: "Esce entro giugno",
        cosa: `Quello che esce dai conti dal mese prossimo al 30 giugno ${anno + 1}: il resta da pagare senza l'IRAP di luglio, più il primo acconto e la rata INPS di maggio dell'anno dopo.`,
        calcolo: c.passi.slice(5, fine + 1).map((x, i) => ({
          voce: x.voce,
          valore: Math.abs(x.valore),
          ...(i === 0
            ? {}
            : {
                segno:
                  x.tipo === "totale"
                    ? ("=" as const)
                    : x.valore < 0
                      ? ("-" as const)
                      : ("+" as const),
              }),
        })),
        fonte: "riga tasse del giro del mattino",
      };
    }
    default: {
      const da = c.passi.findIndex((x) => x.chiave === "esce");
      return {
        titolo: "Esce entro novembre",
        cosa: `Quello che esce dai conti dal mese prossimo al 30 novembre ${anno + 1}: quello che esce entro giugno (pagato a rate fino a novembre), più IRAP di luglio, INPS di agosto e novembre e i secondi acconti di novembre. È la cifra che si divide nei mesi da mettere da parte.`,
        calcolo: c.passi.slice(da).map((x, i) => ({
          voce: x.voce,
          valore: Math.abs(x.valore),
          ...(i === 0
            ? {}
            : {
                segno:
                  x.tipo === "totale"
                    ? ("=" as const)
                    : x.valore < 0
                      ? ("-" as const)
                      : ("+" as const),
              }),
        })),
        fonte: "riga tasse del giro del mattino",
      };
    }
  }
};
