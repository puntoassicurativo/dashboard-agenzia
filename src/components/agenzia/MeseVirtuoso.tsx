/**
 * "Was the month virtuous?" block of the Andamento page: commissions accrued in the month (Saldi sheet,
 * column C) against what left the premium account (transfers to the two banks, commissions left to brokers).
 * Reads andamento_blocchi type "saldi", written every morning by the local agent (saldi_mese.py).
 * Restricted like the rest of the page: RLS only lets users listed in utile_accesso read it.
 */
import { ResponsiveBar } from "@nivo/bar";
import { useQuery } from "@tanstack/react-query";

import { getSupabaseClient } from "../atomic-crm/providers/supabase/supabase";
import { ChiusoSuTelefono } from "./ChiusoSuTelefono";
import { ErroreCaricamento } from "./ErroreCaricamento";
import { nomi } from "./nomi";

type Movimento = {
  riga: number;
  data: string;
  importo: number;
  descrizione?: string;
};
type ControlloBo = {
  data: string;
  righe: number[];
  saldi_c: number;
  saldi_h_i: number;
  bo: number;
  diff_c: number;
  tipo: "refuso_c" | "dettaglio" | "giorno_diverso" | "bo_diverso" | "nessuno";
};
type Bonifico = { data: string; importo: number; da?: string; a?: string };
type BancaMese = {
  saldi_banca_a?: number;
  banca_premi_gest?: number;
  ritorni_gest_premi?: number;
  saldi_banca_b?: number;
  banca_premi_banca_b?: number;
  banca_banca_b_interni?: number;
  /** 30/11/2026: from the second premium account of bank B to bank A, rare; shown only. */
  banca_banca_b_ad_banca_a?: number;
  diff_banca_a?: number;
  diff_banca_b?: number;
  parziale: boolean;
  /** conto_banca: "a" / "b", the bank of the transfer written in the sheet (neutral copy of conto) */
  solo_saldi: (Bonifico & {
    riga: number;
    conto: string;
    conto_banca?: string;
  })[];
  solo_banca: Bonifico[];
  scritto_su_altro_conto: {
    riga: number;
    data: string;
    importo: number;
    scritto: string;
    scritto_banca?: string;
  }[];
  dal_premi_ai_soci: Bonifico[];
};
// The three "official source wins" boxes (addendum of 13/11/2026): commissions from BO, transfers from the bank
// statements, non-insurance items from the Vittoria remittance on the operating account of bank B.
type MvProvvigioni = {
  valore: number;
  fonte: "bo" | "saldi";
  saldi: number;
  diff: number | null;
};
type MvGirato = {
  valore: number;
  fonte: "banca" | "saldi";
  saldi: number;
  saldi_banca_a: number;
  saldi_banca_b: number;
  banca_a: number;
  banca_a_lordo?: number;
  ritorni?: number;
  banca_b: number;
  diff: number | null;
  motivo?: string;
};
type MvPna = {
  valore: number | null;
  rimesse: { data: string; importo: number }[];
  riferita_a: string;
  decade?: number;
  diff_decade?: number;
  motivo?: string;
};
export type SaldiMese = {
  provvigioni: number;
  bo_provvigioni: number | null;
  diff_bo: number | null;
  girato_banca_a: number;
  girato_banca_b: number;
  broker: number;
  broker_dettaglio: Record<string, number>;
  una_tantum: number;
  altre_uscite: number;
  tot_uscite: number;
  avanzo: number;
  avanzo_da_gennaio: number;
  saldo_conto_premi: number | null;
  altre_entrate: Movimento[];
  tot_altre_entrate?: number;
  uscite_altro: (Movimento & { sottotipo: string })[];
  parziale: boolean;
  al: string | null;
  controlli_bo: ControlloBo[];
  avanzo_solo_saldi?: number;
  avanzo_provvisorio?: boolean;
  mv_provv?: MvProvvigioni;
  mv_girato?: MvGirato;
  mv_pna?: MvPna;
  banca?: BancaMese;
};

