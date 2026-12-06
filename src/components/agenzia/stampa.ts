/**
 * Plan v5 block 12: printing a sheet (a list, or the whole page). While html has "stampa-foglio" only the sheet goes on
 * paper (index.css). Print once the logo is drawn, or after a short wait if it never loads; tidy up after printing.
 */
import { useEffect, useRef } from "react";

const ATTESA_LOGO_MS = 800;

export const useStampaQuandoPronto = (onFine: () => void): (() => void) => {
  const stampato = useRef(false);
  const fine = useRef(onFine);
  useEffect(() => {
    fine.current = onFine;
  }, [onFine]);
  const stampa = useRef(() => {
    if (stampato.current) return;
    stampato.current = true;
    window.print();
  });
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add("stampa-foglio");
    const dopo = () => fine.current();
    window.addEventListener("afterprint", dopo);
    const t = window.setTimeout(stampa.current, ATTESA_LOGO_MS);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", dopo);
      html.classList.remove("stampa-foglio");
    };
  }, []);
  return stampa.current;
};
