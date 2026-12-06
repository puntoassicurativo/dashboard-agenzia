/**
 * Fatture for the partners (general plan of 02-03/12/2026, phase 2): the page opens on the invoices to pay; below, month
 * by month, the invoices received from the start of the bank statement, a closed month in one line with its total that
 * opens at a click. The complete page (outflows without an invoice, invoices on their way, to check, different amount)
 * is the owner's, in Controlli > Fatture.
 */
import { Link, Navigate, useLocation, useSearchParams } from "react-router";

import { useRuolo } from "./accesso";
import { useBlocchi } from "./datiLati";
import { ErroreCaricamento } from "./ErroreCaricamento";
import { DA_MESE, daCassetto } from "./fattureCassetto";
import {
  type Fattura,
  type FatturaCassetto,
  type FiltroFatture,
  filtra,
  TIPI,
  type Tipo,
} from "./fattureUnite";
import { dataIt, euro, nomeMese } from "./formato";
import type { StatoIndietro } from "./Indietro";
import { Pagina } from "./Lato";
import { Esporta } from "./Esporta";
import { elencoFatture } from "./esportaFatture";
import { applicaSegnalate, type Segnalata } from "./segnalate";
import { CosaMancaFile } from "./CosaMancaFile";
import { SegnalaPagata, useSegnalate } from "./SegnalaPagata";
import { type Spiegazione, Spiegato } from "./Spiega";
import { spiegaGruppo } from "./spiegaFatture";

export { DA_MESE };

const tondo = (v: number): number => Math.round(v * 100) / 100;
const somma = (r: Fattura[]): number =>
  tondo(
    r.reduce(
      (s, x) =>
        s + (x.dettaglio.startsWith("nota di credito") ? 0 : (x.importo ?? 0)),
      0,
    ),
  );
/** plan v5 (block 4): Controlli opened from this page shows "‹ Indietro" (it is a menu page, normally without it) */
const DA_FUORI: StatoIndietro = { indietro: true };

const quante = (n: number) => (n === 1 ? "1 fattura" : `${n} fatture`);

/** Pure: invoices to pay, those flagged paid (plan v5 block 13) and the months (newest first) from DA_MESE. */
export const fattureSoci = (
  mesi: Record<string, { fatture?: FatturaCassetto[] }>,
  segnalate?: Segnalata[],
  oggi?: Date,
): {
  daPagare: Fattura[];
  segnalate: Fattura[];
  mesi: { mese: string; righe: Fattura[] }[];
} => {
  const tutte = applicaSegnalate(
    Object.entries(mesi)
      .filter(([m]) => m >= DA_MESE)
      .flatMap(([, v]) => (v.fatture ?? []).map((f, i) => daCassetto(f, i))),
    segnalate,
    oggi,
  );
  const perMese = new Map<string, Fattura[]>();
  for (const f of tutte)
    perMese.set(f.mese, [...(perMese.get(f.mese) ?? []), f]);
  return {
    daPagare: tutte
      .filter((f) => f.stato === "da pagare")
      .sort((a, b) => a.data.localeCompare(b.data)),
    segnalate: tutte
      .filter((f) => f.stato === "segnalata pagata")
      .sort((a, b) => a.data.localeCompare(b.data)),
    mesi: [...perMese.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([mese, righe]) => ({
        mese,
        righe: righe.sort((a, b) => b.data.localeCompare(a.data)),
      })),
  };
};

const spiegaMese = (mese: string, righe: Fattura[]): Spiegazione => ({
  titolo: `Fatture di ${nomeMese(mese)}`,
  cosa: "Totale delle fatture ricevute nel mese (note di credito escluse).",
  calcolo: [
    { voce: quante(righe.length), valore: somma(righe) },
    { voce: "Totale", valore: somma(righe), segno: "=" },
  ],
  fonte: "cassetto fiscale (Fatture e Corrispettivi)",
  elenco: {
    titolo: `Fatture di ${nomeMese(mese)}`,
    colonne: ["Data", "Fornitore", "Importo", "Stato"],
    righe: righe.map((r) => [dataIt(r.data), r.fornitore, r.importo, r.stato]),
    totale: ["Totale", "", somma(righe), ""],
  },
});