const SOGLIA_DIFF = 0.05;
const haDifferenza = (d: number | null | undefined) =>
  d != null && Math.abs(d) >= SOGLIA_DIFF;

/** Fallback for rows written before the addendum: Saldi values only. */
const provvigioniDi = (v: SaldiMese): MvProvvigioni =>
  v.mv_provv ?? {
    valore: v.provvigioni,
    fonte: "saldi",
    saldi: v.provvigioni,
    diff: null,
  };
const giratoDi = (v: SaldiMese): MvGirato =>
  v.mv_girato ?? {
    valore: v.girato_banca_a + v.girato_banca_b,
    fonte: "saldi",
    saldi: v.girato_banca_a + v.girato_banca_b,
    saldi_banca_a: v.girato_banca_a,
    saldi_banca_b: v.girato_banca_b,
    banca_a: v.girato_banca_a,
    banca_b: v.girato_banca_b,
    diff: null,
  };
type InfoSaldi = {
  ultimo_giorno: string;
  bo_aggiornato: string | null;
  banca_dal: string | null;
  banca_al: string | null;
  banca_b_letto: boolean;
  banca_b_al?: string | null;
};

const MESI = [
  "gennaio",
  "febbraio",
  "marzo",
  "aprile",
  "maggio",
  "giugno",
  "luglio",
  "agosto",
  "settembre",
  "ottobre",
  "novembre",
  "dicembre",
];
const nomeMese = (m: string) => MESI[parseInt(m.slice(5, 7), 10) - 1];
const euro = (v: number | null | undefined, decimali = 0) =>
  v == null
    ? "n.d."
    : v.toLocaleString("it-IT", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: decimali,
        maximumFractionDigits: decimali,
        useGrouping: "always",
      } as unknown as Intl.NumberFormatOptions);
const intero = (v: number) =>
  Math.round(Math.abs(v)).toLocaleString("it-IT", {
    useGrouping: "always",
  } as unknown as Intl.NumberFormatOptions);
const dataIt = (iso: string | null | undefined) =>
  iso
    ? new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("it-IT")
    : "n.d.";

/** Broker key of the Saldi sheet -> label: short words are acronyms ("abi" -> "ABI"), the rest starts upper case. */
const nomeBroker = (n: string): string =>
  n
    .split(" ")
    .map((w, i) =>
      w.length <= 3
        ? w.toUpperCase()
        : i === 0
          ? w.charAt(0).toUpperCase() + w.slice(1)
          : w,
    )
    .join(" ");

// bank and account labels come from the private names of the morning run (nomi.tsx)
const bancaA = (): string => nomi().banca_a_breve;
const bancaB = (): string => nomi().banca_b_breve;

const SPIEGA: Record<ControlloBo["tipo"], string> = {
  refuso_c: "probabile refuso nella colonna delle provvigioni",
  dettaglio: "errore nel dettaglio dirette/intermediate, il totale è giusto",
  giorno_diverso: "stesso importo messo in un giorno diverso, si compensa",
  bo_diverso: "il foglio torna con sé stesso, BO dà un'altra cifra",
  nessuno: "non torna né il totale né il dettaglio",
};

export const useBlocchiSaldi = () =>
  useQuery({
    // Own key: the main page reads the same rows through useBlocchi("saldi") (key ["andamento", "saldi"]) and caches
    // them with months as an object. Sharing the key gave this page that object for a moment and `.find` crashed the
    // whole Andamento page on slow networks (21/11/2026, "a volte non si carica").
    queryKey: ["andamento", "saldi", "mesi-in-elenco"],
    queryFn: async () => {
      const { data, error } = await getSupabaseClient()
        .from("andamento_blocchi")
        .select("mese, valori, aggiornato_il")
        .eq("tipo", "saldi")
        .order("mese");
      if (error) throw error;
      const righe = (data ?? []) as {
        mese: string;
        valori: unknown;
        aggiornato_il: string;
      }[];
      const info = righe.find((r) => r.mese === "info");
      return {
        mesi: righe
          .filter((r) => /^\d{4}-\d{2}$/.test(r.mese))
          .map((r) => ({ mese: r.mese, v: r.valori as SaldiMese })),
        info: (info?.valori ?? null) as InfoSaldi | null,
        aggiornato: info?.aggiornato_il ?? null,
      };
    },
  });

