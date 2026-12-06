/**
 * Plan v5 block 12: "PDF della pagina" on the pages made only of numbers (Agenzia, Soldi, the Cruscotto details). The
 * page as it is now (open sections, chosen month) is copied onto the print sheet under the agency head: logo, title,
 * date of the data, who printed it. Parts marked data-no-stampa (buttons, pickers, "Indietro") stay off the paper.
 * Same permission as Esporta: owner and partners.
 */
import { Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { usePermessoEsporta } from "./esportaPermesso";
import { useStampaQuandoPronto } from "./stampa";
import { TestaStampa } from "./TestaStampa";

interface Props {
  titolo: string;
  datiAl?: string;
  filtri?: string;
}

/** The page around the button: the nearest [data-pagina], else the main area. */
const paginaDi = (el: HTMLElement): HTMLElement | null =>
  el.closest<HTMLElement>("[data-pagina]") ??
  document.getElementById("main-content");

const copiaPerCarta = (radice: HTMLElement): HTMLElement => {
  const copia = radice.cloneNode(true) as HTMLElement;
  copia
    .querySelectorAll("[data-no-stampa], dialog, [role='menu']")
    .forEach((e) => e.remove());
  // the copy is only for paper: no duplicate ids for the screen readers, no focus inside
  copia.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
  copia.setAttribute("aria-hidden", "true");
  return copia;
};

export const StampaPagina = ({ titolo, datiAl, filtri }: Props) => {
  const { attivo, chi } = usePermessoEsporta();
  const bottone = useRef<HTMLButtonElement>(null);
  const [copia, setCopia] = useState<HTMLElement | null>(null);
  if (!attivo) return null;
  return (
    <>
      <button
        ref={bottone}
        type="button"
        data-no-stampa
        onClick={() => {
          const radice = bottone.current && paginaDi(bottone.current);
          if (radice) setCopia(copiaPerCarta(radice));
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-pa-blu/40 bg-white px-3 py-1 text-xs font-semibold text-pa-blu hover:bg-pa-blu-chiaro print:hidden sm:text-sm"
      >
        <Printer className="size-4" aria-hidden />
        PDF della pagina
      </button>
      {copia && (
        <FoglioPagina
          copia={copia}
          titolo={titolo}
          datiAl={datiAl}
          filtri={filtri}
          chi={chi}
          onFine={() => setCopia(null)}
        />
      )}
    </>
  );
};

const FoglioPagina = ({
  copia,
  titolo,
  datiAl,
  filtri,
  chi,
  onFine,
}: Props & { copia: HTMLElement; chi: string; onFine: () => void }) => {
  const dentro = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = dentro.current;
    if (!box) return;
    box.appendChild(copia);
    return () => {
      copia.remove();
    };
  }, [copia]);
  const stampa = useStampaQuandoPronto(onFine);
  return createPortal(
    <div className="foglio-stampa foglio-pagina" data-testid="foglio-pagina">
      <TestaStampa
        titolo={titolo}
        filtri={filtri}
        datiAl={datiAl}
        chi={chi}
        onLogo={stampa}
      />
      <div ref={dentro} />
    </div>,
    document.body,
  );
};
