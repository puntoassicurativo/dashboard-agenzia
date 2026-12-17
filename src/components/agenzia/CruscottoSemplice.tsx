/**
 * Main page of the agency dashboard (owner 22/11/2026: "simple things, and on each one you can press and it goes to
 * another page"). Every number keeps its explanation (hover or tap) and the whole tile opens its detail page
 * (CruscottoDettaglio.tsx).
 *
 * 25/11/2026, Cruscotto proposal approved by owner (output\BO_Vittoria_Piano\Proposta_Cruscotto):
 * - "Da decidere" on top: what waits for a partner, each line opens the right page (DaDecidere.tsx);
 * - bands named by the question they answer: Come vendiamo, Soldi e risultato, Mix del portafoglio;
 * - one period for the whole page (Da gennaio / Mese) and always the same comparison, the same period of last year;
 * - red line only for a drop beyond 10% or a negative premium account, otherwise just the pill;
 * - a label on each tile says how the number counts (per competenza, per cassa, ...);
 * - month by month bars, this year next to last year (BarreMesi.tsx);
 * - on the phone one column, label on the left and number on the right.
 * The month picked stays in the address and follows into the detail pages.
 */
import { Attesa } from "./Attesa";
import type { ReactNode } from "react";

import { BarreMesi, LegendaBarre, type PuntoMese } from "./BarreMesi";
import {
  dataIt,
  type DatiCruscotto,
  polizze,
  useDatiCruscotto,
} from "./Cruscotto";
import { DaDecidere } from "./DaDecidere";
import { StrisciaSoldi } from "./StrisciaSoldi";
import { StampaPagina } from "./StampaPagina";
import { useSoldi } from "./useSoldi";
import { Scheda } from "./SchedaCruscotto";
import {
  BadgeEuro,
  Banknote,
  Car,
  Heart,
  House,
  type LucideIcon,
  Shield,
  TrendingUp,
} from "lucide-react";
import { SchedaRinnovi } from "./SchedaRinnovi";
import { useBlocchi } from "./datiLati";
import { CosaMancaFile } from "./CosaMancaFile";
import { ErroreCaricamento } from "./ErroreCaricamento";
import {
  appenaIniziato,
  type MeseRiepilogo,
  meseSolo,
  ScegliMese,
} from "./MeseCruscotto";
import { euro, euroSegno } from "./Riquadro";
import { type Spiegazione, Spiegato } from "./Spiega";
import {
  quota,
  quotaTesto,
  spiegaCrescita,
  spiegaDeltaAnnoPrima,
  spiegaDeltaMese,
  spiegaDeltaMeseAnnoPrima,
  spiegaDeltaYtd,
  spiegaDifferenzaProvv,
  spiegaIncassi,
  spiegaIncassiMeseTot,
  spiegaMix,
  spiegaPolizze,
  spiegaProvv,
  spiegaProvvYtd,
  dataBreve,
} from "./spiegaCruscotto";
import {
  type Area,
  spiegaVitaAnnoPrima,
  spiegaVitaMese,
  spiegaVitaMeseAnnoPrima,
  spiegaVitaYtd,
  npVitaSenzaProt,
  spiegaNpVita,
  spiegaProtezioneNp,
  type VitaInfo,
  type VitaMese,
} from "./spiegaVita";
import { nomi } from "./nomi";

export type Periodo = "anno" | "mese";

/** A drop beyond this (in %) gets the red line; a smaller one only the pill (proposal of 25/11/2026). */
export const SOGLIA_ALLARME = -10;

const tondo = (v: number): number => Math.round(v * 100) / 100;
const giornoDi = (iso: string): number => parseInt(iso.slice(8, 10), 10);
const variazione = (ac: number, ap: number) => ({
  diff: tondo(ac - ap),
  pct: ap ? ((ac - ap) / Math.abs(ap)) * 100 : null,
});
/** Pure (block 6): the running month is January and in its first days, so "da gennaio" is too short to judge. */
export const inizioAnno = (m: {
  mese: string;
  parziale?: boolean;
  fino_al?: string | null;
}): boolean => m.mese.endsWith("-01") && appenaIniziato(m);
const inAllarme = (pct: number | null): boolean =>
  pct != null && pct < SOGLIA_ALLARME;
