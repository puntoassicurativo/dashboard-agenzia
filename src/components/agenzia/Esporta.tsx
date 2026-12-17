/**
 * Plan v5 block 12 (05/12/2026): the Esporta button, one piece for every list (also the future ones). Three choices:
 * PDF da stampare (the browser's print with the agency sheet: logo, title, filters, date of the data, who printed it,
 * page number), Excel (a CSV that Excel opens, same rows, same order, same filters) and, where the device can share,
 * Condividi (WhatsApp or mail from the phone). The rows come from the list's data or are read from the table on the
 * page at the moment of the click. Only for the owner and the partners (esportaPermesso).
 */
import { Download, FileSpreadsheet, FileText, Share2 } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import {
  colonneNumeriche,
  csvDa,
  datiDaTabella,
  type DatiEsporta,
  nomeFile,
  testoCella,
  testoDa,
} from "./esportaDati";
import { usePermessoEsporta } from "./esportaPermesso";
import { isRiservato } from "./riservato";
import { useStampaQuandoPronto } from "./stampa";
import { TestaStampa } from "./TestaStampa";

export interface EsportaProps {
  titolo: string;
  /** filters in use, in words; on the printed page under the title */
  filtri?: string;
  /** date of the data ("04/12/2026"), on the printed page */
  datiAl?: string;
  /** the list's data (already sorted and filtered as shown) ... */
  elenco?: Omit<DatiEsporta, "titolo" | "filtri">;
  /** ... or the box holding the table on the page: its first table is read at the click */
  tabella?: RefObject<HTMLElement | null>;
  className?: string;
}

const raccogli = (p: EsportaProps): DatiEsporta | null => {
  if (p.elenco) return { ...p.elenco, titolo: p.titolo, filtri: p.filtri };
  const t = p.tabella?.current?.querySelector("table");
  if (!t) return null;
  return { ...datiDaTabella(t), titolo: p.titolo, filtri: p.filtri };
};

const puoCondividere = (): boolean =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";

const scarica = (testo: string, nome: string) => {
  const url = URL.createObjectURL(
    new Blob([testo], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

/** The phone's share sheet: the CSV file when the phone can share files, otherwise the list as text. */
const condividi = async (d: DatiEsporta): Promise<void> => {
  const nome = nomeFile(d.titolo, "csv", new Date());
  const file = new File([csvDa(d)], nome, { type: "text/csv" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: d.titolo, text: d.titolo });
  } else {
    await navigator.share({ title: d.titolo, text: testoDa(d) });
  }
};

const VOCE =
  "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-pa-blu-chiaro focus-visible:outline-2 focus-visible:outline-pa-blu";

export const Esporta = (p: EsportaProps) => {
  const { attivo, chi } = usePermessoEsporta();
  const [aperto, setAperto] = useState(false);
  const [foglio, setFoglio] = useState<DatiEsporta | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aperto) return;
    const fuori = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node))
        setAperto(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAperto(false);
    };
    document.addEventListener("mousedown", fuori);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuori);
      document.removeEventListener("keydown", esc);
    };
  }, [aperto]);

  // presentation mode: an export would carry the real figures and names out of the masked page
  if (!attivo || isRiservato()) return null;

  const fai = (cosa: "pdf" | "csv" | "condividi") => {
    setAperto(false);
    setErrore(null);
    const d = raccogli(p);
    if (!d) {
      setErrore("Elenco vuoto, niente da esportare.");
      return;
    }
    if (cosa === "pdf") setFoglio(d);
    else if (cosa === "csv")
      scarica(csvDa(d), nomeFile(d.titolo, "csv", new Date()));
    else
      condividi(d).catch((e: unknown) => {
        // the user closed the share sheet: nothing to say
        if (e instanceof Error && e.name === "AbortError") return;
        setErrore("Condivisione non riuscita: usa Excel e allega il file.");
      });
  };

  return (
    <div
      ref={box}
      className={cn("relative inline-block print:hidden", p.className)}
      data-no-stampa
      data-esporta
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={aperto}
        onClick={() => setAperto((a) => !a)}
        className="inline-flex items-center gap-1.5 rounded-full border border-pa-blu bg-pa-blu px-3 py-1 text-xs font-semibold text-white hover:bg-pa-blu/90 sm:text-sm"
      >
        <Download className="size-4" aria-hidden />
        Esporta
      </button>
      {aperto && (
        <div
          role="menu"
          aria-label={`Esporta ${p.titolo}`}
          className="absolute right-0 top-full z-50 mt-1 w-64 rounded-xl bg-white p-1.5 text-foreground shadow-lg ring-1 ring-black/5"
        >
          <button
            type="button"
            role="menuitem"
            className={VOCE}
            onClick={() => fai("pdf")}
          >
            <FileText className="size-4 text-pa-blu" aria-hidden />
            PDF da stampare
          </button>
          <button
            type="button"
            role="menuitem"
            className={VOCE}
            onClick={() => fai("csv")}
          >
            <FileSpreadsheet className="size-4 text-pa-blu" aria-hidden />
            Excel
          </button>
          {puoCondividere() && (
            <button
              type="button"
              role="menuitem"
              className={VOCE}
              onClick={() => fai("condividi")}
            >
              <Share2 className="size-4 text-pa-blu" aria-hidden />
              Condividi su WhatsApp o mail
            </button>
          )}
        </div>
      )}
      {errore && (
        <p role="status" className="mt-1 text-xs text-muted-foreground">
          {errore}
        </p>
      )}
      {foglio && (
        <FoglioStampa
          dati={foglio}
          chi={chi}
          datiAl={p.datiAl}
          onFine={() => setFoglio(null)}
        />
      )}
    </div>
  );
};

/** More columns than this: landscape sheet (index.css, @page largo). */
const COLONNE_VERTICALE = 6;

/** The printed list: outside the app (portal on body), the only thing on paper while html has "stampa-foglio". */
const FoglioStampa = ({
  dati,
  chi,
  datiAl,
  onFine,
}: {
  dati: DatiEsporta;
  chi: string;
  datiAl?: string;
  onFine: () => void;
}) => {
  const stampa = useStampaQuandoPronto(onFine);
  const numeri = colonneNumeriche(dati);
  const destra = (j: number) => (numeri[j] ? "a-destra" : undefined);
  return createPortal(
    <div
      className={`foglio-stampa${dati.colonne.length > COLONNE_VERTICALE ? " foglio-largo" : ""}`}
      data-testid="foglio-stampa"
    >
      <TestaStampa
        titolo={dati.titolo}
        filtri={dati.filtri}
        datiAl={datiAl}
        chi={chi}
        onLogo={stampa}
      />
      <p className="foglio-unita">{dati.unita ?? "Importi in euro."}</p>
      <table>
        <thead>
          <tr>
            {dati.colonne.map((c, j) => (
              <th key={j} className={destra(j)}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dati.righe.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={destra(j)}>
                  {testoCella(c)}
                </td>
              ))}
            </tr>
          ))}
          {/* the total once, after the last row (a tfoot would be repeated at the foot of every page) */}
          {dati.totale && (
            <tr className="riga-totale">
              {dati.totale.map((c, j) => (
                <td key={j} className={destra(j)}>
                  {testoCella(c)}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
      {dati.nota && <p className="foglio-unita">{dati.nota}</p>}
    </div>,
    document.body,
  );
};
