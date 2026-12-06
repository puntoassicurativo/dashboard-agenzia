/**
 * "Da decidere" at the top of the Cruscotto (proposal of 25/11/2026, step 3): what waits for a partner, gathered from the
 * pages where it lives (late deadlines from Da fare, invoices to pay or to check from Fatture, payments of the premium
 * account to confirm from Utile e costi). Each line opens the right place. Hidden when nothing waits: on a normal day
 * the Cruscotto stays quiet. Partners only, like the Cruscotto (the blocks are protected by RLS).
 */
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { useBlocchi, useRighe } from "./datiLati";
import { nonPagate } from "./FattureNonPagate";
import type { Fattura, FatturaCassetto } from "./fattureUnite";
import { spiegaGruppo } from "./spiegaFatture";
import { type Spiegazione, Spiegato } from "./Spiega";
import { dataIt, euroIntero as euro } from "./formato";
import type { AlberoUtile, InAttesa } from "./utileBlocchi";

export interface VoceDecidere {
  testo: string;
  dove: string;
  /** general plan of 03/12/2026: "soci" = waits for a partner (Agenzia); "controlli" = the owner's checks (Controlli) */
  per: "soci" | "controlli";
  /** late deadline: shown with a warning label, first in the list */
  ritardo?: string;
  /** check of 03/12/2026: an amount at the end of the line, with its explanation (every number explained) */
  cifra?: { testo: string; spiega: Spiegazione };
}
interface ScadenzaAperta {
  scadenza: string;
  cosa: string;
  stato: string;
}
interface FatturaStato {
  stato: string;
  importo: number | null;
}

const tondo = (v: number): number => Math.round(v * 100) / 100;
const totale = (v: { importo: number | null }[]): number =>
  tondo(v.reduce((s, r) => s + (r.importo ?? 0), 0));
const fatture = (n: number) => (n === 1 ? "1 fattura" : `${n} fatture`);

/** Late deadlines older than this stay in Da fare only: here they would just be noise. */
export const GIORNI_SCADENZE = 30;

const isoMenoGiorni = (iso: string, giorni: number): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - giorni);
  return d.toISOString().slice(0, 10);
};

/**
 * Pure: the lines of "Da decidere", most urgent first. `oggi` is an ISO date.
 * Late deadlines are one line with the count (they are mostly files to collect, the list is in Da fare); the money
 * decisions are one line each. First run on real data (25/11/2026): 13 deadlines "in ritardo", some two months old,
 * would have filled the band.
 */
export const vociDaDecidere = (
  oggi: string,
  scadenze: ScadenzaAperta[],
  daFatture: FatturaStato[],
  inAttesa: { mese: string; righe: InAttesa[] }[],
  avvisi: ScadenzaAperta[] = [],
): VoceDecidere[] => {
  const out: VoceDecidere[] = [];
  // payments owed to the Agenzia delle Entrate (avvisi_ade.json, rows "avviso|..." of Da fare): they wait for a partner
  avvisi
    .filter((a) => !/fatto/i.test(a.stato))
    .forEach((a) =>
      out.push({
        testo: a.cosa,
        dove: "/soldi#avvisi",
        per: "soci",
        ritardo: /ritardo/i.test(a.stato)
          ? `scadenza ${dataIt(a.scadenza)}`
          : undefined,
      }),
    );
  const dal = isoMenoGiorni(oggi, GIORNI_SCADENZE);
  const late = scadenze
    .filter(
      (s) =>
        !/fatto/i.test(s.stato) &&
        (/ritardo/i.test(s.stato) || s.scadenza < oggi) &&
        s.scadenza >= dal,
    )
    .sort((a, b) => a.scadenza.localeCompare(b.scadenza));
  if (late.length > 0)
    out.push({
      testo:
        late.length === 1
          ? late[0].cosa
          : `${late.length} scadenze in ritardo nell'ultimo mese`,
      dove: "/da-fare?lista=scadenze",
      per: "controlli",
      ritardo:
        late.length === 1
          ? `scadenza ${dataIt(late[0].scadenza)}`
          : `la più vecchia del ${dataIt(late[0].scadenza)}`,
    });
  const daPagare = daFatture.filter((f) => f.stato === "da pagare");
  if (daPagare.length > 0)
    out.push({
      testo: `${fatture(daPagare.length)} da pagare,`,
      cifra: {
        testo: euro(totale(daPagare)),
        spiega: spiegaGruppo(
          "Fatture da pagare",
          daPagare as unknown as Fattura[],
        ),
      },
      dove: "/fatture",
      per: "soci",
    });
  const attesa = inAttesa.flatMap((a) =>
    a.righe.map((r) => ({ ...r, mese: a.mese })),
  );
  if (attesa.length > 0)
    out.push({
      testo: `${attesa.length === 1 ? "1 pagamento" : `${attesa.length} pagamenti`} del conto premi da confermare,`,
      cifra: {
        testo: euro(totale(attesa)),
        spiega: {
          titolo: "Pagamenti del conto premi da confermare",
          cosa: "Uscite dal conto premi con una proposta di voce: entrano nei conti solo quando qualcuno sceglie la voce e la salva.",
          calcolo: [
            ...attesa.map((a) => ({
              voce: `${a.chi ?? "uscita"}${a.date?.[0] ? `, ${dataIt(a.date[0])}` : ""}`,
              valore: a.importo,
              segno: "+" as const,
            })),
            { voce: "Totale", valore: totale(attesa), segno: "=" },
          ],
          fonte: "estratto del conto premi, uscite senza una voce confermata",
        },
      },
      // all in one month: that month; spread over months: the default period of Utile e costi (from January, whole
      // months), the running month shows its own ones
      dove:
        new Set(attesa.map((a) => a.mese)).size === 1
          ? `/soldi?periodo=${attesa[0].mese}`
          : "/soldi",
      per: "controlli",
    });
  const daVerificare = daFatture.filter((f) => f.stato === "da verificare");
  if (daVerificare.length > 0)
    out.push({
      testo: `${fatture(daVerificare.length)} da verificare,`,
      cifra: {
        testo: euro(totale(daVerificare)),
        spiega: spiegaGruppo(
          "Fatture da verificare",
          daVerificare as unknown as Fattura[],
        ),
      },
      dove: "/controlli/fatture?stato=da%20verificare",
      per: "controlli",
    });
  return out;
};

const oggiIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const DaDecidere = ({
  per = "soci",
}: {
  /** "soci": the Agenzia band; "controlli": the owner's list at the top of Controlli */
  per?: "soci" | "controlli";
}) => {
  const sca = useRighe<ScadenzaAperta>("SCA");
  const fat = useBlocchi<{ fatture?: FatturaCassetto[] }, unknown>("fatture");
  const utile = useBlocchi<AlberoUtile, unknown>("utile_blocchi");
  // a block that fails or is still loading leaves its lines out: the band never blocks the Cruscotto
  const aperte = (sca.data?.righe ?? []).filter((r) => !r.fatto);
  const avvisi = aperte
    .filter((r) => r.chiave.startsWith("avviso|"))
    .map((r) => r.dati);
  const scadenze = aperte
    .filter((r) => !r.chiave.startsWith("avviso|"))
    .map((r) => r.dati);
  const voci = vociDaDecidere(
    oggiIso(),
    scadenze,
    nonPagate(fat.data?.mesi ?? {}),
    Object.entries(utile.data?.mesi ?? {}).map(([mese, a]) => ({
      mese,
      righe: a.in_attesa_premi ?? [],
    })),
    avvisi,
  ).filter((v) => v.per === per);
  if (voci.length === 0) return null;
  return (
    <section aria-labelledby="da-decidere" className="flex flex-col gap-1.5">
      <h2 id="da-decidere" className="titolo-sezione">
        {per === "soci" ? "Da decidere" : "Da guardare"}{" "}
        <span className="font-normal normal-case tracking-normal text-muted-foreground">
          {per === "soci"
            ? "cose che aspettano un socio"
            : "controlli che aspettano te"}
        </span>
      </h2>
      <ul className="overflow-hidden rounded-2xl border bg-card px-1 text-sm sm:text-[15px]">
        {voci.map((v) => (
          <li
            key={`${v.dove}-${v.testo}`}
            className="border-t border-border first:border-t-0 mx-3"
          >
            <Link
              to={v.dove}
              className="flex min-h-12 items-center justify-between gap-3 py-2.5 text-foreground no-underline hover:text-pa-blu"
            >
              <span className="min-w-0 flex-1 font-medium">
                {v.testo}
                {v.cifra && (
                  <>
                    {" "}
                    <Spiegato spiega={v.cifra.spiega}>{v.cifra.testo}</Spiegato>
                  </>
                )}
                {v.ritardo && (
                  <span className="ml-2 inline-flex items-center rounded bg-pa-rosso-chiaro px-1.5 py-0.5 text-xs font-semibold text-pa-rosso">
                    ⚠ in ritardo, {v.ritardo}
                  </span>
                )}
              </span>
              <ChevronRight
                className="size-5 shrink-0 text-pa-blu"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
