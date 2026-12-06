/**
 * /cruscotto/rinnovi: the renewal rate written out (plan of 30/11/2026, step 8). From January to the last month closed
 * by BO: auto and RE together, each line month by month, and the removals by reason. Counts only, no names; with the
 * switch of plan v5 block 10 also by point of sale and producer, with the lost policies (names from the data).
 */
import { Attesa } from "./Attesa";
import { useBlocchi } from "./datiLati";
import { ErroreCaricamento } from "./ErroreCaricamento";
import { RinnoviPerPunto } from "./RinnoviPerPunto";
import { ElencoCompleto, Spiegato } from "./Spiega";
import { numero } from "./formato";
import {
  contoPeriodo,
  type LineaRinnovi,
  motiviTolte,
  NOMI_RINNOVI,
  percento,
  periodoRinnovi,
  type RinnoviInfo,
  type RinnoviMese,
  spiegaRinnovi,
  tasso,
} from "./rinnovi";

const LINEE: LineaRinnovi[] = ["insieme", "auto", "re"];

export const RinnoviDettaglio = () => {
  const q = useBlocchi<RinnoviMese, RinnoviInfo>("rinnovi");
  if (q.isPending) return <Attesa />;
  if (q.error) return <ErroreCaricamento errore={q.error} />;
  const info = q.data.info;
  const dati = q.data.mesi;
  const p = periodoRinnovi("anno", "", info?.fino_a ?? null);
  if (!info || !p)
    return (
      <p className="text-muted-foreground">
        Il tasso di rinnovo non è ancora stato calcolato: lo scrive il giro una
        volta a settimana.
      </p>
    );
  const motivi = motiviTolte(dati, p.mesi);
  return (
    <>
      <section className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        {LINEE.map((l) => {
          const ac = tasso(contoPeriodo(dati, p.mesi, l));
          const ap = tasso(contoPeriodo(dati, p.mesiAp, l));
          return (
            <div key={l} className="rounded-2xl border bg-card p-4">
              <div className="text-sm text-muted-foreground">
                Tasso di rinnovo {NOMI_RINNOVI[l]}, {p.testo}
              </div>
              <div className="text-2xl font-bold tabular-nums">
                <Spiegato spiega={spiegaRinnovi(dati, info, p, l)}>
                  {percento(ac)}
                </Spiegato>
              </div>
              <div className="text-sm text-muted-foreground tabular-nums">
                {p.testoAp}{" "}
                <Spiegato spiega={spiegaRinnovi(dati, info, p, l, true)}>
                  {percento(ap)}
                </Spiegato>
              </div>
            </div>
          );
        })}
      </section>
      {/* plan v5 block 10: by point of sale and producer, only with rinnovi.PER_PUNTO */}
      <RinnoviPerPunto dati={dati} info={info} p={p} />
      {LINEE.map((l) => {
        const elenco = spiegaRinnovi(dati, info, p, l).elenco;
        return elenco ? (
          <section key={l} className="rounded-2xl border bg-card p-4">
            <h2 className="mb-1 text-base font-semibold">{elenco.titolo}</h2>
            <ElencoCompleto elenco={elenco} />
          </section>
        ) : null;
      })}
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="mb-1 text-base font-semibold">
          Tolte dal conto, {p.testo}
        </h2>
        <p className="mb-2 text-sm text-muted-foreground">
          Polizze non rinnovate che non sono clienti andati via: per queste
          NA108 ha la vendita, la demolizione, la sostituzione o la riforma
          della polizza entro {info.finestra_giorni} giorni dalla scadenza.
        </p>
        <ElencoCompleto
          elenco={{
            titolo: "Per motivo",
            colonne: ["Motivo", "Auto", "RE"],
            unita: "Numero di polizze.",
            righe: motivi.map((m) => [m.motivo, numero(m.auto), numero(m.re)]),
            totale: [
              "Totale",
              numero(motivi.reduce((s, m) => s + m.auto, 0)),
              numero(motivi.reduce((s, m) => s + m.re, 0)),
            ],
          }}
        />
      </section>
      <p className="text-xs text-muted-foreground">{info.riferimento}</p>
      <p className="text-xs text-muted-foreground">
        {info.fonte} Calcolato il {info.dati_al.split("-").reverse().join("/")}.
      </p>
    </>
  );
};