const RigaFattura = ({
  f,
  disponibile = false,
}: {
  f: Fattura;
  /** plan v5 block 13: the table of the flags is there, the button can show */
  disponibile?: boolean;
}) => (
  <li className="flex flex-wrap items-baseline justify-between gap-x-3 border-t py-2 text-sm">
    <span className="min-w-0 flex-1">
      <span className="font-medium">{f.fornitore}</span>{" "}
      <span className="text-muted-foreground">
        {dataIt(f.data)}, {f.dettaglio}
      </span>
      <SegnalaPagata f={f} disponibile={disponibile} />
    </span>
    <span className="tabular-nums whitespace-nowrap">
      <Spiegato spiega={f.spiega}>{euro(f.importo)}</Spiegato>
      <span
        className={`ml-2 rounded px-1.5 py-0.5 text-xs ${
          f.stato === "da pagare"
            ? "bg-amber-100 text-amber-900"
            : f.stato === "segnalata pagata"
              ? "bg-pa-blu-chiaro text-pa-blu"
              : f.stato === "pagata"
                ? "bg-pa-verde-chiaro text-pa-verde-scuro"
                : "bg-muted text-muted-foreground"
        }`}
      >
        {f.stato}
      </span>
    </span>
  </li>
);

/** The filter of an address like /fatture?tipo=subagenti or ?cerca=... (bell, Soldi, Da fare, old links). */
const filtroDa = (p: URLSearchParams): FiltroFatture & { attivo: boolean } => {
  const f = {
    tipo: (p.get("tipo") ?? "tutte") as Tipo | "tutte",
    stato: (p.get("stato") ?? "tutti") as FiltroFatture["stato"],
    mese: p.get("mese") ?? "",
    cerca: p.get("cerca") ?? "",
  };
  return {
    ...f,
    attivo:
      f.tipo !== "tutte" ||
      f.stato !== "tutti" ||
      f.mese !== "" ||
      f.cerca.trim() !== "",
  };
};

const nomeFiltro = (f: FiltroFatture): string =>
  [
    f.tipo !== "tutte" ? (TIPI[f.tipo] ?? f.tipo).toLowerCase() : "",
    f.cerca?.trim() ? `"${f.cerca.trim()}"` : "",
    f.stato !== "tutti" ? f.stato : "",
    f.mese ? nomeMese(f.mese) : "",
  ]
    .filter(Boolean)
    .join(", ");

