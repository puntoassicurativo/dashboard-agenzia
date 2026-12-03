/**
 * Simula tasse, rebuilt (general plan of 02-03/12/2026, phase 2, preview approved by the owner). One question, the
 * partner's: "if I spend this money, how much tax do we save and what does it really cost?". The answer stays big at the
 * top (on the phone in a bar fixed at the bottom) and changes while typing. The expenses start from the expected costs of
 * the Soldi page; a new one can be saved among them. The partners' share is 50/50 (no field); the flat-rate parameters
 * sit in "Impostazioni", closed. Same formula as Soldi (simula.ts, tasse.ts): nothing is saved unless asked.
 */
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { euro } from "./formato";
import { nomi } from "./nomi";
import { type Spiegazione, Spiegato } from "./Spiega";
import {
  type Colonna,
  FORFETTARIO_DI_DEFAULT,
  simula,
  type Simulazione,
} from "./simula";
import { parseAmount } from "./tasse";
import { useSalvaCosto } from "./useCostiPrevisti";
import type { DatiSoldi } from "./useSoldi";

/** A piece is a flat-rate invoice when its name has one of the words of the run (nomi.tsx, "forfettari"). */
export const daForfettario = (voce: string): boolean => {
  const v = voce.toLowerCase();
  return nomi().forfettari.some((w) => w && v.includes(w.toLowerCase()));
};

// check of 03/12/2026: the cents are kept (Math.round made Simula start from a profit up to 0,50 euro away from Soldi)
const testoImporto = (v: number | null | undefined): string =>
  v == null
    ? ""
    : v.toLocaleString("it-IT", {
        useGrouping: "always",
        maximumFractionDigits: 2,
      } as unknown as Intl.NumberFormatOptions);

const intero = (v: number): string => euro(v, 0);

interface PezzoTesto {
  id: number;
  label: string;
  amount: string;
  flatRate: boolean;
  /** already among the expected costs (no "save" button) */
  previsto: boolean;
  /** the flat-rate box was ticked or unticked by hand: renaming no longer changes it */
  manuale?: boolean;
}

let prossimo = 1;
const pezzo = (
  label: string,
  amount: number | null,
  flatRate: boolean,
  previsto: boolean,
): PezzoTesto => ({
  id: prossimo++,
  label,
  amount: testoImporto(amount),
  flatRate,
  previsto,
});

type RigaTabella = [string, (c: Colonna) => number, string, Calcolo?];
/** the lines of the calculation of one cell (check of 03/12/2026: the tooltip only repeated the value) */
type Calcolo = (c: Colonna, x: ContestoCella) => Spiegazione["calcolo"];
interface ContestoCella {
  partenza: number;
  spese: number;
  irapInPiu: number;
  aliqIrap: number;
}

const calcoloSocio =
  (i: 0 | 1): Calcolo =>
  (c) => [
    { voce: "Metà dell'utile fiscale", valore: c.tasse.share },
    { voce: "INPS commercianti", valore: c.tasse.inps },
    { voce: "IRPEF", valore: c.tasse.irpef, segno: "+" },
    { voce: "Addizionali", valore: c.tasse.surtax, segno: "+" },
    {
      voce: "Tasse",
      valore: i === 0 ? c.tasse.firstPartner : c.tasse.secondPartner,
      segno: "=",
    },
  ];