const pctTesto = (v: number): string =>
  `${v >= 0 ? "+" : ""}${v.toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`;

/** Pill with arrow and word (never colour alone). */
export const Pillola = ({ su, testo }: { su: boolean; testo: string }) => (
  <span
    className={`self-start rounded-full px-2.5 py-0.5 font-medium ${
      su
        ? "bg-pa-verde-chiaro text-pa-verde-scuro"
        : "bg-pa-rosso-chiaro text-pa-rosso"
    }`}
  >
    {su ? "▲" : "▼"} {testo}
  </span>
);

const Forse = ({
  spiega,
  children,
}: {
  spiega?: Spiegazione;
  children: ReactNode;
}) => (spiega ? <Spiegato spiega={spiega}>{children}</Spiegato> : children);

/** Difference on last year, in euro and in %, with its own explanation. */
const Differenza = ({
  diff,
  pct,
  testo,
  spiega,
  neutro,
}: {
  diff: number;
  pct: number | null;
  testo: string;
  spiega?: Spiegazione;
  /** first days of January: a few days against a few days, never green or red (block 6) */
  neutro?: boolean;
}) => {
  const su = diff >= 0;
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium sm:text-sm ${
        neutro
          ? "bg-muted text-muted-foreground"
          : su
            ? "bg-pa-verde-chiaro text-pa-verde-scuro"
            : "bg-pa-rosso-chiaro text-pa-rosso"
      }`}
    >
      {su ? "▲" : "▼"}{" "}
      {/* check of 03/12/2026: the percentage inside the same explanation (it had none) */}
      <Forse spiega={spiega}>
        {euroSegno(diff)}
        {pct != null && (
          <span className="hidden sm:inline"> ({pctTesto(pct)})</span>
        )}
      </Forse>
      <span className="hidden sm:inline"> {testo}</span>
    </span>
  );
};

const Fascia = ({
  titolo,
  sotto,
  destra,
  children,
}: {
  titolo: string;
  sotto?: string;
  destra?: ReactNode;
  children: ReactNode;
}) => (
  <section className="flex flex-col gap-2" aria-label={titolo}>
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h2 className="titolo-sezione">
        {titolo}
        {sotto && (
          <span className="ml-2 font-normal normal-case tracking-normal text-muted-foreground">
            {sotto}
          </span>
        )}
      </h2>
      {destra}
    </div>
    {children}
  </section>
);

// ------------------------------------------------------------------ the figures of each period

interface Vendita {
  chiave: string;
  voce: string;
  titolo: string;
  etichetta: string;
  spiegaEtichetta: string;
  ac: number;
  ap: number;
  valore: string;
  spiega: Spiegazione;
  spiegaDiff?: Spiegazione;
  righe?: ReactNode;
  punti: PuntoMese[];
}

const PER_COMPETENZA =
  "Conta le provvigioni quando maturano, cioè il giorno in cui il cliente paga il titolo, non quando la compagnia le versa.";
const PER_CASSA = "Conta i premi il giorno in cui sono stati incassati.";
const PORTAFOGLIO =
  "Movimenti del portafoglio: polizze nuove meno polizze annullate, in premio imponibile.";

const puntiMesi = (
  mesi: MeseRiepilogo[],
  ac: (m: MeseRiepilogo) => number,
  ap: (m: MeseRiepilogo) => number,
): PuntoMese[] =>
  mesi.map((m) => ({
    mese: m.mese,
    ac: ac(m),
    ap: ap(m),
    parziale: m.parziale,
  }));

const puntiVita = (
  mesi: MeseRiepilogo[],
  vitaMesi: Record<string, VitaMese>,
  area: Area,
): PuntoMese[] =>
  mesi
    .filter((m) => vitaMesi[m.mese])
    .map((m) => ({
      mese: m.mese,
      ac: vitaMesi[m.mese].ac[area],
      ap: vitaMesi[m.mese].ap[area],
      parziale: vitaMesi[m.mese].parziale,
    }));

const RigaPolizze = ({
  nome,
  ac,
  ap,
  anno,
}: {
  nome: string;
  ac: Parameters<typeof spiegaPolizze>[1];
  ap: Parameters<typeof spiegaPolizze>[1];
  anno: number;
}) => (
  <span>
    <Spiegato spiega={spiegaPolizze(nome, ac)}>
      {polizze(ac.delta_pezzi)}
    </Spiegato>
    , nel {anno - 1} {polizze(ap.delta_pezzi)}
  </span>
);

/** 27/11/2026 (partner): the new production of the year under the Vita and Protezione cards (closed months only). */
const RigaNuovaProduzione = ({
  info,
  area,
}: {
  info: VitaInfo;
  area: "vita" | "prot";
}) => {
  const np = info.np_ytd;
  if (!np || !info.np_fino_a) return null;
  const fino = meseSolo(info.np_fino_a);
  if (area === "vita")
    return (
      <span>
        nuova produzione gennaio-{fino}{" "}
        <Forse spiega={spiegaNpVita(info)}>
          {euro(npVitaSenzaProt(np.ac))}
        </Forse>
      </span>
    );
  if (np.ac.prot == null) return null;
  return (
    <span>
      nuova produzione gennaio-{fino}{" "}
      <Forse spiega={spiegaProtezioneNp(info)}>{euro(np.ac.prot)}</Forse> (
      {np.ac.prot_pezzi ?? 0} polizze)
    </span>
  );
};

const vendite = (
  p: DatiCruscotto,
  periodo: Periodo,
  info: VitaInfo | null | undefined,
  vitaMesi: Record<string, VitaMese>,
): Vendita[] => {
  const { m, v, mesiAnno: mesi, annoN } = p;
  const out: Vendita[] = [];
  const delta = (nome: string, chiave: "delta_auto" | "delta_re"): Vendita => {
    const k = chiave === "delta_auto" ? "delta_auto_ap" : "delta_re_ap";
    const d = v[chiave];
    const anno = periodo === "anno";
    const ac = anno ? d.ytd : m[chiave];
    const ap = anno ? d.ytd_ap : m[k];
    return {
      chiave,
      voce: "delta",
      titolo: nome,
      etichetta: "portafoglio",
      spiegaEtichetta: PORTAFOGLIO,
      ac: ac.delta,
      ap: ap.delta,
      valore: euroSegno(ac.delta),
      spiega: anno
        ? spiegaDeltaYtd(nome, d, mesi, chiave, p.data.data_dati, p.deltaLetto)
        : spiegaDeltaMese(nome, m, chiave),
      spiegaDiff: anno
        ? spiegaDeltaAnnoPrima(nome, d, annoN)
        : spiegaDeltaMeseAnnoPrima(nome, m, chiave),
      righe: <RigaPolizze nome={nome} ac={ac} ap={ap} anno={annoN} />,
      punti: puntiMesi(
        mesi,
        (x) => x[chiave].delta,
        (x) => x[k].delta,
      ),
    };
  };
  if (periodo === "anno") {
    const provv = spiegaProvvYtd(mesi);
    out.push({
      chiave: "provv",
      voce: "provvigioni",
      titolo: "Provvigioni da gennaio",
      etichetta: "per competenza",
      spiegaEtichetta: PER_COMPETENZA,
      ac: mesi.reduce((s, x) => s + x.provv, 0),
      ap: mesi.reduce((s, x) => s + x.provv_ap, 0),
      valore: euro(mesi.reduce((s, x) => s + x.provv, 0)),
      spiega: provv,
      // same figures, its own title: the number and the pill are two different buttons
      spiegaDiff: {
        ...provv,
        titolo: `Provvigioni: differenza sul ${annoN - 1}`,
      },
      punti: puntiMesi(
        mesi,
        (x) => x.provv,
        (x) => x.provv_ap,
      ),
    });
    const inc = v.incassi;
    out.push({
      chiave: "inc",
      voce: "incassi",
      titolo: "Incassi netti auto + RE da gennaio",
      etichetta: "per cassa",
      spiegaEtichetta: PER_CASSA,
      ac: inc.totale,
      ap: inc.totale_ap,
      valore: euro(inc.totale),
      spiega: spiegaIncassi(inc, annoN, p.data.data_dati),
      spiegaDiff: spiegaCrescita(
        "Incassi",
        inc.totale,
        inc.totale_ap,
        inc.cresc_totale,
        annoN,
      ),
      punti: puntiMesi(
        mesi,
        (x) => x.incassi_auto + x.incassi_re,
        (x) => x.incassi_auto_ap + x.incassi_re_ap,
      ),
    });
    if (info)
      (["vita", "prot"] as const).forEach((area) =>
        out.push({
          chiave: area,
          voce: area === "vita" ? "vita" : "protezione",
          titolo: `${area === "vita" ? "Vita" : "Protezione"} da gennaio`,
          etichetta: "per cassa",
          spiegaEtichetta: PER_CASSA,
          ac: info.ytd[area],
          ap: info.ytd_ap[area],
          valore: euro(info.ytd[area]),
          spiega: spiegaVitaYtd(info, area),
          spiegaDiff: spiegaVitaAnnoPrima(info, area),
          righe: <RigaNuovaProduzione info={info} area={area} />,
          punti: puntiVita(mesi, vitaMesi, area),
        }),
      );
  } else {
    out.push({
      chiave: "provv",
      voce: "provvigioni",
      titolo: `Provvigioni di ${meseSolo(m.mese)}${m.parziale ? ` fino al ${giornoDi(m.fino_al)}` : ""}`,
      etichetta: "per competenza",
      spiegaEtichetta: PER_COMPETENZA,
      ac: m.provv,
      ap: m.provv_ap,
      valore: euro(m.provv),
      spiega: spiegaProvv(m),
      spiegaDiff: spiegaDifferenzaProvv(m),
      punti: puntiMesi(
        mesi,
        (x) => x.provv,
        (x) => x.provv_ap,
      ),
    });
    const inc = spiegaIncassiMeseTot(m);
    out.push({
      chiave: "inc",
      voce: "incassi",
      titolo: `Incassi di ${meseSolo(m.mese)}${m.parziale ? ` fino al ${giornoDi(m.fino_al)}` : ""}`,
      etichetta: "per cassa",
      spiegaEtichetta: PER_CASSA,
      ac: m.incassi_auto + m.incassi_re,
      ap: m.incassi_auto_ap + m.incassi_re_ap,
      valore: euro(m.incassi_auto + m.incassi_re),
      spiega: inc,
      spiegaDiff: { ...inc, titolo: `Incassi: differenza sul ${annoN - 1}` },
      punti: puntiMesi(
        mesi,
        (x) => x.incassi_auto + x.incassi_re,
        (x) => x.incassi_auto_ap + x.incassi_re_ap,
      ),
    });
    const vm = vitaMesi[m.mese];
    if (vm)
      (["vita", "prot"] as const).forEach((area) =>
        out.push({
          chiave: area,
          voce: area === "vita" ? "vita" : "protezione",
          titolo: `${area === "vita" ? "Vita" : "Protezione"} di ${meseSolo(m.mese)}${vm.parziale ? ` fino al ${giornoDi(vm.fino_al)}` : ""}`,
          etichetta: "per cassa",
          spiegaEtichetta: PER_CASSA,
          ac: vm.ac[area],
          ap: vm.ap[area],
          valore: euro(vm.ac[area]),
          spiega: spiegaVitaMese(m.mese, vm, area),
          spiegaDiff: spiegaVitaMeseAnnoPrima(m.mese, vm, area),
          punti: puntiVita(mesi, vitaMesi, area),
        }),
      );
  }
  out.push(delta("Delta auto", "delta_auto"), delta("Delta RE", "delta_re"));
  return out;
};

// ------------------------------------------------------------------ the page

const SceltaPeriodo = ({
  periodo,
  onScegli,
}: {
  periodo: Periodo;
  onScegli: (p: Periodo) => void;
}) => (
  <div
    role="group"
    aria-label="Periodo"
    className="inline-flex rounded-full border bg-card p-0.5 text-sm"
  >
    {(
      [
        ["anno", "Da gennaio"],
        ["mese", "Mese"],
      ] as const
    ).map(([k, nome]) => (
      <button
        key={k}
        type="button"
        aria-pressed={periodo === k}
        onClick={() => onScegli(k)}
        className={`rounded-full px-3 py-1 font-semibold ${
          periodo === k
            ? "bg-pa-blu text-white"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        {nome}
      </button>
    ))}
  </div>
);