const ComeCalcolato = ({ testo }: { testo: string }) => (
  <details className="mt-1 text-xs text-muted-foreground">
    <summary className="cursor-pointer select-none">come è calcolato</summary>
    <p className="mt-1">{testo}</p>
  </details>
);

const Riquadro = ({
  titolo,
  valore,
  nota,
  colore,
  come,
}: {
  titolo: string;
  valore: string;
  nota?: React.ReactNode;
  colore?: "verde" | "rosso";
  come: string;
}) => (
  <div className="rounded-lg border bg-card p-4 flex flex-col gap-1 min-w-0">
    <div className="text-sm text-muted-foreground">{titolo}</div>
    <div
      className={`text-3xl font-semibold tabular-nums tracking-tight ${
        colore === "verde"
          ? "text-green-700 dark:text-green-400"
          : colore === "rosso"
            ? "text-red-700 dark:text-red-400"
            : ""
      }`}
    >
      {valore}
    </div>
    {nota && (
      <div className="text-sm text-muted-foreground tabular-nums">{nota}</div>
    )}
    <ComeCalcolato testo={come} />
  </div>
);

const GraficoAvanzo = ({
  mesi,
}: {
  mesi: { mese: string; v: SaldiMese }[];
}) => {
  const dati = mesi.map((m) => ({
    mese: nomeMese(m.mese).slice(0, 3),
    Avanzo: Math.round(m.v.avanzo),
  }));
  return (
    <div className="rounded-lg border bg-card p-4">
      <h3 className="text-base font-semibold mb-2">Avanzo per mese</h3>
      <div className="h-[180px]">
        <ResponsiveBar
          data={dati}
          keys={["Avanzo"]}
          indexBy="mese"
          colors={({ data }) =>
            (data.Avanzo as number) >= 0 ? "#2e7d4f" : "#b23b3b"
          }
          margin={{ top: 8, right: 4, bottom: 24, left: 44 }}
          padding={0.35}
          borderRadius={2}
          enableLabel={false}
          enableGridY
          valueScale={{ type: "linear", min: "auto", max: "auto", nice: true }}
          axisLeft={{
            tickSize: 0,
            tickPadding: 6,
            tickValues: 4,
            format: (v: number) => `${Math.round(v / 1000)}k`,
          }}
          axisBottom={{ tickSize: 0, tickPadding: 6 }}
          theme={{
            text: { fill: "var(--muted-foreground)", fontSize: 11 },
            grid: { line: { stroke: "var(--border)", strokeWidth: 1 } },
          }}
          tooltip={({ value, indexValue }) => (
            <div className="rounded border bg-popover px-2 py-1 text-sm text-popover-foreground shadow">
              {indexValue}: <strong>{euro(value as number)}</strong>
            </div>
          )}
          role="img"
          ariaLabel="Avanzo per mese"
        />
      </div>
    </div>
  );
};

