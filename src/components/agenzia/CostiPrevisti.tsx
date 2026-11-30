/**
 * "Costi previsti a fine anno" on the Tasse page (partners only, plan of 30/11/2026, step 3): the costs the partners
 * expect to pay by December, with Aggiungi / Cambia / Togli. The section recomputes at once (costiPrevisti.ts, same
 * rules and rounding as the agent); the rest of the pages follow with the next morning run.
 */
import { useState } from "react";

import { CostiPrevistiModulo } from "./CostiPrevistiModulo";
import {
  type CostoCalcolato,
  type Ricalcolo,
  ricalcola,
  type VoceGiro,
} from "./calcoloCostiPrevisti";
import { dataIt, euro, meseSolo } from "./formato";
import { nomi } from "./nomi";
import { type RigaCalcolo, type Spiegazione, Spiegato } from "./Spiega";
import { IRAP_RATE } from "./tasse";
import { useCostiPrevisti, useTogliCosto } from "./useCostiPrevisti";

const FONTE_TABELLA =
  "elenco dei costi previsti (questa pagina); pagato in banca dal giro del mattino (estratti conto)";

interface CostiPrevistiProps {
  anno: number;
  /** what the morning run found for each cost (fiscale row) */
  giro: VoceGiro[];
  utileSenzaPrevisti: number;
  ritenute: number;
  inpsPagati: number;
  mesiAlSaldo: number;
  /** December figures of the morning run, to say when the page and the run differ */
  utileDelGiro: number;
}

const spiegaVoce = (v: CostoCalcolato): Spiegazione => ({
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
    { voce: "Pagato segnato a mano", valore: v.pagatoAMano, segno: "-" },
    { voce: "Resta da pagare (mai sotto zero)", valore: v.resta, segno: "=" },
  ],
  fonte: FONTE_TABELLA,
});

