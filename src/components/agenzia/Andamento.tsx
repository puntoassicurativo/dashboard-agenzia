/**
 * "Controlli e correzioni" tab of Utile e costi (plan of 30/11/2026, step 7). It replaces the "I calcoli di oggi" box,
 * which embedded the whole old "Andamento mese" page: what the new pages already show (first screen, since January,
 * income and costs cards, accountant summary, tax estimate, statements read, phone instructions) was removed here,
 * the checks and corrections that exist only here stay. Reads utile_mese and utile_info, written by the local agent
 * (agenti\cruscotto_agenzia); RLS lets only users listed in utile_accesso read them.
 */
import { Attesa } from "./Attesa";
import { ResponsiveBar } from "@nivo/bar";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";

import { getSupabaseClient } from "../atomic-crm/providers/supabase/supabase";
import { ErroreCaricamento } from "./ErroreCaricamento";
import {
  CorreggiVoce,
  CosaManca,
  DaClassificare,
  type InfoModello,
  type Ponte,
  PonteBanca,
  SpesePremi,
} from "./ContoAgenzia";
import { type Anno, useBloccoAnno } from "./DaGennaio";
import { Flussi } from "./Flussi";
import { MeseVirtuoso, useBlocchiSaldi } from "./MeseVirtuoso";
import { Pna } from "./Pna";
import { Sezione } from "./Sezione";
import { nomi } from "./nomi";
import { Esportabile } from "./Esportabile";