const righe = (): RigaTabella[] => [
  [
    "Utile fiscale",
    (c) => c.utile,
    "L'utile previsto a dicembre, meno le spese.",
    (c, x) => [
      { voce: "Utile di partenza", valore: x.partenza },
      {
        voce: "Spese",
        valore: Math.round((x.partenza - c.utile) * 100) / 100,
        segno: "-",
      },
      { voce: "Utile fiscale", valore: c.utile, segno: "=" },
    ],
  ],
  [
    `Tasse di ${nomi().soci[0]}`,
    (c) => c.tasse.firstPartner,
    "INPS, IRPEF e addizionali sulla metà dell'utile.",
    calcoloSocio(0),
  ],
  [
    `Tasse di ${nomi().soci[1]}`,
    (c) => c.tasse.secondPartner,
    "INPS, IRPEF e addizionali sulla metà dell'utile.",
    calcoloSocio(1),
  ],
  [
    "IRAP",
    (c) => c.tasse.irap,
    "Imposta regionale della società: sull'utile fiscale più gli interessi e oneri dei mutui, che l'IRAP non deduce.",
    (c, x) => [
      { voce: "Utile fiscale", valore: c.utile },
      ...(x.irapInPiu
        ? [
            {
              voce: "interessi e oneri dei mutui",
              valore: x.irapInPiu,
              segno: "+" as const,
            },
          ]
        : []),
      {
        voce: "aliquota",
        valore: `${String(x.aliqIrap * 100).replace(".", ",")}%`,
        segno: "x",
      },
      { voce: "IRAP", valore: c.tasse.irap, segno: "=" },
    ],
  ],
  [
    "Tasse del forfettario",
    (c) => c.forfettario,
    "Imposta e INPS di chi fattura alla società in regime forfettario, sulla sua fattura: INPS sul reddito (la fattura per il coefficiente), imposta sul reddito meno l'INPS. Coefficiente, imposta e INPS stanno in Impostazioni.",
  ],
  [
    "Tutti insieme",
    (c) => c.tutti,
    "Soci, IRAP e forfettario: le tasse di tutti su questi soldi (i contributi INPS contano come tasse).",
    (c) => [
      { voce: "Tasse dei soci e IRAP", valore: c.tasse.total },
      { voce: "Tasse del forfettario", valore: c.forfettario, segno: "+" },
      { voce: "Tutti insieme", valore: c.tutti, segno: "=" },
    ],
  ],
];

const spiegaCella = (
  nome: string,
  cosa: string,
  colonna: string,
  valore: number,
  calcolo?: Spiegazione["calcolo"],
): Spiegazione => ({
  titolo: `${nome}, ${colonna.toLowerCase()}`,
  cosa,
  calcolo: calcolo ?? [{ voce: nome, valore, segno: "=" }],
  fonte:
    "stessa formula e stesse aliquote della pagina Soldi (giro del mattino)",
});

const spiegaSpese = (s: Simulazione): Spiegazione => ({
  titolo: "Le spese provate",
  cosa: "La somma delle spese scritte qui sotto (solo quelle con un importo).",
  calcolo: [
    ...s.perVoce.map((v) => ({
      voce: v.label || "senza nome",
      valore: v.amount,
      segno: "+" as const,
    })),
    { voce: "Spese", valore: s.spese, segno: "=" },
  ],
  fonte: "le spese della pagina, partite dai costi previsti",
});

/** saving written for people: "scendono di 1.000" or, when the taxes go up, "salgono di 1.000" (never "--1.000") */
const scendono = (s: Simulazione): boolean => s.risparmio >= 0;
const assoluto = (v: number): number => Math.abs(v);

const spiegaRisparmio = (s: Simulazione): Spiegazione => ({
  titolo: "Quante tasse risparmiamo",
  cosa: "Le tasse di tutti senza le spese meno quelle con le spese. Tolte anche le tasse di chi fattura in forfettario.",
  calcolo: [
    { voce: "Tasse di tutti senza le spese", valore: s.senza.tutti },
    { voce: "Tasse di tutti con le spese", valore: s.con.tutti, segno: "-" },
    { voce: "Risparmio", valore: s.risparmio, segno: "=" },
  ],
  fonte: "stessa formula della pagina Soldi",
});

const spiegaCosto = (s: Simulazione): Spiegazione => ({
  titolo: "Quanto costa davvero la spesa",
  cosa: "Quello che si spende meno le tasse che si risparmiano.",
  calcolo: [
    { voce: "Spese", valore: s.spese },
    { voce: "Tasse risparmiate", valore: s.risparmio, segno: "-" },
    { voce: "Costo vero", valore: s.costoVero, segno: "=" },
  ],
  fonte: "stessa formula della pagina Soldi",
});

