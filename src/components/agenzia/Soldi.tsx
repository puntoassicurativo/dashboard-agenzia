/**
 * "Soldi" (general plan of 02-03/12/2026, phase 2): in place of Utile e costi and Tasse for the partners.
 * The money strip, Simula tasse one click away, the path of the money (entrato, uscito, utile, dove è finito), ONE tax
 * table (50/50), the expected costs (editable), invoices to pay, payments owed to the Agenzia delle Entrate, and what
 * was declared the year before. Every figure from useSoldi, so it is the same figure as on Agenzia and in Simula.
 */
import { Attesa } from "./Attesa";
import { useEffect } from "react";
import { Link, useLocation } from "react-router";

import { CascataTasse } from "./CascataTasse";
import { CostiPrevisti } from "./CostiPrevisti";
import { useDatiCruscotto } from "./Cruscotto";
import { useBlocchi } from "./datiLati";
import { CosaMancaFile } from "./CosaMancaFile";
import { ErroreCaricamento } from "./ErroreCaricamento";
import { nonPagate } from "./FattureNonPagate";
import type { Fattura, FatturaCassetto } from "./fattureUnite";
import { spiegaGruppo } from "./spiegaFatture";
import { spiegaAvanzo } from "./spiegaAvanzo";
import { dataIt, euro, meseSolo, nomeResta } from "./formato";
import { nomi } from "./nomi";
import { type Spiegazione, Spiegato } from "./Spiega";
import {
  spiegaDaParte,
  spiegaIrap,
  spiegaResta,
  spiegaSocio,
  spiegaTasse,
} from "./spiegaSoldi";
import { spiegaUtilePrevisto, StrisciaSoldi } from "./StrisciaSoldi";
import { UtileBlocchi } from "./UtileCosti";
import { QuandoEscono } from "./QuandoEscono";
import { RiquadroIcona } from "./RiquadroIcona";
import { StampaPagina } from "./StampaPagina";
import { FileText, Landmark, SlidersHorizontal } from "lucide-react";
import { type DatiSoldi, useSoldi } from "./useSoldi";

const Sezione = ({
  titolo,
  sotto,
  id,
  children,
}: {
  titolo: string;
  sotto?: string;
  id?: string;
  children: React.ReactNode;
}) => (
  <section
    id={id}
    aria-label={titolo}
    className="flex scroll-mt-20 flex-col gap-2"
  >
    <h2 className="titolo-sezione">
      {titolo}
      {sotto && (
        <span className="ml-2 font-normal normal-case tracking-normal text-muted-foreground">
          {sotto}
        </span>
      )}
    </h2>
    {children}
  </section>
);

const Riga = ({
  nome,
  valore,
  spiega,
  forte,
  meno,
}: {
  nome: string;
  valore: number;
  spiega: Spiegazione;
  forte?: boolean;
  meno?: boolean;
}) => (
  <tr className={`border-t ${forte ? "font-semibold" : ""}`}>
    <td className="py-2 pr-3">{nome}</td>
    <td className="py-2 text-right tabular-nums whitespace-nowrap">
      <Spiegato spiega={spiega}>
        {meno ? `- ${euro(valore)}` : euro(valore)}
      </Spiegato>
    </td>
  </tr>
);

const giaPagato = (d: DatiSoldi): number =>
  Math.round((d.r.ritenute + d.r.inpsPagati + d.r.accontiIrap) * 100) / 100;

const spiegaPagato = (d: DatiSoldi): Spiegazione => ({
  titolo: "Già pagato",
  cosa: "Le ritenute che la compagnia ha già trattenuto sulle provvigioni (sono tasse dei soci già versate), i contributi INPS fissi dei soci già pagati allo studio e gli acconti IRAP dell'anno già pagati con gli F24 della società.",
  calcolo: [
    { voce: "Ritenute già trattenute", valore: d.r.ritenute },
    {
      voce: "Contributi INPS fissi già pagati",
      valore: d.r.inpsPagati,
      segno: "+",
    },
    ...(d.r.accontiIrap
      ? [
          {
            voce: "Acconti IRAP già pagati (F24)",
            valore: d.r.accontiIrap,
            segno: "+" as const,
          },
        ]
      : []),
    { voce: "Già pagato", valore: giaPagato(d), segno: "=" },
  ],
  fonte:
    "riga tasse del giro del mattino (compagnia, estratti del conto dei soci)",
});

