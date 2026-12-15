/**
 * The money strip (general plan of 02-03/12/2026): expected profit at December, taxes, how much to put aside a month,
 * and the bar of the target. The same strip on Agenzia and Soldi, from useSoldi: one figure each in the whole site.
 * "From January" and "without the expected costs" live in the explanation of the number.
 */
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import marchio from "@/assets/punto_assicurativo_marchio.svg";

import type { DatiSoldi } from "./useSoldi";
import { euro, meseSolo } from "./formato";
import { type Spiegazione, Spiegato } from "./Spiega";
import { spiegaForchetta } from "./spiegaForchetta";
import { spiegaDaParte, spiegaTasse } from "./spiegaSoldi";

export const spiegaUtilePrevisto = (d: DatiSoldi): Spiegazione => {
  const f = d.fiscale;
  return {
    titolo: "Utile fiscale previsto a dicembre",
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

/** Taxes already paid: withholdings, fixed INPS and IRAP advances, the part of the taxes that is not left to pay. */
export const spiegaGiaPagate = (d: DatiSoldi): Spiegazione => ({
  titolo: "Tasse dell'anno già pagate",
  cosa: "La parte delle tasse previste che è già uscita: ritenute subite sulle provvigioni, INPS fissi pagati e acconti IRAP pagati. Il resto è quello da mettere da parte.",
  calcolo: [
    { voce: "Ritenute già subite", valore: d.r.ritenute },
    { voce: "INPS fissi pagati", valore: d.r.inpsPagati, segno: "+" },
    { voce: "Acconti IRAP pagati", valore: d.r.accontiIrap, segno: "+" },
    ...(d.r.accontiSoci
      ? [
          {
            voce: "Acconti dei soci pagati (F24)",
            valore: d.r.accontiSoci,
            segno: "+" as const,
          },
        ]
      : []),
    {
      voce: "Già pagate",
      valore: Math.round((d.r.tasse.total - d.r.restaDaPagare) * 100) / 100,
      segno: "=",
    },
  ],
  fonte: "riga tasse del giro del mattino (ritenute, INPS, acconti IRAP)",
});

const Etichetta = ({ children }: { children: ReactNode }) => (
  <div className="text-[13px] font-medium text-[#c9d6ea]">{children}</div>
);

const Medio = ({
  titolo,
  valore,
  spiega,
  sotto,
}: {
  titolo: string;
  valore: number;
  spiega: Spiegazione;
  sotto?: ReactNode;
}) => (
  <div className="flex min-w-0 flex-col gap-0.5">
    <Etichetta>{titolo}</Etichetta>
    <div className="num text-[22px] font-extrabold leading-tight sm:text-[30px]">
      <Spiegato spiega={spiega}>{euro(valore, 0)}</Spiegato>
    </div>
    {sotto && (
      <div className="hidden text-sm text-[#c9d6ea] md:block">{sotto}</div>
    )}
  </div>
);

/** Plan v5 block 8: how much the forecast can still move, under the profit (only with the run's band). */
const RigaForchetta = ({ d }: { d: DatiSoldi }) => {
  const f = d.fiscale.forchetta;
  const alto = d.r.forchetta;
  if (!f || !alto) return null;
  return (
    <div className="text-xs text-[#c9d6ea] sm:text-[13px]">
      <Spiegato spiega={spiegaForchetta(f, alto, d.r.utile)}>
        fra {euro(alto.utileBasso, 0)} e {euro(alto.utileAlto, 0)}
      </Spiegato>{" "}
      (quanto ci si è sbagliati sul {f.anno_misura})
    </div>
  );
};

/** Bar of the target inside the blue box: green up to the expected profit, a white mark on the target. */
const Barra = ({ d }: { d: DatiSoldi }) => {
  if (d.obiettivo == null || d.sopra == null) return null;
  const fondo = Math.max(d.r.utile, d.obiettivo) * 1.1 || 1;
  const pos = (v: number) =>
    `${Math.max(0, Math.min(100, (v / fondo) * 100))}%`;
  return (
    <div className="mt-2 flex flex-col gap-1">
      <div
        className="relative h-2 rounded-full bg-white/15"
        role="img"
        aria-label={`utile previsto ${euro(d.r.utile)}, obiettivo ${euro(d.obiettivo)}`}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[rgba(124,214,92,.55)] to-[rgba(124,214,92,.95)]"
          style={{ width: pos(d.r.utile) }}
        />
        <div
          className="absolute -top-1 h-4 w-[3px] rounded-sm bg-white"
          style={{ left: pos(d.obiettivo) }}
        />
      </div>
      <span className="text-xs text-[#c9d6ea] sm:text-[13px]">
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

/**
 * Plan v5 block 3 (05/12/2026): the blue box of the reference picture. Computer: three columns (profit with the target
 * bar, taxes with the part already paid, to put aside a month until the June balance). Phone: the profit on top,
 * taxes and to put aside side by side below. Same figures as before, from useSoldi.
 */
export const StrisciaSoldi = ({
  d,
  conLink = false,
}: {
  d: DatiSoldi;
  /** Agenzia: a link to the Soldi page */
  conLink?: boolean;
}) => (
  <section
    aria-label={`I soldi del ${d.anno}`}
    className="relative overflow-hidden rounded-[20px] bg-[radial-gradient(120%_140%_at_100%_0%,#355ea3_0%,#1f3763_55%,#172a4d_100%)] p-[18px] text-white shadow-[0_10px_24px_rgba(31,55,99,.30)] sm:p-6"
  >
    <img
      src={marchio}
      alt=""
      aria-hidden
      className="pointer-events-none absolute -right-5 -top-2 h-[115%] w-auto opacity-[0.06] brightness-0 invert"
    />
    <div className="relative grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-[1.4fr_1fr_1fr] md:gap-0">
      <div className="col-span-2 flex min-w-0 flex-col gap-0.5 md:col-span-1 md:pr-6">
        <Etichetta>Utile previsto a dicembre</Etichetta>
        <div className="num text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[44px]">
          <Spiegato spiega={spiegaUtilePrevisto(d)}>
            {euro(d.r.utile, 0)}
          </Spiegato>
        </div>
        <RigaForchetta d={d} />
        <Barra d={d} />
      </div>
      <div className="mt-1 border-t border-white/15 pt-3 md:mt-0 md:border-t-0 md:border-l md:px-6 md:pt-0">
        <Medio
          titolo="Tasse previste"
          valore={d.r.tasse.total}
          spiega={spiegaTasse(d.r)}
          sotto={
            <>
              di cui già pagate{" "}
              <Spiegato spiega={spiegaGiaPagate(d)}>
                {euro(d.r.tasse.total - d.r.restaDaPagare, 0)}
              </Spiegato>
            </>
          }
        />
      </div>
      <div className="mt-1 border-t border-white/15 pt-3 md:mt-0 md:border-t-0 md:border-l md:pl-6 md:pt-0">
        <Medio
          titolo="Da parte al mese"
          valore={d.r.daParteAlMese}
          spiega={spiegaDaParte(d.r)}
          sotto={<>fino a giugno {d.anno + 1}</>}
        />
        {d.r.forchetta && (
          <div className="text-xs text-[#c9d6ea] sm:text-[13px]">
            sul lato alto della forchetta
          </div>
        )}
      </div>
    </div>
    {conLink && (
      <Link
        to="/soldi"
        className="relative mt-3 inline-flex items-center gap-1 text-sm font-semibold text-white/90 no-underline hover:text-white hover:underline"
      >
        Apri Soldi
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    )}
  </section>
);
