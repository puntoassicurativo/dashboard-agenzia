/**
 * Plan v5 block 11: commissions by point of sale in the Provvigioni detail, this year (dark) against the same days of
 * last year (light), for the month of the tile or from January. The run writes andamento_blocchi type "provv_punti"
 * only with provv_punti.ACCESO: without it nothing is shown. Names arrive with the data (partners only).
 */
import { useState } from "react";

import { useBlocchi } from "./datiLati";
import { euro } from "./formato";
import { type Spiegazione, Spiegato } from "./Spiega";
import { Esporta } from "./Esporta";

export interface ProvvPunto {
  ac: number;
  ap: number;
  passive_ac: number;
  passive_ap: number;
  titoli_ac: number;
  titoli_ap: number;
  /** 17/12/2026: the three sub-agents, share of the decade (0.8); passive_* is then that share, BO's figure in passive_bo_* */
  quota_sub?: number;
  passive_bo_ac?: number;
  passive_bo_ap?: number;
}

export interface PeriodoProvv {
  dal: string;
  al: string;
  dal_ap: string;
  al_ap: string;
  punti: Record<string, ProvvPunto>;
  totale_ac: number;
  totale_ap: number;
}

export interface ProvvPuntiInfo {
  data_dati: string;
  mese: PeriodoProvv;
  anno: PeriodoProvv;
  tipi_punto: Record<string, "nostro" | "subagente" | "broker">;
  fonte: string;
}

const data = (s: string): string => s.split("-").reverse().join("/");

/** Rows of the chart, most commissions first; the share of each over the total. */
export const righeProvv = (p: PeriodoProvv) =>
  Object.entries(p.punti)
    .map(([nome, x]) => ({ nome, ...x }))
    .sort((a, b) => b.ac - a.ac);

export const crescita = (ac: number, ap: number): number | null =>
  ap > 0 ? ((ac - ap) / ap) * 100 : null;

const spiega = (
  nome: string,
  x: ProvvPunto,
  p: PeriodoProvv,
  fonte: string,
): Spiegazione => ({
  titolo: `Provvigioni di ${nome}`,
  cosa:
    `Provvigioni di acquisto e di incasso dei titoli incassati da questo punto vendita dal ${data(p.dal)} al ${data(p.al)}, danni e vita, contro gli stessi giorni dell'anno prima. ` +
    (x.quota_sub != null
      ? `Al subagente va il ${Math.round(x.quota_sub * 100)}% delle provvigioni, come nelle mail della decade: all'agenzia resta la differenza. BO scrive passive per ${euro(x.passive_bo_ac ?? 0)}, ma non sono quelle che si pagano.`
      : "Le passive sono la parte che va al produttore o al broker: all'agenzia resta la differenza."),
  calcolo: [
    { voce: `Provvigioni ${p.al.slice(0, 4)}`, valore: x.ac },
    {
      voce:
        x.quota_sub != null
          ? `di cui al subagente (${Math.round(x.quota_sub * 100)}%)`
          : "di cui passive (al produttore o al broker)",
      valore: x.passive_ac,
    },
    {
      voce: "restano all'agenzia",
      valore: Math.round((x.ac - x.passive_ac) * 100) / 100,
      segno: "=",
    },
    { voce: `Provvigioni ${p.al_ap.slice(0, 4)}, stessi giorni`, valore: x.ap },
    { voce: "Titoli incassati quest'anno", valore: String(x.titoli_ac) },
  ],
  fonte,
});

const spiegaTotale = (p: PeriodoProvv, fonte: string): Spiegazione => ({
  titolo: "Provvigioni di tutti i punti vendita",
  cosa: "La somma delle barre: è la cifra del riquadro Provvigioni (stessi titoli, stessi giorni).",
  calcolo: [
    ...righeProvv(p).map((r) => ({
      voce: r.nome,
      valore: r.ac,
      segno: "+" as const,
    })),
    { voce: "Totale", valore: p.totale_ac, segno: "=" },
  ],
  fonte,
});