const Controlli = ({ v }: { v: SaldiMese }) => {
  const b = v.banca;
  const giroconti: { data: string; importo: number; testo: string }[] = [];
  if (b) {
    b.scritto_su_altro_conto.forEach((x) =>
      giroconti.push({
        data: x.data,
        importo: x.importo,
        testo: `nel foglio è "giroconto ${x.scritto}", in banca è andato ${x.scritto_banca === "a" ? `a ${bancaB()}` : `a ${bancaA()}`}`,
      }),
    );
    b.dal_premi_ai_soci.forEach((x) =>
      giroconti.push({
        data: x.data,
        importo: x.importo,
        testo: "in banca dal conto premi al conto dei soci, nel foglio non c'è",
      }),
    );
    b.solo_banca.forEach((x) =>
      giroconti.push({
        data: x.data,
        importo: x.importo,
        testo: `in banca c'è un giroconto (${x.da} verso ${x.a}), nel foglio non lo trovo`,
      }),
    );
    b.solo_saldi.forEach((x) =>
      giroconti.push({
        data: x.data,
        importo: x.importo,
        testo: `nel foglio c'è un giroconto verso ${x.conto_banca === "a" ? bancaA() : bancaB()}, in banca non lo trovo`,
      }),
    );
  }
  const quanti = v.controlli_bo.length + giroconti.length;
  return (
    <details className="rounded-lg border bg-card p-4 text-sm">
      <summary className="cursor-pointer select-none font-semibold text-base">
        Controlli sul foglio Saldi{" "}
        <span className="font-normal text-muted-foreground">
          ({quanti === 0 ? "tutto a posto" : `${quanti} da guardare`})
        </span>
      </summary>
      <p className="mt-2 text-muted-foreground">
        Ogni giorno le provvigioni del foglio si confrontano con quelle di BO
        dello stesso giorno, e i giroconti con gli estratti conto. Il foglio non
        viene mai modificato: le correzioni si fanno a mano.
      </p>
      {v.controlli_bo.length > 0 && (
        <div className="mt-3">
          <div className="font-medium">Provvigioni del foglio contro BO</div>
          <ul className="mt-1 tabular-nums">
            {v.controlli_bo.map((c) => (
              <li key={c.data} className="border-t py-1.5">
                <div className="flex flex-wrap gap-x-3">
                  <span className="font-medium">{dataIt(c.data)}</span>
                  <span>foglio {euro(c.saldi_c, 2)}</span>
                  <span>BO {euro(c.bo, 2)}</span>
                  <span>differenza {euro(c.diff_c, 2)}</span>
                </div>
                <div className="text-muted-foreground">
                  {SPIEGA[c.tipo]}
                  {c.tipo === "dettaglio" &&
                    ` (dettaglio ${euro(c.saldi_h_i, 2)})`}
                  , riga {c.righe.join(", ")}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {b ? (
        <div className="mt-3">
          <div className="font-medium">Giroconti contro gli estratti conto</div>
          <ul className="mt-1 space-y-0.5 tabular-nums">
            <li>
              Verso {bancaA()}: foglio {euro(b.saldi_banca_a ?? 0, 2)}, banca{" "}
              {euro(b.banca_premi_gest ?? 0, 2)}
            </li>
            <li>
              Verso {bancaB()}: foglio {euro(b.saldi_banca_b ?? 0, 2)}, banca{" "}
              {euro(
                (b.banca_premi_banca_b ?? 0) + (b.banca_banca_b_interni ?? 0),
                2,
              )}
              {(b.banca_banca_b_interni ?? 0) > 0 && (
                <span className="block text-muted-foreground">
                  di cui dal {nomi().conto_premi} a {bancaB()}{" "}
                  {euro(b.banca_premi_banca_b ?? 0, 2)} e giroconto da{" "}
                  {bancaB()} {nomi().conto_premi_b} al {nomi().conto_gest_b}{" "}
                  {euro(b.banca_banca_b_interni, 2)}
                </span>
              )}
            </li>
            {(b.banca_banca_b_ad_banca_a ?? 0) > 0 && (
              <li>
                Da {bancaB()} {nomi().conto_premi_b} a {bancaA()}: banca{" "}
                {euro(b.banca_banca_b_ad_banca_a, 2)} (giroconto raro, non è nel
                confronto col foglio)
              </li>
            )}
            {(b.ritorni_gest_premi ?? 0) > 0 && (
              <li className="text-muted-foreground">
                Tornati dal conto gestionale {nomi().conto_gest} al conto premi:{" "}
                {euro(b.ritorni_gest_premi, 2)} (non sono nel foglio)
              </li>
            )}
            {b.parziale && (
              <li className="text-muted-foreground">
                Mese non intero negli estratti: il confronto vale solo per i
                giorni letti.
              </li>
            )}
          </ul>
          {giroconti.length > 0 && (
            <ul className="mt-2 tabular-nums">
              {giroconti.map((g, i) => (
                <li
                  key={i}
                  className="flex flex-wrap justify-between gap-x-3 border-t py-1"
                >
                  <span>
                    {dataIt(g.data)} {g.testo}
                  </span>
                  <span>{euro(g.importo, 2)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="mt-3 text-muted-foreground">
          Per questo mese non c'è l'estratto conto: i giroconti non si possono
          controllare.
        </p>
      )}
    </details>
  );
};

export const MeseVirtuoso = ({ mese }: { mese: string }) => {
  const { data, isPending, error } = useBlocchiSaldi();
  if (isPending)
    return (
      <div className="text-sm text-muted-foreground">
        Carico il foglio Saldi...
      </div>
    );
  if (error) return <ErroreCaricamento cosa="il foglio Saldi" errore={error} />;
  const riga = data?.mesi.find((m) => m.mese === mese);
  if (!riga)
    return (
      <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
        Per {nomeMese(mese)} non ci sono ancora i dati del foglio Saldi.
      </div>
    );
  const v = riga.v;
  const info = data.info;
  const agg = `Aggiornato il ${dataIt(data.aggiornato)}, foglio Saldi letto fino al ${dataIt(info?.ultimo_giorno)}`;
  const provv = provvigioniDi(v);
  const girato = giratoDi(v);
  const pna = v.mv_pna;
  const pnaValore = pna?.valore ?? 0;
  const usciti = girato.valore + v.broker + v.una_tantum + v.altre_uscite;
  const virtuoso = v.avanzo > 0;
  const nm = nomeMese(mese);
  const altreUscite = v.uscite_altro;
  const altreEntrate =
    v.tot_altre_entrate ?? v.altre_entrate.reduce((s, x) => s + x.importo, 0);
  const frase =
    `A ${nm} le provvigioni sono state ${intero(provv.valore)} euro` +
    (pna?.valore != null
      ? ` e le partite non assicurative ${pnaValore < 0 ? "meno " : ""}${intero(pnaValore)}`
      : "") +
    (altreEntrate > 0
      ? `, più ${intero(altreEntrate)} di altre entrate una tantum`
      : "") +
    `; dal conto premi ne sono usciti ${intero(usciti)}` +
    (v.una_tantum > 0
      ? `, di cui ${intero(v.una_tantum)} di uscita una tantum. `
      : ". ") +
    (v.avanzo >= 0
      ? `Il mese chiude con ${intero(v.avanzo)} euro di avanzo.`
      : `Il mese chiude con ${intero(v.avanzo)} euro in meno: è uscito più di quanto è entrato.`) +
    (v.avanzo_provvisorio
      ? " Provvisorio: mancano le partite non assicurative."
      : "");
  const notaProvv =
    provv.fonte === "saldi"
      ? "dal foglio Saldi, BO non ancora disponibile"
      : haDifferenza(provv.diff)
        ? `Foglio Saldi: ${euro(provv.saldi, 2)}, differenza ${euro(provv.diff, 2)}`
        : "uguale al foglio Saldi";
  const notaGirato =
    girato.fonte === "saldi"
      ? `${bancaA()} ${euro(girato.banca_a, 2)}, ${bancaB()} ${euro(girato.banca_b, 2)}. Dal foglio Saldi: ${girato.motivo ?? "estratto conto non ancora caricato"}`
      : `${bancaA()} ${euro(girato.banca_a, 2)}, ${bancaB()} ${euro(girato.banca_b, 2)}` +
        ((girato.ritorni ?? 0) > 0
          ? ` (${bancaA()} ${euro(girato.banca_a_lordo, 2)} meno ${euro(girato.ritorni, 2)} tornati al conto premi)`
          : "") +
        (haDifferenza(girato.diff)
          ? `. Foglio Saldi: ${euro(girato.saldi, 2)}, differenza ${euro(girato.diff, 2)}`
          : ". Uguale al foglio Saldi") +
        (haDifferenza(girato.saldi_banca_a - (girato.banca_a_lordo ?? 0)) &&
        !haDifferenza(girato.diff)
          ? ` nel totale, ma divisa diversamente fra ${bancaA()} e ${bancaB()} (foglio: ${bancaA()} ${euro(girato.saldi_banca_a, 2)}, ${bancaB()} ${euro(girato.saldi_banca_b, 2)})`
          : "");
  const notaPna = !pna
    ? `estratto ${nomi().banca_b} non letto`
    : pna.valore == null
      ? `non ancora disponibile: ${pna.motivo ?? `manca l'estratto ${nomi().banca_b}`}`
      : (pna.rimesse.length > 0
          ? pna.rimesse.map((r) => `rimessa del ${dataIt(r.data)}`).join(", ") +
            `, riferita a ${nomeMese(pna.riferita_a)}`
          : "nessuna rimessa questo mese") +
        (pna.decade != null
          ? haDifferenza(pna.diff_decade)
            ? `. Decade: ${euro(pna.decade, 2)}, differenza ${euro(pna.diff_decade, 2)}`
            : ". Uguale al saldo della decade"
          : "");
  const anno = mese.slice(0, 4);
  const ultimi = data.mesi
    .filter((m) => !m.v.parziale && m.mese <= mese)
    .slice(-12);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold">Il mese è stato virtuoso?</h2>
        <span
          className={`rounded px-2 py-0.5 text-sm font-medium ${
            virtuoso
              ? "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300"
              : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
          }`}
        >
          {virtuoso ? "Sì" : "No"}
        </span>
      </div>
      <p className="text-sm -mt-1">{frase}</p>
      {v.parziale && (
        <p className="text-sm text-muted-foreground -mt-1">
          Mese in corso: foglio letto fino al {dataIt(v.al)}.
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <Riquadro
          titolo="Provvigioni del mese"
          valore={euro(provv.valore, 2)}
          nota={notaProvv}
          come={`Provvigioni di acquisto e incasso, danni e vita, prese da BO per giorno di giornale: sono il dato ufficiale. Se il foglio Saldi (colonna C) dà un'altra cifra, la differenza si vede qui e i giorni che non tornano sono nei controlli in fondo. Quando BO non ha ancora il mese, vale il foglio Saldi. ${agg}, BO del ${dataIt(info?.bo_aggiornato)}.`}
        />
        <Riquadro
          titolo="Partite non assicurative"
          valore={pna?.valore != null ? euro(pna.valore, 2) : "n.d."}
          nota={notaPna}
          come={`Bonifico della Direzione sul conto gestionale ${nomi().banca_b} ${nomi().conto_gest_b} (la rimessa della terza decade), di solito fra il 7 e il 12 del mese. Si conta nel mese in cui arriva e si riferisce alle partite non assicurative del mese prima. Se il file della decade c'è, la rimessa si confronta col suo saldo. Estratto ${nomi().banca_b} fino al ${dataIt(info?.banca_b_al)}.`}
        />
        <Riquadro
          titolo="Girato ai conti dell'agenzia"
          valore={euro(girato.valore, 2)}
          nota={notaGirato}
          come={`Quello che è davvero arrivato sui conti dell'agenzia secondo gli estratti conto: ${bancaA()} ${nomi().conto_gest} dal conto premi ${nomi().conto_premi}, meno quello che il ${nomi().conto_gest} ha rimandato al ${nomi().conto_premi}, più ${nomi().banca_b} ${nomi().conto_gest_b} dal ${nomi().conto_premi} e dal dedicato ${nomi().conto_premi_b}. Se il foglio Saldi (colonna E) dà un'altra cifra, la differenza si vede qui. Quando l'estratto non copre il mese, vale il foglio Saldi. ${agg}.`}
        />
        <Riquadro
          titolo="Provvigioni ai broker"
          valore={euro(v.broker, 2)}
          nota={
            Object.keys(v.broker_dettaglio).length > 0
              ? Object.entries(v.broker_dettaglio)
                  .sort((a, b) => b[1] - a[1])
                  .map(([n, x]) => `${nomeBroker(n)} ${euro(x, 2)}`)
                  .join(", ")
              : "nessuna questo mese"
          }
          come={`Foglio Saldi, colonna E: righe con "provvigioni" e il nome del broker. Restano ai broker e non passano dai conti dell'agenzia. ${agg}.`}
        />
        <Riquadro
          titolo="Avanzo del mese"
          valore={euro(v.avanzo, 2)}
          colore={v.avanzo >= 0 ? "verde" : "rosso"}
          nota={
            (v.avanzo_provvisorio
              ? "provvisorio, mancano le partite non assicurative. "
              : "") +
            (v.avanzo_solo_saldi != null &&
            haDifferenza(v.avanzo - v.avanzo_solo_saldi)
              ? `Col solo foglio Saldi: ${euro(v.avanzo_solo_saldi, 2)}`
              : "")
          }
          come={`Provvigioni del mese (da BO) più partite non assicurative (rimessa su ${nomi().banca_b}) più le altre entrate del foglio Saldi (una tantum), meno il girato ai conti dell'agenzia (dagli estratti conto), le provvigioni ai broker e le altre uscite del foglio Saldi. ${agg}.`}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-lg border bg-card p-4">
          <div className="text-sm text-muted-foreground">
            Saldo del conto premi a fine mese (foglio Saldi)
          </div>
          <div className="text-2xl font-semibold tabular-nums">
            {euro(v.saldo_conto_premi, 2)}
          </div>
          <ComeCalcolato
            testo={`Colonna G del foglio Saldi, ultima riga del mese. ${agg}.`}
          />
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-sm text-muted-foreground">
            Avanzo da gennaio {anno}
          </div>
          <div
            className={`text-2xl font-semibold tabular-nums ${
              v.avanzo_da_gennaio >= 0
                ? "text-green-700 dark:text-green-400"
                : "text-red-700 dark:text-red-400"
            }`}
          >
            {euro(v.avanzo_da_gennaio, 2)}
          </div>
          <ComeCalcolato
            testo={`Somma degli avanzi dei mesi da gennaio a ${nm} ${anno}, calcolati come il riquadro dell'avanzo, uscite una tantum comprese. ${agg}.`}
          />
        </div>
      </div>
      {(altreEntrate > 0 || altreUscite.length > 0) && (
        <div className="rounded-lg border bg-card p-4 text-sm">
          {altreEntrate > 0 && (
            <div className="flex justify-between gap-3 font-medium tabular-nums">
              <span>
                Altre entrate (una tantum){" "}
                <span className="font-normal text-muted-foreground">
                  (contate nell'avanzo)
                </span>
              </span>
              <span>{euro(altreEntrate, 2)}</span>
            </div>
          )}
          {altreUscite.length > 0 && (
            <>
              <div className={`font-medium ${altreEntrate > 0 ? "mt-3" : ""}`}>
                Altre uscite del foglio Saldi{" "}
                <span className="font-normal text-muted-foreground">
                  (contate nell'avanzo)
                </span>
              </div>
              <ul className="mt-1 tabular-nums">
                {altreUscite.map((x) => (
                  <li
                    key={x.riga}
                    className="flex justify-between gap-3 border-t py-1"
                  >
                    <span>
                      {dataIt(x.data)} {x.descrizione}
                    </span>
                    <span>{euro(x.importo, 2)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {ultimi.length > 1 && (
        <ChiusoSuTelefono titolo="Avanzo per mese">
          <GraficoAvanzo mesi={ultimi} />
        </ChiusoSuTelefono>
      )}
      <Controlli v={v} />
    </section>
  );
};

export default MeseVirtuoso;