const spiegaTotale = (r: Ricalcolo): Spiegazione => ({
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

const spiegaUtile = (r: Ricalcolo): Spiegazione => ({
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

const spiegaSocio = (r: Ricalcolo, i: 0 | 1): Spiegazione => {
  const chi = nomi().soci[i];
  const valore = i === 0 ? r.tasse.firstPartner : r.tasse.secondPartner;
  const pezzi = r.tasse.inps + r.tasse.irpef + r.tasse.surtax;
  const centesimo = Math.round((valore - pezzi) * 100) / 100;
  return {
    titolo: `Tasse di ${chi}`,
    cosa: `Sulla metà dell'utile fiscale (${euro(r.tasse.share)}): contributi INPS, IRPEF e addizionali, stesse aliquote di Simula tasse.`,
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
    fonte: "aliquote di Simula tasse",
  };
};

const spiegaTasse = (r: Ricalcolo): Spiegazione => ({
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
  fonte: "aliquote di Simula tasse",
});

const spiegaIrap = (r: Ricalcolo): Spiegazione => ({
  titolo: "IRAP della SNC",
  cosa: "Imposta regionale della società, sull'utile fiscale previsto.",
  calcolo: [
    { voce: "Utile fiscale previsto", valore: r.utile },
    {
      voce: "aliquota",
      valore: `${(IRAP_RATE * 100).toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`,
      segno: "x",
    },
    { voce: "IRAP", valore: r.tasse.irap, segno: "=" },
  ],
  fonte: "aliquote di Simula tasse",
});

const spiegaResta = (r: Ricalcolo): Spiegazione => ({
  titolo: "Resta da pagare (stima)",
  cosa: "Tasse dell'anno meno quello che è già stato versato.",
  calcolo: [
    { voce: "Tasse dell'anno", valore: r.tasse.total },
    { voce: "Ritenute già trattenute", valore: r.ritenute, segno: "-" },
    { voce: "INPS fissi già pagati", valore: r.inpsPagati, segno: "-" },
    { voce: "Resta da pagare", valore: r.restaDaPagare, segno: "=" },
  ],
  fonte: "ritenute e INPS dalla riga tasse del giro del mattino",
});

const spiegaDaParte = (r: Ricalcolo): Spiegazione => ({
  titolo: "Da mettere da parte ogni mese (stima)",
  cosa: "Quello che resta da pagare diviso i mesi che mancano al saldo di fine giugno.",
  calcolo: [
    { voce: "Resta da pagare", valore: r.restaDaPagare },
    { voce: "mesi", valore: String(r.mesiAlSaldo), segno: ":" },
    { voce: "Al mese", valore: r.daParteAlMese, segno: "=" },
  ],
  fonte: "riga tasse del giro del mattino",
});

const Voce = ({
  v,
  anno,
  chi,
}: {
  v: CostoCalcolato;
  anno: number;
  chi: string;
}) => {
  const togli = useTogliCosto();
  const [cambia, setCambia] = useState(false);
  const [sicuro, setSicuro] = useState(false);
  const r = v.riga;
  return (
    <li className="border-t py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{r.voce}</span>
        <span className="tabular-nums">
          resta <Spiegato spiega={spiegaVoce(v)}>{euro(v.resta)}</Spiegato>
        </span>
      </div>
      <div className="text-xs text-muted-foreground tabular-nums">
        previsto {euro(r.importo)}
        {v.pagato > 0 && `, già pagato ${euro(v.pagato)}`}
        {r.mese
          ? `, a ${meseSolo(`${anno}-${String(r.mese).padStart(2, "0")}`)}`
          : ""}
        {r.cerca ? `, in banca "${r.cerca}"` : ""}
        {v.bancaDaAggiornare ? " (la banca si guarda domattina)" : ""}. Inserito{" "}
        {chi} il {dataIt(r.quando)}.{r.nota ? ` Nota: ${r.nota}` : ""}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          className="rounded border px-2 py-0.5 hover:bg-muted"
          onClick={() => setCambia(!cambia)}
        >
          Cambia
        </button>
        {sicuro ? (
          <>
            <span>Togliere questo costo?</span>
            <button
              type="button"
              className="rounded border border-red-300 px-2 py-0.5 text-red-800 hover:bg-red-50"
              disabled={togli.isPending}
              onClick={() => togli.mutate(r.id)}
            >
              Sì, togli
            </button>
            <button
              type="button"
              className="rounded border px-2 py-0.5 hover:bg-muted"
              onClick={() => setSicuro(false)}
            >
              No
            </button>
          </>
        ) : (
          <button
            type="button"
            className="rounded border px-2 py-0.5 hover:bg-muted"
            onClick={() => setSicuro(true)}
          >
            Togli
          </button>
        )}
        {togli.isError && (
          <span role="alert" className="text-red-700">
            Non tolto: {String((togli.error as Error).message)}
          </span>
        )}
      </div>
      {cambia && (
        <CostiPrevistiModulo
          anno={anno}
          riga={r}
          onFatto={() => setCambia(false)}
        />
      )}
    </li>
  );
};

const Riga = ({
  nome,
  spiega,
  valore,
  forte,
}: {
  nome: string;
  spiega: Spiegazione;
  valore: number;
  forte?: boolean;
}) => (
  <li
    className={`flex justify-between gap-3 border-t py-1.5 tabular-nums ${forte ? "font-semibold" : ""}`}
  >
    <span>{nome}</span>
    <span className="shrink-0 whitespace-nowrap">
      <Spiegato spiega={spiega}>{euro(valore)}</Spiegato>
    </span>
  </li>
);

export const CostiPrevisti = (p: CostiPrevistiProps) => {
  const dati = useCostiPrevisti(p.anno);
  const [aggiungi, setAggiungi] = useState(false);
  if (dati.isPending)
    return (
      <div className="p-3 text-muted-foreground">
        Carico i costi previsti...
      </div>
    );
  if (dati.isError)
    return (
      <div role="alert" className="rounded-lg border p-3 text-red-700">
        Costi previsti non letti: {String((dati.error as Error).message)}
      </div>
    );
  const r = ricalcola(dati.data.righe, p.giro, p);
  const diverso = Math.abs(r.utile - p.utileDelGiro) >= 0.01;
  return (
    <section className="rounded-lg border bg-card p-3 text-sm sm:p-4">
      <h2 className="text-base font-semibold">
        Costi previsti a fine {p.anno}
      </h2>
      <p className="mt-1 text-muted-foreground">
        I costi che i soci prevedono di pagare entro dicembre abbassano l'utile
        fiscale e le tasse. Questa sezione si aggiorna subito; le altre pagine e
        il Cruscotto si allineano col giro del mattino dopo.
      </p>
      {r.voci.length ? (
        <ul className="mt-2">
          {r.voci.map((v) => (
            <Voce
              key={v.riga.id}
              v={v}
              anno={p.anno}
              chi={
                v.riga.chi
                  ? `da ${dati.data.nomi.get(v.riga.chi) || "un socio"}`
                  : "dal giro"
              }
            />
          ))}
        </ul>
      ) : (
        <p className="mt-2">Nessun costo previsto.</p>
      )}
      {aggiungi ? (
        <CostiPrevistiModulo anno={p.anno} onFatto={() => setAggiungi(false)} />
      ) : (
        <button
          type="button"
          className="mt-2 rounded border px-3 py-1 hover:bg-muted"
          onClick={() => setAggiungi(true)}
        >
          Aggiungi un costo previsto
        </button>
      )}
      <ul className="mt-3">
        <Riga
          nome="Utile fiscale previsto senza i costi previsti"
          spiega={spiegaUtile(r)}
          valore={r.utileSenzaPrevisti}
        />
        <Riga
          nome="meno costi previsti ancora da pagare"
          spiega={spiegaTotale(r)}
          valore={r.totaleResta}
        />
        <Riga
          nome="= Utile fiscale previsto"
          spiega={spiegaUtile(r)}
          valore={r.utile}
          forte
        />
        <Riga
          nome={`Tasse di ${nomi().soci[0]}`}
          spiega={spiegaSocio(r, 0)}
          valore={r.tasse.firstPartner}
        />
        <Riga
          nome={`Tasse di ${nomi().soci[1]}`}
          spiega={spiegaSocio(r, 1)}
          valore={r.tasse.secondPartner}
        />
        <Riga
          nome="IRAP della SNC"
          spiega={spiegaIrap(r)}
          valore={r.tasse.irap}
        />
        <Riga
          nome="= Tasse di dicembre"
          spiega={spiegaTasse(r)}
          valore={r.tasse.total}
          forte
        />
        <Riga
          nome="Resta da pagare (stima)"
          spiega={spiegaResta(r)}
          valore={r.restaDaPagare}
        />
        <Riga
          nome="Da mettere da parte al mese"
          spiega={spiegaDaParte(r)}
          valore={r.daParteAlMese}
          forte
        />
      </ul>
      {diverso && (
        <p className="mt-2 rounded bg-amber-100 px-2 py-1 text-amber-900">
          Con le modifiche di oggi l'utile previsto passa da{" "}
          {euro(p.utileDelGiro)} a {euro(r.utile)}: le cifre qui sopra sono già
          aggiornate, i riquadri e la tabella qui sopra, il Cruscotto e la
          scheda Utile fiscale si aggiornano col giro di domattina.
        </p>
      )}
    </section>
  );
};