const Risultato = ({ s }: { s: Simulazione }) => (
  <div className="rounded-2xl border-2 border-pa-blu bg-pa-blu-chiaro p-4">
    <div className="text-sm text-pa-blu">
      {s.spese > 0
        ? `Con queste spese le tasse di tutti ${scendono(s) ? "scendono" : "salgono"} di`
        : "Scrivi una spesa qui sotto per vedere quanto si risparmia"}
    </div>
    {s.spese > 0 && (
      <>
        <div className="text-4xl font-bold tabular-nums text-pa-blu sm:text-5xl">
          <Spiegato spiega={spiegaRisparmio(s)}>
            {intero(assoluto(s.risparmio))}
          </Spiegato>
        </div>
        <div className="mt-1 text-sm">
          spendi <Spiegato spiega={spiegaSpese(s)}>{intero(s.spese)}</Spiegato>,
          le tasse {scendono(s) ? "calano" : "salgono"} di{" "}
          <Spiegato spiega={spiegaRisparmio(s)}>
            {intero(assoluto(s.risparmio))}
          </Spiegato>
          : la spesa costa davvero{" "}
          <Spiegato spiega={spiegaCosto(s)}>{intero(s.costoVero)}</Spiegato>
        </div>
      </>
    )}
  </div>
);

/** home-screen app on iPhone: the phone bar is 15px taller there (same test as MobileNavigation.tsx) */
const barraIos =
  typeof window !== "undefined" &&
  window.matchMedia?.("(display-mode: standalone)").matches &&
  /iPad|iPod|iPhone/.test(window.navigator.userAgent);