/** Header shared by the main page and the detail pages: name, period, month picker, data date. */
export const Testata = ({
  p,
  scegli,
  titolo,
  sinistra,
  periodo,
  onPeriodo,
}: {
  p: DatiCruscotto;
  scegli: (mese: string) => void;
  titolo?: string;
  sinistra?: ReactNode;
  /** main page only: with "anno" the month picker is hidden (the figures run from January to the data date) */
  periodo?: Periodo;
  onPeriodo?: (p: Periodo) => void;
}) => (
  <div className="flex flex-col gap-2" data-no-stampa>
    {sinistra}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-extrabold tracking-tight text-pa-blu sm:text-[28px]">
        {titolo ?? nomi().titolo}
      </h1>
      <div className="flex flex-wrap items-center gap-3">
        {periodo && onPeriodo && (
          <SceltaPeriodo periodo={periodo} onScegli={onPeriodo} />
        )}
        {periodo !== "anno" && p.mesiScelta.length > 1 && (
          <ScegliMese mesi={p.mesiScelta} scelto={p.m.mese} onScegli={scegli} />
        )}
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span
          className="inline-block h-2 w-2 rounded-full bg-pa-verde"
          aria-hidden
        />
        Dati al {dataIt(p.data.data_dati)}, aggiornati il {p.aggiornato}
        {/* plan v5 block 12: the whole page on paper, with the agency head */}
        <StampaPagina
          titolo={titolo ?? nomi().titolo}
          datiAl={dataIt(p.data.data_dati)}
          filtri={
            periodo === "anno"
              ? `da gennaio al ${dataIt(p.data.data_dati)}`
              : `mese di ${meseSolo(p.m.mese)} ${p.m.mese.slice(0, 4)}`
          }
        />
      </div>
    </div>
  </div>
);

