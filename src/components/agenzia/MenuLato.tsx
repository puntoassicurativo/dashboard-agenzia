import { Link, matchPath, useLocation } from "react-router";

import { cn } from "@/lib/utils";
import { type Ruolo, useRuolo } from "./accesso";

export type Chi = "socio" | "controlli";

export interface VoceMenu {
  titolo: string;
  to: string;
  attiva: (path: string) => boolean;
  /** who sees the entry: nobody = everyone, "socio" = partners, "controlli" = the owner's Controlli area */
  solo?: Chi;
}

const sotto = (base: string) => (p: string) =>
  p === base || !!matchPath(`${base}/*`, p);

/**
 * Menu of the general plan of 02-03/12/2026 (phase 2): partners Agenzia, Soldi, Da fare; the owner the same plus
 * Controlli; the staff only Da fare. The phone bar has Agenzia, Soldi, Da fare and Altro (Altro opens Controlli and the
 * phone instructions). The database enforces the same split (migration 20261203120000).
 */
export const VOCI_MENU: VoceMenu[] = [
  {
    titolo: "Agenzia",
    to: "/",
    solo: "socio",
    attiva: (p) => p === "/" || !!matchPath("/cruscotto/*", p),
  },
  {
    titolo: "Soldi",
    to: "/soldi",
    solo: "socio",
    attiva: (p) => sotto("/soldi")(p) || sotto("/fatture")(p),
  },
  { titolo: "Da fare", to: "/da-fare", attiva: sotto("/da-fare") },
  {
    titolo: "Controlli",
    to: "/controlli",
    solo: "controlli",
    attiva: sotto("/controlli"),
  },
];

/** Pure: the entries a role sees. A failed read of the role keeps the partners' entries (the pages show the error). */
export const vociPer = (
  ruolo: Ruolo | undefined,
  errore: boolean,
): VoceMenu[] =>
  VOCI_MENU.filter(
    (v) =>
      !v.solo ||
      errore ||
      (v.solo === "socio" ? !!ruolo?.socio : !!ruolo?.controlli),
  );

/** Dark blue side menu of style 2 (desktop only; the phone has the bar at the bottom). */
export const MenuLato = () => {
  const { pathname } = useLocation();
  const ruolo = useRuolo();
  const voci = vociPer(ruolo.data, ruolo.isError);
  return (
    <aside
      aria-label="Menu"
      className="hidden md:block w-56 shrink-0 bg-pa-blu text-white sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto"
    >
      <nav className="flex flex-col gap-1 px-3 py-6">
        {voci.map((v) => (
          <Link
            key={v.to}
            to={v.to}
            className={cn(
              "rounded-lg px-3 py-2.5 text-base no-underline text-white/85 hover:bg-white/10 hover:text-white",
              v.attiva(pathname) && "bg-white/15 font-semibold text-white",
              v.solo === "controlli" && "mt-4 border-t border-white/15 pt-4",
            )}
          >
            {v.titolo}
          </Link>
        ))}
      </nav>
    </aside>
  );
};