type Voci = Record<string, number>;
type Dettaglio = Record<string, { chi: string; importo: number }[]>;
type ValoriMese = {
  entrate: Voci;
  uscite: Voci;
  sotto: Voci;
  tot_entrate: number;
  tot_uscite: number;
  utile: number;
  resta: number;
  dettaglio: Dettaglio;
  parziale: boolean;
  dal: string;
  al: string;
  ponte?: Ponte;
  /** withholding of the month (modello.py, from the decade or estimated) */
  ritenuta?: number | null;
  movimenti?: {
    chiave: string;
    data: string;
    importo: number;
    chi: string;
    voce: string;
  }[];
};
type RigaMese = { mese: string; valori: ValoriMese };
type Info = {
  periodo: { dal: string; al: string; stima_dal: string };
  fonte: string;
  anno: Record<string, number>;
  ipotesi: string[];
  da_chiarire: string[];
  da_classificare: { data: string; importo: number; chi: string }[];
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
const nomeMese = (m: string) =>
  `${MESI[parseInt(m.slice(5, 7), 10) - 1]} ${m.slice(0, 4)}`;
const breve = (m: string) =>
  `${MESI[parseInt(m.slice(5, 7), 10) - 1].slice(0, 3)} ${m.slice(2, 4)}`;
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
const num = (v: number) =>
  Math.round(v).toLocaleString("it-IT", {
    useGrouping: "always",
  } as unknown as Intl.NumberFormatOptions);
const useAndamento = () =>
  useQuery({
    queryKey: ["utile", "dati"],
    queryFn: async () => {
      const sb = getSupabaseClient();
      const [m, i, mo] = await Promise.all([
        sb.from("utile_mese").select("mese, valori").order("mese"),
        sb.from("utile_info").select("valori").eq("id", 1).limit(1),
        sb
          .from("andamento_blocchi")
          .select("mese, valori")
          .eq("tipo", "modello")
          .order("mese"),
      ]);
      if (m.error) throw m.error;
      if (i.error) throw i.error;
      // a failed model query used to be ignored and the page silently fell back to the old cash-only months
      if (mo.error) throw mo.error;
      // since 2026-11-11 months follow the accounting model (accrued commissions, brokers): when the agent
      // wrote them they replace the plain cash view of the operating account
      const modello = new Map(
        ((mo.data ?? []) as { mese: string; valori: unknown }[]).map((r) => [
          r.mese,
          r.valori,
        ]),
      );
      return {
        mesi: ((m.data ?? []) as RigaMese[]).map((r) =>
          modello.has(r.mese)
            ? { mese: r.mese, valori: modello.get(r.mese) as ValoriMese }
            : r,
        ),
        info: (i.data?.[0]?.valori ?? null) as Info | null,
        modello: (modello.get("info") ?? null) as InfoModello | null,
      };
    },
  });

const GraficoUtile = ({ mesi }: { mesi: RigaMese[] }) => {
  // solo il mese nelle etichette: con l'anno sul telefono si accavallano (l'anno e' nella tabella)
  const dati = mesi.map((m) => ({
    mese: MESI[parseInt(m.mese.slice(5, 7), 10) - 1].slice(0, 3),
    Utile: Math.round(m.valori.utile),
  }));
  return (
    <div className="rounded-lg border bg-card p-4">
      <h2 className="text-base font-semibold mb-2">
        Utile dell'agenzia per mese
      </h2>
      <div className="h-[200px]">
        <ResponsiveBar
          data={dati}
          keys={["Utile"]}
          indexBy="mese"
          colors={({ data }) =>
            (data.Utile as number) >= 0 ? "#2e7d4f" : "#b23b3b"
          }
          margin={{ top: 8, right: 4, bottom: 24, left: 44 }}
          padding={0.35}
          borderRadius={2}
          enableLabel={false}
          enableGridY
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
          ariaLabel="Utile dell'agenzia per mese"
        />
      </div>
    </div>
  );
};

// 30/11/2026 (plan step 4): the F24 is split in its parts by the run; the old F24 item keeps what is not divided.
// The company's tax instalments are not staff costs: they stay outside the group.
const GRUPPO_PERSONALE = [
  "Personale dipendente",
  "Subagenti e collaboratori (bonifici netti)",
  "Contributi e ritenute dei dipendenti, INAIL (F24)",
  "Ritenute d'acconto di subagenti e collaboratori (F24)",
  "F24: ritenute e contributi di dipendenti e subagenti, IRAP",
];
/** Outflow categories with the three staff-related ones first, next to each other under one heading. */
const ordinaUscite = (chiavi: string[]) => [
  ...GRUPPO_PERSONALE.filter((k) => chiavi.includes(k)),
  ...chiavi.filter((k) => !GRUPPO_PERSONALE.includes(k)),
];

const TabellaMesi = ({
  mesi,
  anno,
}: {
  mesi: RigaMese[];
  anno?: Anno | null;
}) => {
  const ga = anno?.voci;
  const colGa = (v: number | undefined | null) =>
    anno ? (
      <td className="px-1 py-1 text-right font-semibold">{v ? num(v) : "0"}</td>
    ) : null;
  const righe = (gruppo: "entrate" | "uscite" | "sotto") => {
    const tot: Record<string, number> = {};
    mesi.forEach((m) =>
      Object.entries(m.valori[gruppo]).forEach(
        ([k, v]) => (tot[k] = (tot[k] ?? 0) + v),
      ),
    );
    return Object.keys(tot).sort((a, b) =>
      gruppo === "entrate" ? tot[b] - tot[a] : tot[a] - tot[b],
    );
  };
  const cella = (v: number | undefined) => (
    <td className={`px-1 py-1 text-right ${!v ? "text-muted-foreground" : ""}`}>
      {v ? num(v) : "0"}
    </td>
  );
  const somma = (f: (m: RigaMese) => number) =>
    mesi.reduce((s, m) => s + f(m), 0);
  const Riga = ({
    nome,
    f,
    forte,
    daGennaio,
  }: {
    nome: string;
    f: (m: RigaMese) => number;
    forte?: string;
    daGennaio?: number;
  }) => (
    <tr className={`border-t ${forte ?? ""}`}>
      <th className="px-1 py-1 text-left font-normal sticky left-0 bg-card min-w-[150px] md:min-w-[160px]">
        {nome}
      </th>
      {mesi.map((m) => (
        <td key={m.mese} className="px-1 py-1 text-right">
          {num(f(m))}
        </td>
      ))}
      <td className="px-1 py-1 text-right font-semibold">{num(somma(f))}</td>
      {colGa(daGennaio)}
    </tr>
  );
  const Sezione = ({ t }: { t: string }) => (
    <tr>
      <th
        colSpan={mesi.length + (anno ? 3 : 2)}
        className="px-2 pt-3 pb-1 text-left text-primary font-semibold sticky left-0 bg-card"
      >
        {t}
      </th>
    </tr>
  );
  return (
    <div className="rounded-lg border bg-card overflow-x-auto">
      <Esportabile titolo="Andamento mese per mese">
        <table className="w-full text-xs 2xl:text-sm tabular-nums whitespace-nowrap">
          <thead>
            <tr className="text-muted-foreground">
              <th className="sticky left-0 bg-card" />
              {mesi.map((m) => (
                <th key={m.mese} className="px-1 py-2 text-right font-medium">
                  {breve(m.mese)}
                </th>
              ))}
              <th className="px-1 py-2 text-right font-medium">
                Ultimi 12 mesi
              </th>
              {anno && (
                <th className="px-1 py-2 text-right font-medium">
                  Da gennaio {anno.anno}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            <Sezione t="Entrate" />
            {righe("entrate").map((k) => (
              <tr key={k} className="border-t">
                <th className="px-1 py-1 text-left font-normal sticky left-0 bg-card whitespace-normal min-w-[150px] md:min-w-[160px]">
                  {k}
                </th>
                {mesi.map((m) => (
                  <Cella key={m.mese} v={m.valori.entrate[k]} cella={cella} />
                ))}
                <td className="px-1 py-1 text-right font-semibold">
                  {num(somma((m) => m.valori.entrate[k] ?? 0))}
                </td>
                {colGa(ga?.entrate[k])}
              </tr>
            ))}
            <Riga
              nome="Totale entrate"
              f={(m) => m.valori.tot_entrate}
              forte="font-semibold"
              daGennaio={(anno?.modello ?? anno?.cassa_gest)?.entrate}
            />
            <Sezione t="Uscite dell'agenzia" />
            {GRUPPO_PERSONALE.some((k) => righe("uscite").includes(k)) && (
              <tr>
                <th
                  colSpan={mesi.length + (anno ? 3 : 2)}
                  className="px-1 pt-2 text-left font-medium italic sticky left-0 bg-card"
                >
                  Personale e collaboratori
                </th>
              </tr>
            )}
            {ordinaUscite(righe("uscite")).map((k, i, tutte) => (
              <Fragment key={k}>
                <tr className="border-t">
                  <th className="px-1 py-1 text-left font-normal sticky left-0 bg-card whitespace-normal min-w-[150px] md:min-w-[160px]">
                    {k}
                  </th>
                  {mesi.map((m) => (
                    <Cella key={m.mese} v={m.valori.uscite[k]} cella={cella} />
                  ))}
                  <td className="px-1 py-1 text-right font-semibold">
                    {num(somma((m) => m.valori.uscite[k] ?? 0))}
                  </td>
                  {colGa(ga?.uscite[k])}
                </tr>
                {GRUPPO_PERSONALE.includes(k) &&
                  !GRUPPO_PERSONALE.includes(tutte[i + 1]) && (
                    <Riga
                      nome="Totale personale e collaboratori"
                      f={(m) =>
                        GRUPPO_PERSONALE.reduce(
                          (s, g) => s + (m.valori.uscite[g] ?? 0),
                          0,
                        )
                      }
                      forte="font-semibold italic"
                      daGennaio={
                        anno
                          ? GRUPPO_PERSONALE.reduce(
                              (s, g) => s + (anno.voci.uscite[g] ?? 0),
                              0,
                            )
                          : undefined
                      }
                    />
                  )}
              </Fragment>
            ))}
            <Riga
              nome="Totale uscite"
              f={(m) => m.valori.tot_uscite}
              forte="font-semibold"
              daGennaio={
                anno ? -(anno.modello ?? anno.cassa_gest).uscite : undefined
              }
            />
            <Riga
              nome="Utile dell'agenzia"
              f={(m) => m.valori.utile}
              forte="font-semibold bg-muted"
              daGennaio={(anno?.modello ?? anno?.cassa_gest)?.utile}
            />
            <Sezione t="Sotto l'utile" />
            {righe("sotto").map((k) => (
              <tr key={k} className="border-t">
                <th className="px-1 py-1 text-left font-normal sticky left-0 bg-card whitespace-normal min-w-[150px] md:min-w-[160px]">
                  {k}
                </th>
                {mesi.map((m) => (
                  <Cella key={m.mese} v={m.valori.sotto[k]} cella={cella} />
                ))}
                <td className="px-1 py-1 text-right font-semibold">
                  {num(somma((m) => m.valori.sotto[k] ?? 0))}
                </td>
                {colGa(ga?.sotto[k])}
              </tr>
            ))}
            <Riga
              nome="Resta dopo prelievi e rate"
              f={(m) => m.valori.resta}
              forte="font-semibold"
              daGennaio={
                ga
                  ? [ga.entrate, ga.uscite, ga.sotto]
                      .flatMap((x) => Object.values(x))
                      .reduce((s, x) => s + x, 0)
                  : undefined
              }
            />
          </tbody>
        </table>
      </Esportabile>
    </div>
  );
};
const Cella = ({
  v,
  cella,
}: {
  v: number | undefined;
  cella: (v: number | undefined) => React.ReactNode;
}) => <>{cella(v)}</>;

const Voce = ({
  k,
  righe,
  tot,
}: {
  k: string;
  righe: { chi: string; importo: number }[];
  tot: number;
}) => (
  <details
    className={`border-t py-2 ${GRUPPO_PERSONALE.includes(k) ? "pl-3" : ""}`}
  >
    <summary className="flex justify-between gap-3 cursor-pointer">
      <span>{k}</span>
      <span className="font-semibold tabular-nums">{euro(tot)}</span>
    </summary>
    <ul className="mt-1 pl-4 text-sm text-muted-foreground">
      {righe.map((r) => (
        <li key={r.chi} className="flex justify-between gap-3 tabular-nums">
          <span className="truncate">{r.chi}</span>
          <span>{euro(r.importo, 2)}</span>
        </li>
      ))}
    </ul>
  </details>
);

const VociMese = ({ m }: { m: RigaMese }) => {
  const voci = Object.entries(m.valori.dettaglio)
    .filter(([k]) => !(k in m.valori.entrate))
    .map(([k, righe]) => ({
      k,
      righe,
      tot: righe.reduce((s, r) => s + r.importo, 0),
    }))
    .sort((a, b) => a.tot - b.tot)
    .sort(
      (a, b) =>
        Number(!GRUPPO_PERSONALE.includes(a.k)) -
        Number(!GRUPPO_PERSONALE.includes(b.k)),
    );
  const totPersonale = voci
    .filter((v) => GRUPPO_PERSONALE.includes(v.k))
    .reduce((s, v) => s + v.tot, 0);
  return (
    <div className="rounded-lg border bg-card p-4">
      <h2 className="text-base font-semibold mb-2">
        Uscite di {nomeMese(m.mese)} voce per voce
      </h2>
      {totPersonale !== 0 && (
        <div className="flex justify-between gap-3 border-t pt-2 font-medium">
          <span>Personale e collaboratori</span>
          <span className="tabular-nums">{euro(totPersonale)}</span>
        </div>
      )}
      {voci
        .filter((v) => !(v.k in m.valori.sotto))
        .map((v) => (
          <Voce key={v.k} {...v} />
        ))}
      {voci.some((v) => v.k in m.valori.sotto) && (
        <>
          <h3 className="mt-4 text-sm font-semibold">
            Sotto l'utile{" "}
            <span className="font-normal text-muted-foreground">
              (non sono uscite dell'agenzia)
            </span>
          </h3>
          {voci
            .filter((v) => v.k in m.valori.sotto)
            .map((v) => (
              <Voce key={v.k} {...v} />
            ))}
        </>
      )}
    </div>
  );
};

export const ControlliMese = () => {
  const anno = useBloccoAnno();
  const saldi = useBlocchiSaldi();
  const { data, isPending, error } = useAndamento();
  const completi = (data?.mesi ?? []).filter((m) => !m.valori.parziale);
  const [scelto, setScelto] = useState<string | null>(null);

  if (isPending) return <Attesa />;
  if (error) return <ErroreCaricamento errore={error} />;
  if (!data || completi.length === 0)
    return (
      <div className="p-4 text-muted-foreground">
        Nessun dato: manca l'estratto conto della banca (si carica da Carica
        file).
      </div>
    );

  const idx = scelto
    ? completi.findIndex((m) => m.mese === scelto)
    : completi.length - 1;
  const m = completi[idx];
  const ultimi = completi.slice(-12);
  const info = data.info;
  const saldiMese = saldi.data?.mesi.find((x) => x.mese === m.mese)?.v;
  const pnaMese = Object.entries(m.valori.entrate)
    .filter(([k]) => k.startsWith("Partite non assicurative"))
    .reduce((s, [, v]) => s + v, 0);

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Controlli del mese e correzioni delle voci. I numeri principali sono
          nelle pagine Agenzia e Soldi.
        </p>
        <label className="text-sm flex items-center gap-2">
          Mese
          <select
            className="rounded border bg-background px-2 py-1"
            value={m.mese}
            onChange={(e) => setScelto(e.target.value)}
          >
            {[...completi].reverse().map((x) => (
              <option key={x.mese} value={x.mese}>
                {nomeMese(x.mese)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {data.modello && (
        <p className="text-sm rounded border border-amber-300 bg-amber-50 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/40">
          {data.modello.nota}
        </p>
      )}
      <Sezione
        id="andamento.voci"
        titolo="Voci del mese e correzioni"
        riassunto={`${nomeMese(m.mese)}: uscite ${euro(-m.valori.tot_uscite)}`}
      >
        <VociMese m={m} />
        {data.modello && m.valori.movimenti && (
          <CorreggiVoce movimenti={m.valori.movimenti} info={data.modello} />
        )}
      </Sezione>
      <Sezione
        id="andamento.estratti-tasse"
        titolo="Da classificare e cose da chiarire"
        riassunto={
          data.modello && data.modello.cosa_manca.length > 0
            ? `${data.modello.cosa_manca.length} cose che mancano`
            : undefined
        }
      >
        {data.modello && <DaClassificare info={data.modello} />}
        {data.modello && <CosaManca voci={data.modello.cosa_manca} />}
        {data.modello && data.modello.spese_premi.length > 0 && (
          <SpesePremi
            spese={data.modello.spese_premi}
            voci={data.modello.voci_tendina ?? []}
            applicate={data.modello.correzioni_applicate ?? []}
          />
        )}
        {info && (
          <div className="rounded-lg border bg-card p-4 text-sm">
            <h2 className="text-base font-semibold mb-2">
              Cosa resta da chiarire
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              {info.da_chiarire.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {!data.modello && info.da_classificare.length > 0 && (
              <>
                <div className="mt-3 font-medium">
                  Uscite che l'agente non sa ancora dove mettere
                </div>
                <ul className="mt-1 text-muted-foreground">
                  {info.da_classificare.map((r, i) => (
                    <li
                      key={i}
                      className="flex justify-between gap-3 tabular-nums border-t py-1"
                    >
                      <span>
                        {r.data} {r.chi}
                      </span>
                      <span>{euro(r.importo, 2)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </Sezione>
      <Sezione
        id="andamento.mese-virtuoso"
        titolo="Il mese è stato virtuoso?"
        riassunto={
          saldiMese
            ? `${nomeMese(m.mese)}: avanzo ${euro(saldiMese.avanzo)}`
            : undefined
        }
      >
        <MeseVirtuoso mese={m.mese} />
      </Sezione>
      <Sezione
        id="andamento.ponte"
        titolo="Dal conto in banca all'utile"
        riassunto={
          m.valori.ponte
            ? `rimasto sul ${nomi().conto_gest} ${euro(m.valori.ponte.rimasto_gest)}`
            : undefined
        }
      >
        {m.valori.ponte && (
          <PonteBanca p={m.valori.ponte} mese={nomeMese(m.mese)} />
        )}
      </Sezione>
      <Sezione
        id="andamento.flussi"
        titolo="Dove vanno i soldi"
        riassunto={
          saldiMese?.mv_girato
            ? `${nomeMese(m.mese)}: girato ${euro(saldiMese.mv_girato.valore)}`
            : undefined
        }
      >
        <Flussi mese={m.mese} />
      </Sezione>
      <Sezione
        id="andamento.pna"
        titolo="Partite non assicurative e ritenuta"
        riassunto={
          pnaMese !== 0
            ? `${nomeMese(m.mese)}: ${euro(pnaMese)}` +
              (m.valori.ritenuta != null
                ? `, ritenuta ${euro(m.valori.ritenuta)}`
                : "")
            : undefined
        }
      >
        <Pna mese={m.mese} />
      </Sezione>
      <Sezione
        id="andamento.utile-mesi"
        titolo="Utile per mese"
        riassunto={`ultimi ${ultimi.length} mesi`}
      >
        <GraficoUtile mesi={ultimi} />
      </Sezione>
      <Sezione
        id="andamento.mese-per-mese"
        titolo="Mese per mese"
        riassunto={`ultimi ${ultimi.length} mesi`}
      >
        <TabellaMesi mesi={ultimi} anno={anno.data?.a} />
      </Sezione>
    </div>
  );
};

export default ControlliMese;
