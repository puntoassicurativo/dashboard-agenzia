/**
 * "Quando escono" (improvement plan v5, block 14): the lower part of Soldi, under the waterfall. Bars month by month
 * from the waterfall's payments (up to June they add up to "Esce entro giugno"), one line per payment with who pays,
 * how much and its status ("pagato" by itself from the transfers to the studio and the company's F24), the partners'
 * second advance without a date with its ravvedimento, and every payment of the year in the complete list (Esporta).
 * Shown only when the run sends both the waterfall and its facts (switches cascata_tasse and quando_escono).
 */
import type { CSSProperties } from "react";

import { dataIt, euro } from "./formato";
import { nomi } from "./nomi";
import {
  type BarraMese,
  barreMesi,
  elencoScadenze,
  type Scadenza,
  scadenze,
  sommaEntroGiugno,
  spiegaBarraMese,
  type StatoScadenza,
} from "./scadenzeTasse";
import { giorno } from "./segnalate";
import { ElencoCompleto, Spiegato } from "./Spiega";
import type { DatiSoldi } from "./useSoldi";

const COLORE: Record<BarraMese["tipo"], string> = {
  entro: "var(--pa-blu)",
  senza: "repeating-linear-gradient(45deg,var(--pa-blu) 0 4px,#8ea3c4 4px 8px)",
  dopo: "#a9bedf",
};

const PILLOLA: Record<StatoScadenza, string> = {
  pagato: "bg-pa-verde-chiaro text-pa-verde-scuro",
  "in parte": "bg-pa-verde-chiaro text-pa-verde-scuro",
  "da pagare": "bg-amber-100 text-amber-900",
  "in ritardo": "bg-red-100 text-pa-rosso",
  "senza data": "bg-muted text-muted-foreground",
};

/** "46.900" on the computer, "46,9k" on the phone, where 13 bars share the width. */
const breve = (v: number): string =>
  v >= 1000
    ? `${(v / 1000).toFixed(1).replace(".", ",")}k`
    : `${Math.round(v)}`;

const Barre = ({ barre, anno }: { barre: BarraMese[]; anno: number }) => {
  const max = Math.max(...barre.map((b) => b.importo), 1);
  return (
    <div
      role="list"
      aria-label="Uscite mese per mese"
      className="flex items-end gap-1 sm:gap-2"
    >
      {barre.map((b) => {
        const h = (b.importo / max) * 100;
        const stile: CSSProperties = {
          height: `${h}%`,
          background: COLORE[b.tipo],
        };
        return (
          <div
            key={b.mese}
            role="listitem"
            className="flex min-w-0 flex-1 flex-col items-center"
          >
            <div className="relative flex h-28 w-full items-end sm:h-36">
              {b.importo > 0 && (
                <span
                  className="absolute left-1/2 -translate-x-1/2 text-[10px] font-semibold whitespace-nowrap text-pa-blu sm:text-xs"
                  style={{ bottom: `calc(${h}% + 2px)` }}
                >
                  <Spiegato spiega={spiegaBarraMese(b, anno)}>
                    <span className="sm:hidden">{breve(b.importo)}</span>
                    <span className="hidden sm:inline">
                      {euro(b.importo, 0).replace(" €", "")}
                    </span>
                  </Spiegato>
                </span>
              )}
              <span className="relative w-full rounded-t" style={stile}>
                {b.pagato > 0 && (
                  <span
                    className="absolute bottom-0 left-0 w-full rounded-t bg-pa-verde"
                    style={{ height: `${(b.pagato / b.importo) * 100}%` }}
                  />
                )}
              </span>
            </div>
            <span className="mt-1 text-[10px] text-muted-foreground sm:text-xs">
              {b.etichetta}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const Riga = ({ r }: { r: Scadenza }) => (
  <li className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-t py-2 text-sm">
    <span className="min-w-0 flex-1">
      <b>{r.data ? dataIt(r.data) : "Senza data"}</b> {r.cosa}
      <span className="block text-xs text-muted-foreground">
        {r.chi}
        {r.ravvedimento
          ? `, scadeva il ${dataIt(r.scadeva)}: col ravvedimento oggi ${euro(r.ravvedimento.totale)} in più`
          : r.pagatoIl
            ? `, ${r.come} del ${dataIt(r.pagatoIl)}`
            : ""}
      </span>
    </span>
    <span className="text-right whitespace-nowrap">
      <span className="num block font-semibold">
        <Spiegato spiega={r.spiega}>{euro(r.importo, 0)}</Spiegato>
      </span>
      <span
        className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-xs ${PILLOLA[r.stato]}`}
      >
        {r.stato === "in parte" ? `in parte, ${euro(r.pagato, 0)}` : r.stato}
      </span>
    </span>
  </li>
);

export const QuandoEscono = ({ d }: { d: DatiSoldi }) => {
  const c = d.r.cascata;
  const qe = d.tasse.quando_escono;
  if (!c || !qe) return null;
  const anno = Number(d.anno);
  const oggi = giorno(new Date());
  const soci = nomi().soci;
  const righe = scadenze(c.uscite, qe, anno, oggi, soci);
  const barre = barreMesi(righe, anno, oggi);
  const entro = sommaEntroGiugno(barre);
  const lista = righe
    .filter((r) => r.entroGiugno || !r.data)
    .sort((a, b) =>
      (a.data ?? `${anno + 1}-06-31`).localeCompare(
        b.data ?? `${anno + 1}-06-31`,
      ),
    );
  return (
    <section aria-label="Quando escono" className="flex flex-col gap-2">
      <h2 className="titolo-sezione">
        Quando escono
        <span className="ml-2 font-normal normal-case tracking-normal text-muted-foreground">
          stima, mese per mese
        </span>
      </h2>
      <div className="rounded-2xl border bg-card p-3 shadow-sm sm:p-4">
        <Barre barre={barre} anno={anno} />
        <p className="mt-3 text-xs text-muted-foreground sm:text-sm">
          Blu fino a giugno {anno + 1}, con la barra a righe senza data:{" "}
          <b className="text-pa-blu">{euro(entro, 0)}</b>, la cifra della
          cascata ("Esce entro giugno"). A righe il secondo acconto {anno} dei
          soci, senza data finché non compare l'F24. Azzurro da luglio a
          novembre: è anche questo nella cifra da mettere da parte, che arriva
          fino a novembre. Verde la parte già pagata.
        </p>
        <ul className="mt-2">
          {lista.map((r) => (
            <Riga key={r.chiave} r={r} />
          ))}
        </ul>
        <details className="mt-2 border-t pt-2">
          <summary className="cursor-pointer list-none text-sm font-semibold text-pa-blu">
            Tutte le scadenze, anche quelle pagate ›
          </summary>
          <div className="mt-2">
            <ElencoCompleto elenco={elencoScadenze(righe, qe, anno, soci)} />
          </div>
        </details>
        <p className="mt-2 text-xs text-muted-foreground">
          "Pagato" si mette da solo quando negli estratti compare il bonifico
          allo studio dal conto della banca o l'F24 della società
          {qe.f24_letti ? "" : " (F24 della società non letti in questo giro)"}.
          Il ravvedimento usa i tassi di legge verificati il{" "}
          {dataIt(qe.tassi.verificati_il)}: {qe.fonti}.
        </p>
      </div>
    </section>
  );
};