export const ProvvPerPunto = () => {
  const q = useBlocchi<unknown, ProvvPuntiInfo>("provv_punti");
  const [periodo, setPeriodo] = useState<"mese" | "anno">("anno");
  const info = q.data?.info;
  if (!info) return null;
  const p = info[periodo];
  const righe = righeProvv(p);
  const max = Math.max(1, ...righe.flatMap((r) => [r.ac, r.ap]));
  const annoAc = p.al.slice(0, 4);
  const annoAp = p.al_ap.slice(0, 4);
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="titolo-sezione">Per punto vendita</div>
        {/* plan v5 block 12: the bars as a list, same period */}
        <Esporta
          titolo="Provvigioni per punto vendita"
          filtri={`dal ${data(p.dal)} al ${data(p.al)}, contro gli stessi giorni del ${annoAp}`}
          elenco={{
            colonne: [
              "Punto vendita",
              annoAc,
              annoAp,
              "Passive (subagente o produttore)",
              "Restano all'agenzia",
            ],
            righe: righe.map((r) => [
              info.tipi_punto[r.nome] && info.tipi_punto[r.nome] !== "nostro"
                ? `${r.nome} (${info.tipi_punto[r.nome]})`
                : r.nome,
              r.ac,
              r.ap,
              r.passive_ac,
              Math.round((r.ac - r.passive_ac) * 100) / 100,
            ]),
            totale: ["Totale", p.totale_ac, p.totale_ap, null, null],
          }}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {(
          [
            ["anno", "Da gennaio"],
            ["mese", "Mese"],
          ] as const
        ).map(([k, t]) => (
          <button
            key={k}
            type="button"
            aria-pressed={periodo === k}
            onClick={() => setPeriodo(k)}
            className={`rounded-full border px-3 py-1 text-xs sm:text-sm ${
              periodo === k
                ? "border-pa-blu bg-pa-blu text-white"
                : "border-pa-blu/40 text-pa-blu hover:bg-pa-blu-chiaro"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Dal {data(p.dal)} al {data(p.al)}: in tutto{" "}
        <strong className="text-foreground tabular-nums">
          <Spiegato spiega={spiegaTotale(p, info.fonte)}>
            {euro(p.totale_ac, 0)}
          </Spiegato>
        </strong>{" "}
        ({annoAp} negli stessi giorni {euro(p.totale_ap, 0)}).
      </p>
      <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-pa-blu" />
          {annoAc}
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-pa-blu/30" />
          {annoAp}
        </span>
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {righe.map((r) => {
          const c = crescita(r.ac, r.ap);
          const tipo = info.tipi_punto[r.nome];
          return (
            <li key={r.nome}>
              <div className="flex flex-col text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                <span className="min-w-0">
                  {r.nome}
                  {tipo && tipo !== "nostro" && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      {tipo}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  <strong>
                    <Spiegato spiega={spiega(r.nome, r, p, info.fonte)}>
                      {euro(r.ac, 0)}
                    </Spiegato>
                  </strong>
                  <span className="ml-1 text-xs text-muted-foreground">
                    {annoAp} {euro(r.ap, 0)}
                    {c != null &&
                      ` · ${c >= 0 ? "+" : ""}${c.toFixed(1).replace(".", ",")}%`}
                  </span>
                </span>
              </div>
              <div className="mt-1 flex flex-col gap-0.5" aria-hidden>
                <span
                  className="block h-3 rounded-full bg-pa-blu"
                  style={{ width: `${(Math.max(r.ac, 0) / max) * 100}%` }}
                />
                <span
                  className="block h-3 rounded-full bg-pa-blu/30"
                  style={{ width: `${(Math.max(r.ap, 0) / max) * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Provvigioni dell'agenzia sui titoli incassati da ogni punto vendita,
        prima della parte dei subagenti (nella tendina di ogni cifra: per i
        subagenti della decade l'80%, come nelle mail della decade). Dati al{" "}
        {data(info.data_dati)}.
      </p>
    </section>
  );
};
