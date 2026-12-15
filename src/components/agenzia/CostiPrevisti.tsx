/**
 * "Costi previsti a fine anno" on the Tasse page (partners only, plan of 30/11/2026, step 3): the costs the partners
 * expect to pay by December, with Aggiungi / Cambia / Togli. The section recomputes at once (costiPrevisti.ts, same
 * rules and rounding as the agent); the rest of the pages follow with the next morning run.
 */
import { type ReactNode, useState } from "react";

import { CostiPrevistiModulo } from "./CostiPrevistiModulo";
import {
  annoChiuso,
  type CostoCalcolato,
  ricalcola,
  type VoceGiro,
} from "./calcoloCostiPrevisti";
import { dataIt, euro, meseSolo, nomeResta } from "./formato";
import { nomi } from "./nomi";
import { type Spiegazione, Spiegato } from "./Spiega";
import {
  spiegaDaParte,
  spiegaIrap,
  spiegaResta,
  spiegaSocio,
  spiegaTasse,
  spiegaTotale,
  spiegaUtile,
  spiegaVoce,
} from "./spiegaSoldi";
import type { ParametriCascata } from "./cascata";
import type { ParametriTasse } from "./tasse";
import { useCostiPrevisti, useTogliCosto } from "./useCostiPrevisti";

interface CostiPrevistiProps {
  anno: number;
  /** what the morning run found for each cost (fiscale row) */
  giro: VoceGiro[];
  utileSenzaPrevisti: number;
  ritenute: number;
  inpsPagati: number;
  /** IRAP advances already paid (tasse row, accounting check of 03/12/2026) */
  accontiIrap?: number;
  mesiAlSaldo: number;
  /** December figures of the morning run, to say when the page and the run differ */
  utileDelGiro: number;
  /** rates of the one tax formula and the IRAP extra (fiscale row, 03/12/2026) */
  parametri?: ParametriTasse | null;
  irapInPiu?: number | null;
  /** plan v5 block 7: parameters of the waterfall (tasse row), so the amount to put aside is the page's */
  cascata?: ParametriCascata | null;
  /** Soldi page (03/12/2026): only the list with Aggiungi / Cambia / Togli; the tax table is the page's own */
  soloElenco?: boolean;
  /** extra action under the list (Soldi: "Prova in Simula tasse") */
  azione?: ReactNode;
}

const Voce = ({
  v,
  anno,
  chi,
  solaLettura,
}: {
  v: CostoCalcolato;
  anno: number;
  chi: string;
  /** block 6: the year is over, no Cambia and no Togli */
  solaLettura?: boolean;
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
        previsto <Spiegato spiega={spiegaVoce(v)}>{euro(r.importo)}</Spiegato>
        {v.pagato > 0 && (
          <>
            , {v.pagatoFatture ? "già nei costi" : "già pagato"}{" "}
            <Spiegato spiega={spiegaVoce(v)}>{euro(v.pagato)}</Spiegato>
          </>
        )}
        {r.mese
          ? `, a ${meseSolo(`${anno}-${String(r.mese).padStart(2, "0")}`)}`
          : ""}
        {r.cerca ? `, in banca "${r.cerca}"` : ""}
        {v.bancaDaAggiornare ? " (la banca si guarda domattina)" : ""}. Inserito{" "}
        {chi} il {dataIt(r.quando)}.{r.nota ? ` Nota: ${r.nota}` : ""}
      </div>
      {!solaLettura && (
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
      )}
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
  const chiuso = annoChiuso(p.anno);
  return (
    <section className="rounded-lg border bg-card p-3 text-sm sm:p-4">
      <h2 className="text-base font-semibold">
        Costi previsti a fine {p.anno}
        {chiuso ? " (anno chiuso)" : ""}
      </h2>
      <p className="mt-1 text-muted-foreground">
        {chiuso
          ? `Il ${p.anno} è finito: questi costi restano come erano e non si cambiano più. Le fatture vere del ${p.anno} arrivano lo stesso dal cassetto fiscale. Le spese del ${p.anno + 1} si provano in Simula.`
          : p.soloElenco
            ? "I costi che i soci prevedono di pagare entro dicembre abbassano l'utile previsto e le tasse: tutta la dashboard si aggiorna subito."
            : "I costi che i soci prevedono di pagare entro dicembre abbassano l'utile fiscale e le tasse. Questa sezione e le pagine Agenzia e Soldi si aggiornano subito; il percorso dei soldi si allinea col giro del mattino dopo."}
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
              solaLettura={chiuso}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-2">Nessun costo previsto.</p>
      )}
      {chiuso ? null : aggiungi ? (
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
      {p.azione}
      {!p.soloElenco && (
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
            spiega={spiegaSocio(r, 0, p.parametri ?? undefined)}
            valore={r.tasse.firstPartner}
          />
          <Riga
            nome={`Tasse di ${nomi().soci[1]}`}
            spiega={spiegaSocio(r, 1, p.parametri ?? undefined)}
            valore={r.tasse.secondPartner}
          />
          <Riga
            nome="IRAP della SNC"
            spiega={spiegaIrap(r, p.parametri ?? undefined, p.irapInPiu ?? 0)}
            valore={r.tasse.irap}
          />
          <Riga
            nome="= Tasse di dicembre"
            spiega={spiegaTasse(r)}
            valore={r.tasse.total}
            forte
          />
          <Riga
            nome={nomeResta(r.restaDaPagare, "Resta da pagare (stima)")}
            spiega={spiegaResta(r)}
            valore={Math.abs(r.restaDaPagare)}
          />
          <Riga
            nome="Da mettere da parte al mese"
            spiega={spiegaDaParte(r)}
            valore={r.daParteAlMese}
            forte
          />
        </ul>
      )}
      {diverso && !p.soloElenco && (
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
