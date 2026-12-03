/**
 * The money strip (general plan of 02-03/12/2026): expected profit at December, taxes, how much to put aside a month,
 * and the bar of the target. The same strip on Agenzia and Soldi, from useSoldi: one figure each in the whole site.
 * "From January" and "without the expected costs" live in the explanation of the number.
 */
import { Link } from "react-router";

import type { DatiSoldi } from "./useSoldi";
import { euro, meseSolo } from "./formato";
import { type Spiegazione, Spiegato } from "./Spiega";
import { spiegaDaParte, spiegaTasse } from "./spiegaSoldi";

export const spiegaUtilePrevisto = (d: DatiSoldi): Spiegazione => {
  const f = d.fiscale;
  return {
    titolo: "Utile previsto a dicembre",
    cosa: (
      <>
        L'utile fiscale che l'anno fa se va avanti come i mesi chiusi, meno i
        costi che i soci prevedono di pagare entro dicembre. Le tasse si
        calcolano su questa cifra. Entrate per competenza (provvigioni
        maturate), costi per cassa (pagamenti dalla banca).
        {f.al && (
          <>
            {" "}
            Da gennaio a {meseSolo(f.al)} l'utile fiscale è{" "}
            {euro(f.da_gennaio.utile_fiscale)}.
          </>
        )}
      </>
    ),
    calcolo: [
      {
        voce: "Utile previsto senza i costi previsti",
        valore: d.r.utileSenzaPrevisti,
      },
      ...d.r.voci.map((v) => ({
        voce: `${v.riga.voce} (ancora da pagare)`,
        valore: v.resta,
        segno: "-" as const,
      })),
      { voce: "Utile previsto a dicembre", valore: d.r.utile, segno: "=" },
    ],
    fonte:
      "proiezione del giro del mattino (estratti conto, BusinessObjects, foglio Saldi); costi previsti della pagina Soldi",
  };
};

const spiegaObiettivo = (d: DatiSoldi): Spiegazione => ({
  titolo: "Distanza dall'obiettivo",
  cosa: "Utile previsto a dicembre meno l'obiettivo di utile fiscale dei soci. Sopra l'obiettivo vuol dire più tasse di quelle messe in conto.",
  calcolo: [
    { voce: "Utile previsto a dicembre", valore: d.r.utile },
    { voce: "Obiettivo", valore: d.obiettivo ?? 0, segno: "-" },
    { voce: "Differenza", valore: d.sopra ?? 0, segno: "=" },
  ],
  fonte: "obiettivo detto dai soci; utile previsto di questa pagina",
});

const Numero = ({
  titolo,
  valore,
  spiega,
}: {
  titolo: string;
  valore: number;
  spiega: Spiegazione;
}) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-sm text-muted-foreground">{titolo}</span>
    <span className="text-2xl font-bold tabular-nums text-pa-blu sm:text-3xl">
      <Spiegato spiega={spiega}>{euro(valore, 0)}</Spiegato>
    </span>
  </div>
);

const Freccia = () => (
  <span aria-hidden className="hidden text-2xl text-muted-foreground sm:block">
    →
  </span>
);

const Barra = ({ d }: { d: DatiSoldi }) => {
  if (d.obiettivo == null || d.sopra == null) return null;
  const fondo = Math.max(d.r.utile, d.obiettivo) * 1.1 || 1;
  const pos = (v: number) =>
    `${Math.max(0, Math.min(100, (v / fondo) * 100))}%`;
  return (
    <div className="flex flex-col gap-1">
      <div
        className="relative h-3 rounded-full bg-pa-blu-chiaro"
        role="img"
        aria-label={`utile previsto ${euro(d.r.utile)}, obiettivo ${euro(d.obiettivo)}`}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-pa-blu"
          style={{ width: pos(d.r.utile) }}
        />
        <div
          className="absolute -inset-y-1.5 w-0.5 bg-foreground"
          style={{ left: pos(d.obiettivo) }}
        />
      </div>
      <span className="text-sm text-muted-foreground">
        obiettivo{" "}
        <Spiegato
          spiega={{
            titolo: "Obiettivo di utile fiscale",
            cosa: "L'utile fiscale dell'anno che i soci si sono dati come obiettivo: sopra, le tasse salgono oltre quelle messe in conto.",
            calcolo: [
              { voce: "Obiettivo dei soci", valore: d.obiettivo, segno: "=" },
            ],
            fonte:
              "obiettivo detto dai soci, scritto nel giro del mattino (riga fiscale)",
          }}
        >
          {euro(d.obiettivo, 0)}
        </Spiegato>
        ,{" "}
        <Spiegato spiega={spiegaObiettivo(d)}>
          {d.sopra >= 0
            ? `siamo ${euro(d.sopra, 0)} sopra`
            : `mancano ${euro(-d.sopra, 0)}`}
        </Spiegato>
      </span>
    </div>
  );
};

export const StrisciaSoldi = ({
  d,
  conLink = false,
}: {
  d: DatiSoldi;
  /** Agenzia: a link to the Soldi page */
  conLink?: boolean;
}) => (
  <section aria-label="I soldi dell'anno" className="flex flex-col gap-2">
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="text-xs font-bold uppercase tracking-wider text-pa-blu">
        I soldi del {d.anno}
      </h2>
      {conLink && (
        <Link
          to="/soldi"
          className="text-sm font-medium text-pa-blu no-underline hover:underline"
        >
          Apri Soldi ›
        </Link>
      )}
    </div>
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
        <Numero
          titolo="Utile previsto a dicembre"
          valore={d.r.utile}
          spiega={spiegaUtilePrevisto(d)}
        />
        <Freccia />
        <Numero
          titolo="Tasse previste"
          valore={d.r.tasse.total}
          spiega={spiegaTasse(d.r)}
        />
        <Freccia />
        <Numero
          titolo="Da mettere da parte al mese"
          valore={d.r.daParteAlMese}
          spiega={spiegaDaParte(d.r)}
        />
      </div>
      <Barra d={d} />
    </div>
  </section>
);
