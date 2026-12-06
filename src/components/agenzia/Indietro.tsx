/**
 * Plan v5 of 05/12/2026 (block 4): "‹ Indietro" at the top of every detail page, on the phone and on the computer. It goes
 * back to the page you came from (the site's own history: Soldi > Saldo del conto premi > Indietro = Soldi, not the
 * Cruscotto). Opened straight from a link, a bookmark or a new tab there is no page before it inside the site: it goes to
 * `poi`, the page the detail belongs to. It takes the place of the "‹ Torna a Soldi" / "‹ Cruscotto" links.
 */
import { useLocation, useNavigate } from "react-router";

/** State of a link that opens a menu page (Controlli) as the detail of another page: that page shows "‹ Indietro". */
export interface StatoIndietro {
  indietro: true;
}

/** Pure: true when the link that opened the page asked for "‹ Indietro" (StatoIndietro). */
export const chiedeIndietro = (stato: unknown): boolean =>
  !!stato &&
  typeof stato === "object" &&
  (stato as Partial<StatoIndietro>).indietro === true;

/** Pure: true when the site has a page before this one (React Router marks the first page of the visit "default"). */
export const haPaginaPrima = (chiave: string | undefined): boolean =>
  !!chiave && chiave !== "default";

export const Indietro = ({ poi }: { poi: string }) => {
  const navigate = useNavigate();
  const { key } = useLocation();
  return (
    <button
      type="button"
      onClick={() => (haPaginaPrima(key) ? navigate(-1) : navigate(poi))}
      className="inline-flex min-h-11 items-center gap-1 self-start rounded-md pr-2 text-sm font-semibold text-pa-blu hover:underline md:min-h-0"
    >
      <span aria-hidden="true" className="text-lg leading-none">
        ‹
      </span>
      Indietro
    </button>
  );
};