/** The explanation of a tile with the note on how it counts (the label moved here from the tile, 03/12/2026). */
const conNota = (s: Spiegazione, nota: string): Spiegazione => ({
  ...s,
  cosa: (
    <>
      {s.cosa} {nota}
    </>
  ),
});

const NOTA_BARRE =
  "Le barrette degli incassi vengono dal giornale di cassa mese per mese (NA013); il totale da gennaio usa NA302 per i mesi chiusi, come la mail della compagnia: per questo la somma delle barrette non è identica al numero.";

/** Portfolio grown (car + RE): the two deltas from January together (general plan of 03/12/2026). */
const portafoglio = (p: DatiCruscotto): Vendita => {
  const { v, annoN, mesiAnno: mesi } = p;
  const a = v.delta_auto;
  const r = v.delta_re;
  const ac = tondo(a.ytd.delta + r.ytd.delta);
  const ap = tondo(a.ytd_ap.delta + r.ytd_ap.delta);
  return {
    chiave: "portafoglio",
    voce: "delta",
    titolo: "Portafoglio cresciuto",
    etichetta: "",
    spiegaEtichetta: PORTAFOGLIO,
    ac,
    ap,
    valore: euroSegno(ac),
    spiega: {
      titolo: "Portafoglio cresciuto da gennaio, auto e RE",
      cosa: `${PORTAFOGLIO} Somma del delta auto e del delta RE da gennaio; ogni delta si apre nel dettaglio.`,
      calcolo: [
        { voce: "Delta auto da gennaio", valore: a.ytd.delta },
        { voce: "Delta RE da gennaio", valore: r.ytd.delta, segno: "+" },
        { voce: "Portafoglio cresciuto", valore: ac, segno: "=" },
      ],
      fonte: "BusinessObjects NA108 (nuova produzione e annullamenti)",
    },
    spiegaDiff: {
      titolo: `Portafoglio cresciuto: differenza sul ${annoN - 1}`,
      cosa: `Quanto è cresciuto da gennaio contro lo stesso periodo del ${annoN - 1}.`,
      calcolo: [
        { voce: `Da gennaio ${annoN}`, valore: ac },
        { voce: `Stesso periodo ${annoN - 1}`, valore: ap, segno: "-" },
        { voce: "Differenza", valore: tondo(ac - ap), segno: "=" },
      ],
      fonte: "BusinessObjects NA108",
    },
    righe: (
      <span>
        auto{" "}
        <Spiegato
          spiega={spiegaDeltaYtd(
            "Delta auto",
            a,
            mesi,
            "delta_auto",
            p.data.data_dati,
            p.deltaLetto,
          )}
        >
          {euroSegno(a.ytd.delta)}
        </Spiegato>
        , RE{" "}
        <Spiegato
          spiega={spiegaDeltaYtd(
            "Delta RE",
            r,
            mesi,
            "delta_re",
            p.data.data_dati,
            p.deltaLetto,
          )}
        >
          {euroSegno(r.ytd.delta)}
        </Spiegato>
      </span>
    ),
    punti: puntiMesi(
      mesi,
      (x) => x.delta_auto.delta + x.delta_re.delta,
      (x) => x.delta_auto_ap.delta + x.delta_re_ap.delta,
    ),
  };
};