export const FattureSoci = () => {
  const q = useBlocchi<{ fatture?: FatturaCassetto[] }, unknown>("fatture");
  const ruolo = useRuolo();
  const lette = useSegnalate();
  const [parametri] = useSearchParams();
  const { search } = useLocation();
  const filtro = filtroDa(parametri);
  // check of 03/12/2026: the links with a filter (bell, Soldi, Da fare) opened the plain list. The owner gets the
  // complete page with the filters; a partner gets the filtered invoices here.
  if (filtro.attivo && ruolo.isPending)
    return (
      <div className="p-4 text-muted-foreground">Carico le fatture...</div>
    );
  if (filtro.attivo && ruolo.data?.controlli)
    return (
      <Navigate to={`/controlli/fatture${search}`} replace state={DA_FUORI} />
    );
  if (q.isPending)
    return (
      <div className="p-4 text-muted-foreground">Carico le fatture...</div>
    );
  if (q.error) return <ErroreCaricamento errore={q.error} />;
  const { daPagare, segnalate, mesi } = fattureSoci(q.data?.mesi ?? {}, lette);
  const disponibile = lette !== undefined;
  const trovate = filtro.attivo
    ? filtra(
        mesi.flatMap((m) => m.righe),
        filtro,
      )
    : [];
  const corrente = mesi[0]?.mese;
  return (
    <Pagina
      titolo="Fatture"
      indietro="/soldi"
      azioni={
        // plan v5 block 12: the invoices shown (the filtered ones when a filter is on), every column
        <Esporta
          titolo="Fatture"
          filtri={
            filtro.attivo
              ? `filtri: ${nomeFiltro(filtro)}`
              : `tutte le fatture dal ${nomeMese(DA_MESE)}`
          }
          elenco={elencoFatture(
            filtro.attivo ? trovate : mesi.flatMap((m) => m.righe),
          )}
        />
      }
      sotto={
        <>
          Le fatture ricevute dal {nomeMese(DA_MESE)}.
          {ruolo.data?.controlli && (
            <>
              {" "}
              <Link
                to="/controlli/fatture"
                state={DA_FUORI}
                className="text-pa-blu no-underline hover:underline"
              >
                Elenco completo coi controlli ›
              </Link>
            </>
          )}
        </>
      }
    >
      {/* plan v5 block 15: invoices of the drawer or statements still to come */}
      <CosaMancaFile temi={["cassetto", "banca"]} />
      {filtro.attivo && (
        <section className="rounded-2xl border border-l-4 border-l-pa-blu bg-card p-3 shadow-sm sm:p-4">
          <h2 className="text-base font-semibold">
            Fatture: {nomeFiltro(filtro)}{" "}
            <span className="font-normal text-muted-foreground">
              {trovate.length ? (
                <>
                  {quante(trovate.length)},{" "}
                  <Spiegato
                    spiega={spiegaGruppo(
                      `Fatture: ${nomeFiltro(filtro)}`,
                      trovate,
                    )}
                  >
                    {euro(somma(trovate))}
                  </Spiegato>
                </>
              ) : (
                "nessuna"
              )}
            </span>
          </h2>
          {trovate.length > 0 && (
            <ul className="mt-1">
              {trovate.map((f) => (
                <RigaFattura key={f.chiave} f={f} />
              ))}
            </ul>
          )}
          <Link to="/fatture" className="mt-2 inline-block text-sm text-pa-blu">
            Togli il filtro
          </Link>
        </section>
      )}
      <section className="rounded-2xl border border-l-4 border-l-amber-500 bg-card p-3 shadow-sm sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-base font-semibold">
            Da pagare{" "}
            <span className="font-normal text-muted-foreground">
              {daPagare.length ? (
                <>
                  {quante(daPagare.length)},{" "}
                  <Spiegato
                    spiega={spiegaGruppo("Fatture da pagare", daPagare)}
                  >
                    {euro(somma(daPagare))}
                  </Spiegato>
                </>
              ) : (
                "nessuna"
              )}
            </span>
          </h2>
          {daPagare.length > 0 && (
            <Esporta
              titolo="Fatture da pagare"
              elenco={elencoFatture(daPagare)}
            />
          )}
        </div>
        {daPagare.length ? (
          <ul className="mt-1">
            {daPagare.map((f) => (
              <RigaFattura key={f.chiave} f={f} disponibile={disponibile} />
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            Tutte le fatture ricevute risultano pagate.
          </p>
        )}
        {segnalate.length > 0 && (
          <div className="mt-3">
            <h3 className="text-sm font-semibold">
              Segnalate pagate, si aspetta la banca{" "}
              <span className="font-normal text-muted-foreground">
                {quante(segnalate.length)},{" "}
                <Spiegato
                  spiega={spiegaGruppo("Fatture segnalate pagate", segnalate)}
                >
                  {euro(somma(segnalate))}
                </Spiegato>
              </span>
            </h3>
            <ul className="mt-1">
              {segnalate.map((f) => (
                <RigaFattura key={f.chiave} f={f} disponibile={disponibile} />
              ))}
            </ul>
          </div>
        )}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="titolo-sezione">Mese per mese</h2>
        {mesi.map(({ mese, righe }) => (
          <details
            key={mese}
            open={mese === corrente}
            className="rounded-xl border bg-card px-3 py-2"
          >
            <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3">
              <span className="font-medium capitalize">{nomeMese(mese)}</span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {quante(righe.length)} ·{" "}
                <Spiegato spiega={spiegaMese(mese, righe)}>
                  {euro(somma(righe), 0)}
                </Spiegato>
              </span>
            </summary>
            <ul className="mt-1">
              {righe.map((f) => (
                <RigaFattura key={f.chiave} f={f} />
              ))}
            </ul>
          </details>
        ))}
      </section>
    </Pagina>
  );
};
