/**
 * "Come si arriva alla rata" (improvement plan v5, block 7): the tax waterfall in place of the table "Le tasse
 * dell'anno". From the taxes of the year, minus what is already paid, to what leaves by the end of June; every bar
 * opens its calculation. Shown only when the morning run sends the waterfall (switch cascata_tasse.ACCESO).
 */
import type { CSSProperties } from "react";

import {
  type Barra,
  barreCascata,
  type Cascata,
  type TipoPasso,
} from "./cascata";
import { dataIt, euro, meseSolo } from "./formato";
import { nomi } from "./nomi";
import { Spiegato } from "./Spiega";
import { spiegaDaParteCascata, spiegaPasso } from "./spiegaCascata";
import { spiegaDaParte, spiegaIrap, spiegaSocio } from "./spiegaSoldi";
import type { DatiSoldi } from "./useSoldi";

const COLORE: Record<TipoPasso, string> = {
  totale: "var(--pa-blu)",
  giu: "#7cc35f",
  agg: "#e0a03a",
  fuori: "repeating-linear-gradient(45deg,#cbd5e1 0 4px,#eef2f7 4px 8px)",
};

const stile = (b: Barra, scala: number): CSSProperties => ({
  left: `${(b.da / scala) * 100}%`,
  width: `${(Math.max(b.a - b.da, 0) / scala) * 100}%`,
  background: COLORE[b.passo.tipo],
});

const LEGENDA: [TipoPasso, string][] = [
  ["giu", "già pagato"],
  ["fuori", "si paga da luglio"],
  ["agg", "si aggiunge, entro novembre"],
];

export const CascataTasse = ({ d }: { d: DatiSoldi }) => {
  const c: Cascata | null = d.r.cascata;
  const p = d.tasse.cascata?.parametri;
  if (!c || !p) return null;
  const barre = barreCascata(c.passi);
  const scala = Math.max(...barre.map((b) => b.a), 1);
  const soci = nomi().soci;
  const entro = d.tasse.saldo_entro;
  return (
    <section
      aria-label="Come si arriva alla rata"
      className="flex flex-col gap-2"
    >
      <h2 className="titolo-sezione">
        Come si arriva alla rata
        <span className="ml-2 font-normal normal-case tracking-normal text-muted-foreground">
          tasse {d.anno} sull'utile previsto, fino a novembre {d.anno + 1}
        </span>
      </h2>
      <div className="rounded-2xl border bg-card p-3 shadow-sm sm:p-4">
        <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground sm:text-sm">
          <span>
            {soci[0]}{" "}
            <Spiegato spiega={spiegaSocio(d.r, 0, d.parametri)}>
              {euro(d.r.tasse.firstPartner, 0)}
            </Spiegato>
          </span>
          <span>
            {soci[1]}{" "}
            <Spiegato spiega={spiegaSocio(d.r, 1, d.parametri)}>
              {euro(d.r.tasse.secondPartner, 0)}
            </Spiegato>
          </span>
          <span>
            IRAP{" "}
            <Spiegato spiega={spiegaIrap(d.r, d.parametri, d.irapInPiu)}>
              {euro(d.r.tasse.irap, 0)}
            </Spiegato>
          </span>
        </p>
        <div
          role="list"
          className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 text-xs sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] sm:text-sm"
        >
          {barre.map((b) => (
            <div key={b.passo.chiave} role="listitem" className="contents">
              <span
                className={
                  b.passo.tipo === "totale"
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                }
              >
                {b.passo.voce}
              </span>
              <span aria-hidden className="relative h-4 rounded bg-[#f3f6fa]">
                <span
                  className="absolute top-0 h-4 rounded"
                  style={stile(b, scala)}
                />
              </span>
              <span className="num text-right font-semibold whitespace-nowrap text-pa-blu">
                <Spiegato
                  spiega={spiegaPasso(b.passo.chiave, d.r, c, p, d.anno)}
                >
                  {b.passo.tipo === "totale"
                    ? euro(b.passo.valore, 0)
                    : `${b.passo.valore < 0 ? "−" : "+"}${euro(Math.abs(b.passo.valore), 0)}`}
                </Spiegato>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {LEGENDA.map(([t, nome]) => (
            <span key={t} className="inline-flex items-center gap-1">
              <span
                aria-hidden
                className="inline-block h-2.5 w-4 rounded-sm"
                style={{ background: COLORE[t] }}
              />
              {nome}
            </span>
          ))}
        </p>
        <p className="mt-2 text-sm">
          {euro(Math.max(c.esce_entro_novembre, 0), 0)} diviso {c.mesi}{" "}
          {c.mesi === 1 ? "mese" : "mesi"}:{" "}
          <Spiegato spiega={spiegaDaParteCascata(c, d.anno)}>
            <b>{euro(c.da_parte_al_mese, 0)}</b>
          </Spiegato>{" "}
          al mese fino a {meseSolo(entro.slice(0, 7))} {entro.slice(0, 4)}
          {d.r.forchetta ? (
            <>
              {" "}
              al centro,{" "}
              <Spiegato spiega={spiegaDaParte(d.r)}>
                <b>{euro(d.r.forchetta.daParteAlMese, 0)}</b>
              </Spiegato>{" "}
              sul lato alto della forchetta (la cifra in cima alla pagina).
            </>
          ) : (
            "."
          )}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          È una stima: acconti e INPS fissi dagli F24 letti il{" "}
          {dataIt(p.letto_il)}, il primo acconto {d.anno + 1} col metodo
          storico. La cifra vera la dà lo studio con la dichiarazione.
        </p>
      </div>
    </section>
  );
};