/** The one tax table: the two partners 50/50, IRAP, what is already paid, what is left, per month to June. */
const TabellaTasse = ({ d }: { d: DatiSoldi }) => {
  const soci = nomi().soci;
  const entro = d.tasse.saldo_entro;
  return (
    <Sezione
      titolo="Le tasse dell'anno"
      sotto={`sull'utile previsto, divise a metà fra i soci`}
    >
      <div className="rounded-2xl border bg-card p-3 shadow-sm sm:p-4">
        <table className="w-full text-sm sm:text-base">
          <tbody>
            <Riga
              nome="Utile fiscale previsto a dicembre"
              valore={d.r.utile}
              spiega={spiegaUtilePrevisto(d)}
              forte
            />
            <Riga
              nome={`Tasse di ${soci[0]}`}
              valore={d.r.tasse.firstPartner}
              spiega={spiegaSocio(d.r, 0, d.parametri)}
            />
            <Riga
              nome={`Tasse di ${soci[1]}`}
              valore={d.r.tasse.secondPartner}
              spiega={spiegaSocio(d.r, 1, d.parametri)}
            />
            <Riga
              nome="IRAP della società"
              valore={d.r.tasse.irap}
              spiega={spiegaIrap(d.r, d.parametri, d.irapInPiu)}
            />
            <Riga
              nome="Tasse dell'anno"
              valore={d.r.tasse.total}
              spiega={spiegaTasse(d.r)}
              forte
            />
            <Riga
              nome={
                d.r.accontiIrap
                  ? "Già pagato (ritenute, INPS fissi, acconti IRAP)"
                  : "Già pagato (ritenute, INPS fissi)"
              }
              valore={giaPagato(d)}
              spiega={spiegaPagato(d)}
              meno
            />
            <Riga
              nome={nomeResta(d.r.restaDaPagare)}
              valore={Math.abs(d.r.restaDaPagare)}
              spiega={spiegaResta(d.r)}
              forte
            />
            <Riga
              nome={`Al mese fino a ${meseSolo(entro.slice(0, 7))} ${entro.slice(0, 4)}`}
              valore={d.r.daParteAlMese}
              spiega={spiegaDaParte(d.r)}
            />
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">
          È una stima: gli acconti {d.anno} già pagati allo studio non sono
          tolti (dall'estratto non si separano dal saldo dell'anno prima). La
          cifra vera la dà lo studio con la dichiarazione.
        </p>
      </div>
    </Sezione>
  );
};

const SimulaLink = () => (
  <RiquadroIcona
    to="/soldi/simula"
    icona={SlidersHorizontal}
    titolo="Simula tasse"
  >
    se spendo, quanto risparmio?
  </RiquadroIcona>
);

/** The surplus of the premium account (it left the Agenzia page with the preview of 03/12/2026, it must not get lost). */
const ContoPremi = () => {
  const { dati } = useDatiCruscotto();
  if (!dati) return null;
  const av = dati.v.avanzo;
  return (
    <RiquadroIcona
      to="/cruscotto/avanzo"
      icona={Landmark}
      titolo="Saldo del conto premi"
    >
      <span className={`tabular-nums ${av.valore < 0 ? "text-pa-rosso" : ""}`}>
        <Spiegato
          spiega={spiegaAvanzo(av, dati.saldiMese, dati.movimentiAvanzo)}
        >
          {euro(av.valore)}
        </Spiegato>{" "}
        al {dataIt(av.data)}
      </span>
    </RiquadroIcona>
  );
};