export const SimulaTasse = ({ d }: { d: DatiSoldi }) => {
  const [altroUtile, setAltroUtile] = useState(false);
  const [utileText, setUtileText] = useState(
    testoImporto(d.r.utileSenzaPrevisti),
  );
  const [pezzi, setPezzi] = useState<PezzoTesto[]>(() =>
    d.r.voci
      .filter((v) => v.resta > 0)
      .map((v) =>
        pezzo(v.riga.voce, v.resta, daForfettario(v.riga.voce), true),
      ),
  );
  const [coeff, setCoeff] = useState(
    String(FORFETTARIO_DI_DEFAULT.coefficient),
  );
  const [imposta, setImposta] = useState(String(FORFETTARIO_DI_DEFAULT.tax));
  const [inps, setInps] = useState(String(FORFETTARIO_DI_DEFAULT.inps));
  const salva = useSalvaCosto();
  const [salvato, setSalvato] = useState<number[]>([]);

  const utile = altroUtile ? parseAmount(utileText) : d.r.utileSenzaPrevisti;
  const importi = pezzi.map((p) =>
    p.amount.trim() === "" ? 0 : parseAmount(p.amount),
  );
  const f = {
    coefficient: parseAmount(coeff),
    tax: parseAmount(imposta),
    inps: parseAmount(inps),
  };
  const errori = [
    utile == null && "Scrivi l'utile di partenza in euro, per esempio 250.000.",
    importi.some((x) => x == null) &&
      "Gli importi delle spese vanno scritti in euro, per esempio 30.000.",
    (f.coefficient == null || f.tax == null || f.inps == null) &&
      "Le impostazioni del forfettario vanno scritte in percentuale.",
  ].filter(Boolean) as string[];
  const s =
    errori.length === 0
      ? simula(
          utile!,
          pezzi.map((p, i) => ({
            label: p.label,
            amount: importi[i]!,
            flatRate: p.flatRate,
          })),
          d.parametri,
          d.irapInPiu,
          {
            ritenute: d.r.ritenute,
            inpsPagati: d.r.inpsPagati,
            accontiIrap: d.r.accontiIrap,
          },
          { coefficient: f.coefficient!, tax: f.tax!, inps: f.inps! },
        )
      : null;
  // functional updates (check of 03/12/2026): a save that ends later must not bring back the pieces of before
  const cambia = (id: number, campo: Partial<PezzoTesto>) =>
    setPezzi((ps) => ps.map((p) => (p.id === id ? { ...p, ...campo } : p)));

  return (
    <div className="flex flex-col gap-4 pb-16 md:pb-0">
      {s && <Risultato s={s} />}

      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-pa-blu">
          Parti da
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {altroUtile ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor="sim-utile">Utile di partenza (euro)</Label>
              <Input
                id="sim-utile"
                inputMode="decimal"
                value={utileText}
                onChange={(e) => setUtileText(e.target.value)}
                className="w-44"
              />
            </div>
          ) : (
            <span>
              Utile previsto senza le spese:{" "}
              <strong className="tabular-nums">
                <Spiegato
                  spiega={{
                    titolo: "Utile previsto senza le spese",
                    cosa: "L'utile fiscale previsto a dicembre prima dei costi previsti: è il punto di partenza, le spese qui sotto lo abbassano.",
                    calcolo: [
                      {
                        voce: "Utile previsto a dicembre con i costi previsti",
                        valore: d.r.utile,
                      },
                      {
                        voce: "Costi previsti ancora da pagare",
                        valore: d.r.totaleResta,
                        segno: "+",
                      },
                      {
                        voce: "Utile previsto senza le spese",
                        valore: d.r.utileSenzaPrevisti,
                        segno: "=",
                      },
                    ],
                    fonte:
                      "riga fiscale del giro del mattino (proiezione dei mesi chiusi) e tabella dei costi previsti",
                  }}
                >
                  {intero(d.r.utileSenzaPrevisti)}
                </Spiegato>
              </strong>
            </span>
          )}
          <button
            type="button"
            className="rounded border px-2 py-1 hover:bg-muted"
            onClick={() => {
              setAltroUtile(!altroUtile);
              setUtileText(testoImporto(d.r.utileSenzaPrevisti));
            }}
          >
            {altroUtile ? "Torna all'utile previsto" : "Un altro utile"}
          </button>
        </div>

        <div className="mt-2 text-xs font-bold uppercase tracking-wider text-pa-blu">
          Le spese da provare
        </div>
        <ul className="flex flex-col gap-2">
          {pezzi.map((p) => (
            <li
              key={p.id}
              className="grid grid-cols-[1fr_8rem] items-end gap-2 sm:grid-cols-[2fr_10rem_auto_auto]"
            >
              <div className="flex flex-col gap-1">
                <Label htmlFor={`voce-${p.id}`} className="sr-only">
                  Spesa
                </Label>
                <Input
                  id={`voce-${p.id}`}
                  value={p.label}
                  placeholder="Che spesa"
                  onChange={(e) =>
                    cambia(p.id, {
                      label: e.target.value,
                      flatRate:
                        p.previsto || p.manuale
                          ? p.flatRate
                          : daForfettario(e.target.value),
                    })
                  }
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`importo-${p.id}`} className="sr-only">
                  Importo
                </Label>
                <Input
                  id={`importo-${p.id}`}
                  inputMode="decimal"
                  className="text-right tabular-nums"
                  value={p.amount}
                  onChange={(e) => cambia(p.id, { amount: e.target.value })}
                />
              </div>
              <label className="col-span-2 flex items-center gap-2 text-xs sm:col-span-1 sm:pb-2">
                <input
                  type="checkbox"
                  checked={p.flatRate}
                  onChange={(e) =>
                    cambia(p.id, { flatRate: e.target.checked, manuale: true })
                  }
                />
                fattura di un forfettario
              </label>
              <div className="col-span-2 flex gap-2 text-xs sm:col-span-1 sm:pb-1">
                {!p.previsto &&
                  p.label.trim() &&
                  (importi[pezzi.indexOf(p)] ?? 0) > 0 && (
                    <button
                      type="button"
                      className="rounded border border-pa-blu px-2 py-1 text-pa-blu hover:bg-pa-blu-chiaro disabled:opacity-50"
                      disabled={salva.isPending || salvato.includes(p.id)}
                      onClick={() =>
                        salva.mutate(
                          {
                            anno: d.anno,
                            voce: p.label.trim(),
                            importo: importi[pezzi.indexOf(p)]!,
                            mese: null,
                            cerca: null,
                            pagato_a_mano: null,
                            nota: "aggiunto da Simula tasse",
                          },
                          {
                            onSuccess: () => {
                              setSalvato((v) => [...v, p.id]);
                              cambia(p.id, { previsto: true });
                            },
                          },
                        )
                      }
                    >
                      {salvato.includes(p.id)
                        ? "Salvato"
                        : "Salva fra i costi previsti"}
                    </button>
                  )}
                <button
                  type="button"
                  className="rounded border px-2 py-1 hover:bg-muted"
                  onClick={() =>
                    setPezzi((ps) => ps.filter((x) => x.id !== p.id))
                  }
                >
                  Togli
                </button>
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="self-start rounded border px-3 py-1 text-sm font-medium hover:bg-muted"
          onClick={() => setPezzi([...pezzi, pezzo("", null, false, false)])}
        >
          + Aggiungi una spesa
        </button>
        {salva.isError && (
          <p role="alert" className="text-sm text-destructive">
            Non salvato: {String((salva.error as Error).message)}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Le spese partono dai costi previsti della pagina Soldi. Qui si prova
          senza salvare niente. La quota dei soci è a metà.
        </p>
        {errori.length > 0 && (
          <ul className="text-sm text-destructive">
            {errori.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </section>

      {s && (
        <section className="overflow-x-auto rounded-2xl border bg-card p-4">
          <table className="w-full text-sm tabular-nums sm:text-base">
            <thead>
              <tr className="text-muted-foreground">
                <th />
                <th className="py-1 pl-2 text-right font-medium">
                  Senza spese
                </th>
                <th className="py-1 pl-2 text-right font-medium">
                  Con le spese
                </th>
                <th className="py-1 pl-2 text-right font-medium">Differenza</th>
              </tr>
            </thead>
            <tbody>
              {righe().map(([nome, valore, cosa, calcolo]) => {
                const a = valore(s.senza);
                const b = valore(s.con);
                const x = {
                  partenza: utile ?? 0,
                  spese: s.spese,
                  irapInPiu: d.parametri.nuove ? d.irapInPiu : 0,
                  aliqIrap: d.parametri.aliq_irap,
                };
                const diff = Math.round((b - a) * 100) / 100;
                const forte = nome === "Tutti insieme";
                return (
                  <tr
                    key={nome}
                    className={`border-t ${forte ? "font-semibold" : ""}`}
                  >
                    <td className="py-1.5 pr-2">{nome}</td>
                    <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                      <Spiegato
                        spiega={spiegaCella(
                          nome,
                          cosa,
                          "Senza spese",
                          a,
                          calcolo?.(s.senza, x),
                        )}
                      >
                        {intero(a)}
                      </Spiegato>
                    </td>
                    <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                      <Spiegato
                        spiega={spiegaCella(
                          nome,
                          cosa,
                          "Con le spese",
                          b,
                          calcolo?.(s.con, x),
                        )}
                      >
                        {intero(b)}
                      </Spiegato>
                    </td>
                    <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                      <Spiegato
                        spiega={{
                          titolo: `${nome}, differenza`,
                          cosa: "Con le spese meno senza spese.",
                          calcolo: [
                            { voce: "Con le spese", valore: b },
                            { voce: "Senza spese", valore: a, segno: "-" },
                            { voce: "Differenza", valore: diff, segno: "=" },
                          ],
                          fonte: "stessa formula della pagina Soldi",
                        }}
                      >
                        {diff > 0 ? "+" : ""}
                        {intero(diff)}
                      </Spiegato>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {s.perVoce.length > 0 && (
            <p className="mt-3 text-sm">
              Ogni voce da sola:{" "}
              {s.perVoce.map((v, i) => (
                <span key={`${v.label}-${i}`}>
                  {i > 0 && ", "}
                  {v.label || "senza nome"} fa risparmiare{" "}
                  <Spiegato
                    spiega={{
                      titolo: `${v.label || "Spesa"} da sola`,
                      cosa: "Le tasse di tutti senza nessuna spesa meno quelle con questa spesa soltanto (tolte le tasse del forfettario, se lo è).",
                      calcolo: [
                        { voce: "Spesa", valore: v.amount },
                        {
                          voce: "Tasse risparmiate",
                          valore: v.risparmio,
                          segno: "=",
                        },
                      ],
                      fonte: "stessa formula della pagina Soldi",
                    }}
                  >
                    {intero(v.risparmio)}
                  </Spiegato>
                </span>
              ))}
              . Oggi ogni 1.000 euro di costi in più fanno circa{" "}
              <Spiegato
                spiega={{
                  titolo: "Ogni 1.000 euro di costi in più",
                  cosa: "Le tasse dei soci e l'IRAP con le spese meno quelle con 1.000 euro di costi in più: quanto vale ogni mille euro spesi oggi.",
                  calcolo: [
                    { voce: "Tasse con le spese", valore: s.con.tasse.total },
                    {
                      voce: "Tasse con 1.000 euro in più di costi",
                      valore:
                        Math.round((s.con.tasse.total - s.ogniMille) * 100) /
                        100,
                      segno: "-",
                    },
                    { voce: "Tasse in meno", valore: s.ogniMille, segno: "=" },
                  ],
                  fonte: "stessa formula della pagina Soldi",
                }}
              >
                {intero(s.ogniMille)}
              </Spiegato>{" "}
              di tasse in meno.
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            Con queste spese resta da pagare{" "}
            <Spiegato
              spiega={{
                titolo: "Resta da pagare con queste spese",
                cosa: "Le tasse dei soci e l'IRAP con le spese, meno quello che è già stato versato: lo stesso calcolo della pagina Soldi.",
                calcolo: [
                  { voce: "Tasse con le spese", valore: s.con.tasse.total },
                  {
                    voce: "Ritenute già trattenute",
                    valore: d.r.ritenute,
                    segno: "-",
                  },
                  {
                    voce: "INPS fissi già pagati",
                    valore: d.r.inpsPagati,
                    segno: "-",
                  },
                  ...(d.r.accontiIrap
                    ? [
                        {
                          voce: "Acconti IRAP già pagati (F24)",
                          valore: d.r.accontiIrap,
                          segno: "-" as const,
                        },
                      ]
                    : []),
                  {
                    voce: "Resta da pagare",
                    valore: s.restaDaPagare,
                    segno: "=",
                  },
                ],
                fonte:
                  "riga tasse del giro del mattino; stessa formula della pagina Soldi",
              }}
            >
              {intero(s.restaDaPagare)}
            </Spiegato>
            , tolto quello che è già pagato (ritenute, INPS fissi
            {d.r.accontiIrap ? ", acconti IRAP" : ""}): con i costi previsti è
            la stessa cifra della pagina Soldi.
          </p>
        </section>
      )}

      <details className="rounded-2xl border bg-card p-4 text-sm">
        <summary className="cursor-pointer font-medium">Impostazioni</summary>
        <p className="mt-2 text-muted-foreground">
          Forfettario come detto dai soci: imposta e INPS sul coefficiente della
          fattura, da verificare con lo studio.
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {(
            [
              ["sim-coeff", "Coefficiente (%)", coeff, setCoeff],
              ["sim-imposta", "Imposta sostitutiva (%)", imposta, setImposta],
              ["sim-inps", "INPS (%)", inps, setInps],
            ] as const
          ).map(([id, label, valore, set]) => (
            <div key={id} className="flex flex-col gap-1">
              <Label htmlFor={id}>{label}</Label>
              <Input
                id={id}
                inputMode="decimal"
                value={valore}
                onChange={(e) => set(e.target.value)}
              />
            </div>
          ))}
        </div>
      </details>

      {s && s.spese > 0 && (
        <div
          className="fixed inset-x-0 bottom-14 z-40 border-t bg-pa-blu px-4 py-2 text-sm text-white md:hidden"
          // the bottom bar of the phone is 15px taller in the home-screen app on iPhone (MobileNavigation.tsx)
          style={barraIos ? { bottom: "calc(3.5rem + 15px)" } : undefined}
        >
          Tasse di tutti{" "}
          <strong>
            <Spiegato spiega={spiegaRisparmio(s)}>
              {scendono(s) ? "-" : "+"}
              {intero(assoluto(s.risparmio))}
            </Spiegato>
          </strong>{" "}
          · la spesa costa{" "}
          <Spiegato spiega={spiegaCosto(s)}>{intero(s.costoVero)}</Spiegato>
        </div>
      )}
    </div>
  );
};