/** Plan v5: the icon of each tile, by the key of the figure. */
const ICONE_SCHEDE: Record<string, LucideIcon> = {
  provv: Banknote,
  inc: BadgeEuro,
  portafoglio: TrendingUp,
  vita: Heart,
  prot: Shield,
  delta_auto: Car,
  delta_re: House,
};

const SchedaVendita = ({
  x,
  p,
  ricerca,
  grande,
}: {
  x: Vendita;
  p: DatiCruscotto;
  ricerca: string;
  grande?: boolean;
}) => {
  const { diff, pct } = variazione(x.ac, x.ap);
  // December corrections, block 6: "da gennaio" in the first days of January is a few days only, so no red line (same
  // protection as MeseCruscotto.appenaIniziato; on 02/12 the month page showed 0 euro in red, -100%)
  const appena = inizioAnno(p.m);
  return (
    <Scheda
      voce={x.voce}
      ricerca={ricerca}
      titolo={x.titolo.replace(" da gennaio", "")}
      valore={x.valore}
      spiega={
        x.spiegaEtichetta ? conNota(x.spiega, x.spiegaEtichetta) : x.spiega
      }
      grande={grande}
      icona={ICONE_SCHEDE[x.chiave]}
      allarme={!appena && inAllarme(pct)}
      differenza={
        <Differenza
          diff={diff}
          pct={pct}
          testo={`sul ${p.annoN - 1}`}
          spiega={x.spiegaDiff}
          neutro={appena}
        />
      }
      righe={x.righe}
      sotto={<BarreMesi punti={x.punti} anno={p.annoN} etichetta={x.titolo} />}
    />
  );
};