const FattureDaPagare = () => {
  const fat = useBlocchi<{ fatture?: FatturaCassetto[] }, unknown>("fatture");
  if (!fat.data) return null;
  const da = nonPagate(fat.data.mesi).filter((r) => r.stato === "da pagare");
  const tot =
    Math.round(da.reduce((s, r) => s + (r.importo ?? 0), 0) * 100) / 100;
  return (
    <RiquadroIcona to="/fatture" icona={FileText} titolo="Fatture da pagare">
      {da.length === 0 ? (
        "nessuna, tutte pagate"
      ) : (
        <>
          {da.length === 1 ? "1 fattura" : `${da.length} fatture`},{" "}
          <Spiegato
            spiega={spiegaGruppo(
              "Fatture da pagare",
              da as unknown as Fattura[],
            )}
          >
            {euro(tot)}
          </Spiegato>
        </>
      )}
    </RiquadroIcona>
  );
};

interface AvvisoAde {
  id: string;
  cosa: string;
  scadenza: string | null;
  importo: number | null;
  dettaglio_soci: string;
  fonte: string;
  pagato: boolean;
  come: string | null;
}

const Avvisi = () => {
  const q = useBlocchi<unknown, { avvisi: AvvisoAde[] }>("avvisi_ade");
  const avvisi = q.data?.info?.avvisi ?? [];
  const { hash } = useLocation();
  const pronti = avvisi.length > 0;
  // check of 03/12/2026: the line of Da decidere opens /soldi#avvisi; the hash router does not scroll by itself
  useEffect(() => {
    if (hash !== "#avvisi" || !pronti) return;
    const t = setTimeout(
      () =>
        document
          .getElementById("avvisi")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      150,
    );
    return () => clearTimeout(t);
  }, [hash, pronti]);
  if (!avvisi.length) return null;
  return (
    <Sezione titolo="Da pagare all'Agenzia delle Entrate" id="avvisi">
      <ul className="flex flex-col gap-2">
        {avvisi.map((a) => (
          <li
            key={a.id}
            className={`rounded-2xl border bg-card p-3 text-sm shadow-sm ${a.pagato ? "" : "border-l-4 border-l-amber-500"}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold">{a.cosa}</span>
              {a.importo != null && (
                <span className="tabular-nums font-semibold">
                  <Spiegato
                    spiega={{
                      titolo: a.cosa,
                      cosa: a.dettaglio_soci,
                      calcolo: [
                        { voce: "Da pagare", valore: a.importo, segno: "=" },
                      ],
                      fonte: a.fonte,
                    }}
                  >
                    {euro(a.importo)}
                  </Spiegato>
                </span>
              )}
            </div>
            <p className="mt-1 text-muted-foreground">
              {a.pagato
                ? `Pagato: ${a.come}.`
                : a.scadenza
                  ? `Entro il ${dataIt(a.scadenza)}. ${a.dettaglio_soci}`
                  : a.dettaglio_soci}
            </p>
          </li>
        ))}
      </ul>
    </Sezione>
  );
};

interface Dichiarato {
  anno: string;
  utile: number | null;
  reddito: number | null;
  concordato: number | null;
  frase: string | null;
  fonte: string;
}

const Dichiarato = () => {
  const q = useBlocchi<
    unknown,
    { anni: Record<string, Dichiarato>; ultimo: string }
  >("dichiarato");
  const info = q.data?.info;
  const d = info ? info.anni[info.ultimo] : null;
  if (!d) return null;
  const voce = (nome: string, v: number | null, cosa: string) =>
    v == null ? null : (
      <div className="flex flex-col">
        <span className="text-sm text-muted-foreground">{nome}</span>
        <span className="text-xl font-semibold tabular-nums">
          <Spiegato
            spiega={{
              titolo: `${nome} ${d.anno}`,
              cosa,
              calcolo: [{ voce: nome, valore: v, segno: "=" }],
              fonte: d.fonte,
            }}
          >
            {euro(v, 0)}
          </Spiegato>
        </span>
      </div>
    );
  return (
    <Sezione
      titolo={`${d.anno} dichiarato`}
      sotto="dalla dichiarazione dei redditi"
    >
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {voce("Utile", d.utile, "L'utile del bilancio della società.")}
          {voce(
            "Reddito",
            d.reddito,
            "L'utile più le variazioni fiscali in aumento, meno quelle in diminuzione: il reddito d'impresa vero.",
          )}
          {voce(
            "Concordato",
            d.concordato,
            "Il reddito concordato con l'Agenzia delle Entrate (concordato preventivo biennale): le tasse si sono pagate su questa cifra.",
          )}
        </div>
        {d.frase && <p className="text-sm">{d.frase}</p>}
      </div>
    </Sezione>
  );
};

export const Soldi = () => {
  const { isPending, error, dati, costiErrore } = useSoldi();
  if (isPending) return <Attesa />;
  if (error) return <ErroreCaricamento errore={error} />;
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-28 pt-4 md:px-0 md:pb-8 md:pt-0"
      data-pagina
    >
      <div
        className="flex flex-wrap items-baseline justify-between gap-2"
        data-no-stampa
      >
        <h1 className="text-2xl font-extrabold tracking-tight text-pa-blu">
          Soldi
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          {dati?.fiscale.al && (
            <span className="text-sm text-muted-foreground">
              mesi chiusi fino a {meseSolo(dati.fiscale.al)}
            </span>
          )}
          {/* plan v5 block 12: the whole page on paper, with the agency head */}
          <StampaPagina
            titolo="Soldi"
            filtri={
              dati?.fiscale.al
                ? `mesi chiusi fino a ${meseSolo(dati.fiscale.al)}`
                : undefined
            }
          />
        </div>
      </div>
      {dati ? (
        <>
          <StrisciaSoldi d={dati} />
          {/* plan v5 block 15: which file the money figures are waiting for, and who sends it. Not the studio's
              F24 mails: without them the F24 is split by difference, the row stays in Da fare */}
          <CosaMancaFile temi={["banca", "cassetto", "cedolini"]} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>*:nth-child(3)]:col-span-2 sm:[&>*:nth-child(3)]:col-span-1">
            <SimulaLink />
            <FattureDaPagare />
            <ContoPremi />
          </div>
          <Avvisi />
          {dati.r.cascata ? (
            <CascataTasse d={dati} />
          ) : (
            <TabellaTasse d={dati} />
          )}
          {/* plan v5 block 14: when the waterfall's payments leave, month by month */}
          <QuandoEscono d={dati} />
          <CostiPrevisti
            anno={dati.anno}
            giro={dati.fiscale.costi_previsti?.voci ?? []}
            utileSenzaPrevisti={dati.r.utileSenzaPrevisti}
            ritenute={dati.r.ritenute}
            inpsPagati={dati.r.inpsPagati}
            accontiIrap={dati.r.accontiIrap}
            mesiAlSaldo={dati.r.mesiAlSaldo}
            utileDelGiro={
              dati.fiscale.utile_fiscale_con_previsti ?? dati.r.utile
            }
            parametri={dati.parametri}
            irapInPiu={dati.irapInPiu}
            cascata={dati.tasse.cascata?.parametri ?? null}
            soloElenco
            azione={
              <Link
                to="/soldi/simula"
                className="mt-2 ml-2 inline-block rounded border border-pa-blu px-3 py-1 font-medium text-pa-blu no-underline hover:bg-pa-blu-chiaro"
              >
                Prova in Simula tasse
              </Link>
            }
          />
          {costiErrore && (
            <p className="text-sm text-amber-800">
              I costi previsti non si sono caricati: le cifre sono quelle del
              giro del mattino.
            </p>
          )}
        </>
      ) : (
        <div className="rounded-lg border bg-card p-4 text-sm">
          L'utile previsto non è ancora stato calcolato dal giro del mattino.
        </div>
      )}
      <UtileBlocchi incorporato />
      <Dichiarato />
    </div>
  );
};

export default Soldi;
