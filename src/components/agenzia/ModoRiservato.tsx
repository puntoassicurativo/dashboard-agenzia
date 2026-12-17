/**
 * Eye button of the header (17/12/2026): presentation mode on and off. While it is on, the html element has the class
 * "riservato" (index.css blurs the lists and the input boxes) and a watcher rewrites every text of the page with the
 * amounts and the private names masked, also the texts drawn later (explanations, charts, pages opened afterwards).
 * Turning it off reloads the page, so every text comes back as the data has it.
 */
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import { nomi } from "./nomi";
import {
  impostaRiservato,
  isRiservato,
  mascheraTesto,
  paroleRiservate,
} from "./riservato";

const ATTRIBUTI = ["title", "aria-label", "placeholder"];

const maschera = (radice: Node): void => {
  const parole = paroleRiservate(nomi().riservate);
  const testo = (n: Node) => {
    const v = n.nodeValue ?? "";
    const m = mascheraTesto(v, parole);
    if (m !== v) n.nodeValue = m;
  };
  const attributi = (el: Element) => {
    for (const a of ATTRIBUTI) {
      const v = el.getAttribute(a);
      if (v == null) continue;
      const m = mascheraTesto(v, parole);
      if (m !== v) el.setAttribute(a, m);
    }
  };
  if (radice.nodeType === Node.TEXT_NODE) {
    testo(radice);
    return;
  }
  if (radice.nodeType !== Node.ELEMENT_NODE) return;
  const el = radice as Element;
  if (el.closest("script, style")) return;
  attributi(el);
  el.querySelectorAll(ATTRIBUTI.map((a) => `[${a}]`).join(",")).forEach(
    attributi,
  );
  const giro = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = giro.nextNode(); n; n = giro.nextNode()) {
    const p = n.parentElement;
    if (p && (p.tagName === "SCRIPT" || p.tagName === "STYLE")) continue;
    testo(n);
  }
};

/** Masks the page now and every change after, until the returned function stops it. */
export const avviaMaschera = (radice: HTMLElement): (() => void) => {
  // the private words can arrive after the page is drawn (pages kept by the app): when they change, mask it all again
  let parole = nomi().riservate;
  const tutto = () => {
    parole = nomi().riservate;
    maschera(radice);
  };
  tutto();
  const ogniTanto = window.setInterval(() => {
    if (nomi().riservate !== parole) tutto();
  }, 500);
  const osserva = new MutationObserver((cambi) => {
    if (nomi().riservate !== parole) {
      tutto();
      return;
    }
    for (const c of cambi) {
      if (c.type === "characterData") maschera(c.target);
      else if (c.type === "attributes") maschera(c.target);
      else c.addedNodes.forEach(maschera);
    }
  });
  osserva.observe(radice, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRIBUTI,
  });
  return () => {
    window.clearInterval(ogniTanto);
    osserva.disconnect();
  };
};

export const ModoRiservato = ({ className }: { className?: string }) => {
  const [acceso, setAcceso] = useState(isRiservato);

  useEffect(() => {
    if (!acceso) return;
    document.documentElement.classList.add("riservato");
    const ferma = avviaMaschera(document.body);
    return () => {
      ferma();
      document.documentElement.classList.remove("riservato");
    };
  }, [acceso]);

  const cambia = () => {
    if (acceso) {
      impostaRiservato(false);
      // the texts were rewritten on the page: reload to draw them again from the data
      window.location.reload();
      return;
    }
    impostaRiservato(true);
    setAcceso(true);
  };

  const testo = acceso
    ? "Dati nascosti: tocca per mostrarli"
    : "Nascondi cifre e nomi (per mostrare la dashboard ad altri)";
  return (
    <button
      type="button"
      onClick={cambia}
      aria-pressed={acceso}
      aria-label={testo}
      title={testo}
      className={cn(
        "relative inline-flex size-10 items-center justify-center rounded-full hover:bg-muted print:hidden",
        acceso ? "bg-pa-rosso text-white hover:bg-pa-rosso/90" : "text-pa-blu",
        className,
      )}
    >
      {acceso ? (
        <EyeOff className="size-5" aria-hidden />
      ) : (
        <Eye className="size-5" aria-hidden />
      )}
    </button>
  );
};