/** Weight of the car line on the takings, from January, against last year (goal: bring it down). */
const PesoAuto = ({
  p,
  info,
}: {
  p: DatiCruscotto;
  info: VitaInfo | null | undefined;
}) => {
  if (!info) return null;
  const { v, annoN } = p;
  const a = { auto: v.incassi.auto, re: v.incassi.re, vita: info.ytd.totale };
  const b = {
    auto: v.incassi.auto_ap,
    re: v.incassi.re_ap,
    vita: info.ytd_ap.totale,
  };
  const qa = quota(a.auto, a.auto + a.re + a.vita);
  const qb = quota(b.auto, b.auto + b.re + b.vita);
  const spiega = spiegaMix(
    `da gennaio al ${dataBreve(p.data.data_dati)}`,
    a,
    b,
    annoN,
    "NA302 per i mesi chiusi e NA013 dopo, come il riquadro Incassi",
  );
  return (
    <Scheda
      ricerca=""
      titolo="Peso dell'auto sugli incassi"
      icona={Car}
      valore={quotaTesto(qa)}
      spiega={spiega}
      righe={
        <span>
          nel {annoN - 1} <Spiegato spiega={spiega}>{quotaTesto(qb)}</Spiegato>,
          obiettivo farlo scendere
        </span>
      }
    />
  );
};

