/**
 * Plan v5 block 10: in the renewal detail, who renews little, by point of sale or by producer. Bars with the agency's
 * average line; a tap on a bar opens its lost policies (for the cars also the company they moved to). Shown only when
 * the run writes the counts (rinnovi.PER_PUNTO): with the switch off the page is as before.
 */
import { useState } from "react";

import { Attesa } from "./Attesa";
import { useBlocchi } from "./datiLati";
import { ErroreCaricamento } from "./ErroreCaricamento";
import { ElencoCompleto, Spiegato } from "./Spiega";
import { Esporta } from "./Esporta";
import { numero } from "./formato";
import {
  type LineaRinnovi,
  NOMI_RINNOVI,
  percento,
  type PeriodoRinnovi,
  type RinnoviInfo,
  type RinnoviMese,
  tasso,
} from "./rinnovi";
import {
  type BarraRinnovi,
  type GruppoRinnovi,
  NOMI_TIPO,
  type PerseInfo,
  type PerseMese,
  persePer,
  quadroRinnovi,
  spiegaBarra,
  spiegaMedia,
} from "./rinnoviPunti";

const Chip = ({
  attivo,
  onClick,
  children,
}: {
  attivo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    aria-pressed={attivo}
    onClick={onClick}
    className={`rounded-full border px-3 py-1 text-xs sm:text-sm ${
      attivo
        ? "border-pa-blu bg-pa-blu text-white"
        : "border-pa-blu/40 text-pa-blu hover:bg-pa-blu-chiaro"
    }`}
  >
    {children}
  </button>
);

const COLORE: Record<string, string> = {
  nostro: "bg-pa-blu",
  subagente: "bg-pa-blu/55",
  broker: "bg-slate-400",
};

const ElencoPerse = ({
  mesi,
  linea,
  gruppo,
  b,
  testo,
}: {
  mesi: string[];
  linea: LineaRinnovi;
  gruppo: GruppoRinnovi;
  b: BarraRinnovi;
  testo: string;
}) => {
  // loaded only when a bar is opened: the list is the heavy part of the renewals
  const q = useBlocchi<PerseMese, PerseInfo>("rinnovi_perse");
  if (q.isPending) return <Attesa />;
  if (q.error) return <ErroreCaricamento errore={q.error} />;
  const info = q.data.info;
  const righe = persePer(q.data.mesi, mesi, linea, gruppo, b.nome).sort(
    (x, y) => x.scadenza.localeCompare(y.scadenza),
  );
  const auto = linea !== "re";
  const prima = info && mesi.some((m) => m < info.dal);
  return (
    <div className="mt-2 rounded-xl bg-muted/40 p-3">
      <ElencoCompleto
        elenco={{
          titolo: `Polizze non rinnovate, ${b.nome}, ${testo}`,
          colonne: [
            "Cliente",
            "Polizza",
            "Scadenza",
            gruppo === "punto" ? "Produttore" : "Punto vendita",
            ...(linea === "insieme" ? ["Ramo"] : []),
            ...(auto ? ["Dove è andata"] : []),
          ],
          unita: `${numero(righe.length)} polizze non rinnovate e non tolte.`,
          righe: righe.map((x) => [
            x.nome ?? "nome non in BO",
            x.polizza,
            x.scadenza.split("-").reverse().join("/"),
            gruppo === "punto" ? x.produttore : x.punto,
            ...(linea === "insieme"
              ? [x.linea === "auto" ? "auto" : "RE"]
              : []),
            ...(auto
              ? [
                  x.linea === "re"
                    ? "non si sa (RE)"
                    : (x.compagnia ?? "non trovata"),
                ]
              : []),
          ]),
        }}
      />
      <p className="mt-1 text-xs text-muted-foreground">
        {prima &&
          `L'elenco parte da ${info.dal.split("-").reverse().join("/")}: i mesi prima non ci sono. `}
        {info?.fonte}
      </p>
    </div>
  );
};

export const RinnoviPerPunto = ({
  dati,
  info,
  p,
}: {
  dati: Record<string, RinnoviMese>;
  info: RinnoviInfo;
  p: PeriodoRinnovi;
}) => {
  const [gruppo, setGruppo] = useState<GruppoRinnovi>("punto");
  const [linea, setLinea] = useState<LineaRinnovi>("insieme");
  const [aperta, setAperta] = useState<string | null>(null);
  if (!info.per_punto) return null;
  const q = quadroRinnovi(
    dati,
    p.mesi,
    p.mesiAp,
    linea,
    gruppo,
    info.tipi_punto ?? {},
  );
  const media = tasso(q.media);
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="titolo-sezione">Chi rinnova poco</div>
        {/* plan v5 block 12: the bars as a list, with the choices in use */}
        <Esporta
          titolo={`Rinnovi per ${gruppo === "punto" ? "punto vendita" : "produttore"}`}
          filtri={`${p.testo}, ${NOMI_RINNOVI[linea]}, media dell'agenzia ${percento(media)}`}
          elenco={{
            colonne: [
              gruppo === "punto" ? "Punto vendita" : "Produttore",
              "In scadenza",
              "Rinnovate",
              "Tolte",
              "Non rinnovate",
              "Tasso",
              p.testoAp,
            ],
            righe: q.barre.map((b) => [
              b.tipo && b.tipo !== "nostro" ? `${b.nome} (${b.tipo})` : b.nome,
              String(b.conto.scadenza),
              String(b.conto.rinnovate),
              String(b.conto.tolte),
              String(b.perse),
              percento(b.tasso),
              b.ap != null ? percento(b.ap) : "",
            ]),
            unita: "Polizze e tassi di rinnovo.",
          }}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Chip
          attivo={gruppo === "punto"}
          onClick={() => {
            setGruppo("punto");
            setAperta(null);
          }}
        >
          Punto vendita
        </Chip>
        <Chip
          attivo={gruppo === "produttore"}
          onClick={() => {
            setGruppo("produttore");
            setAperta(null);
          }}
        >
          Produttore
        </Chip>
        <span className="mx-1 hidden w-px bg-border sm:block" />
        {(["insieme", "auto", "re"] as LineaRinnovi[]).map((l) => (
          <Chip
            key={l}
            attivo={linea === l}
            onClick={() => {
              setLinea(l);
              setAperta(null);
            }}
          >
            {l === "insieme" ? "Auto e RE" : l === "auto" ? "Auto" : "RE"}
          </Chip>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {p.testo}, {NOMI_RINNOVI[linea]}. Media dell'agenzia{" "}
        <strong className="text-foreground">
          <Spiegato spiega={spiegaMedia(q, linea, p.testo)}>
            {percento(media)}
          </Spiegato>
        </strong>{" "}
        (la linea), subagenti e broker compresi. Tocca una barra per le polizze
        non rinnovate.
      </p>
      <ul className="mt-3 flex flex-col gap-3">
        {q.barre.map((b) => {
          const apri = aperta === b.nome;
          return (
            <li key={b.nome}>
              <div className="flex flex-col text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                <span className="min-w-0 sm:truncate">
                  {b.nome}
                  {b.tipo && b.tipo !== "nostro" && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      {NOMI_TIPO[b.tipo]}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  <strong>
                    <Spiegato
                      spiega={spiegaBarra(
                        dati,
                        p.mesi,
                        linea,
                        gruppo,
                        b,
                        p.testo,
                      )}
                    >
                      {percento(b.tasso)}
                    </Spiegato>
                  </strong>
                  <span className="ml-1 text-xs text-muted-foreground">
                    su {numero(b.conto.scadenza - b.conto.tolte)}
                    {b.ap != null && ` · ${p.testoAp} ${percento(b.ap)}`}
                  </span>
                </span>
              </div>
              <button
                type="button"
                aria-expanded={apri}
                aria-label={`Polizze non rinnovate di ${b.nome}: ${b.perse}`}
                onClick={() => setAperta(apri ? null : b.nome)}
                className="relative mt-1 block h-4 w-full rounded-full bg-muted"
              >
                <span
                  className={`absolute inset-y-0 left-0 rounded-full ${COLORE[b.tipo ?? "nostro"]}`}
                  style={{ width: `${Math.min(b.tasso ?? 0, 100)}%` }}
                />
                {media != null && (
                  <span
                    className="absolute -inset-y-1 w-0.5 bg-foreground"
                    style={{ left: `${Math.min(media, 100)}%` }}
                  />
                )}
              </button>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {apri ? "▾" : "▸"} {numero(b.perse)} non rinnovate
              </div>
              {apri && (
                <ElencoPerse
                  mesi={p.mesi}
                  linea={linea}
                  gruppo={gruppo}
                  b={b}
                  testo={p.testo}
                />
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Blu scuro i 4 punti vendita dell'agenzia, blu chiaro i subagenti, grigio
        i broker. Il numero in cima alla pagina resta quello dei 4 punti
        vendita.
      </p>
    </section>
  );
};