const Pagina = ({ p, ricerca }: { p: DatiCruscotto; ricerca: string }) => {
  const vita = useBlocchi<VitaMese, VitaInfo>("vita");
  const soldi = useSoldi();
  const info = vita.data?.info;
  const vitaMesi = vita.data?.mesi ?? {};
  const lista = vendite(p, "anno", info, vitaMesi);
  const per = (k: string) => lista.find((x) => x.chiave === k);
  const provv = per("provv");
  const inc = per("inc");
  const incassi = inc && {
    ...inc,
    spiegaEtichetta: `${PER_CASSA} ${NOTA_BARRE}`,
  };
  return (
    <>
      {/* plan v5 block 3: the blue money box first, as in the reference picture */}
      {soldi.dati && <StrisciaSoldi d={soldi.dati} conLink />}
      {/* plan v5 block 15: which file the money figures are waiting for, and who sends it */}
      {soldi.dati && <CosaMancaFile temi={["banca", "cassetto", "cedolini"]} />}
      {soldi.error && (
        <ErroreCaricamento cosa="i soldi dell'anno" errore={soldi.error} />
      )}
      <Fascia
        titolo="Come va l'agenzia"
        sotto={`da gennaio al ${dataIt(p.data.data_dati)}, contro lo stesso periodo del ${p.annoN - 1}`}
        destra={<LegendaBarre anno={p.annoN} />}
      >
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {provv && <SchedaVendita x={provv} p={p} ricerca={ricerca} grande />}
          {incassi && (
            <SchedaVendita x={incassi} p={p} ricerca={ricerca} grande />
          )}
          <SchedaVendita x={portafoglio(p)} p={p} ricerca={ricerca} grande />
          <SchedaRinnovi
            periodo="anno"
            meseScelto={p.m.mese}
            ricerca={ricerca}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(["vita", "prot"] as const).map((k) => {
            const x = per(k);
            return x ? (
              <SchedaVendita key={k} x={x} p={p} ricerca={ricerca} />
            ) : null;
          })}
          <PesoAuto p={p} info={info} />
        </div>
      </Fascia>
      <DaDecidere />
    </>
  );
};

export const Cruscotto = () => {
  const { q, dati, scegli, ricerca } = useDatiCruscotto();
  if (q.isPending) return <Attesa />;
  if (q.error) return <ErroreCaricamento errore={q.error} />;
  if (!dati)
    return (
      <div className="p-4 text-muted-foreground">
        Nessun dato ancora: l'agente non ha ancora girato.
      </div>
    );
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pb-28 pt-4 md:px-0 md:pb-8 md:pt-0"
      data-pagina
    >
      <Testata p={dati} scegli={scegli} periodo="anno" />
      {dati.data.avvisi && dati.data.avvisi.length > 0 && (
        <div className="rounded-lg border border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950">
          ⚠ {dati.data.avvisi.join(" · ")}
        </div>
      )}
      <Pagina p={dati} ricerca={ricerca} />
      <p className="text-xs text-muted-foreground" data-no-stampa>
        Passa sopra (o tocca) un numero per vedere il calcolo; tocca il riquadro
        per aprire il dettaglio, anche mese per mese.
      </p>
    </div>
  );
};

export default Cruscotto;
