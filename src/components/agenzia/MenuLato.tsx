import {
  House,
  type LucideIcon,
  SlidersHorizontal,
  SquareCheckBig,
  Wallet,
} from "lucide-react";
import { Link, matchPath, useLocation } from "react-router";

import logo from "@/assets/punto_assicurativo.svg";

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

/** Icons of the menu entries, shared by the side menu and the phone bar (plan v5 block 2). */
export const ICONE_MENU: Record<string, LucideIcon> = {
  "/": House,
  "/soldi": Wallet,
  "/da-fare": SquareCheckBig,
  "/controlli": SlidersHorizontal,
};

/**
 * Dark blue side menu (desktop only; the phone has the bar at the bottom). Plan v5 block 2 (05/12/2026): full height,
 * the logo on a white plate on top, an icon for every entry, the active one with the green mark of the logo.
 */
export const MenuLato = () => {
  const { pathname } = useLocation();
  const ruolo = useRuolo();
  const voci = vociPer(ruolo.data, ruolo.isError);
  return (
    <aside
      aria-label="Menu"
      className="hidden md:flex md:flex-col print:hidden w-60 shrink-0 bg-gradient-to-b from-pa-blu to-[#192d52] text-white sticky top-0 h-screen overflow-y-auto px-3.5 py-4"
    >
      <Link
        to="/"
        className="mb-6 flex items-center justify-center rounded-2xl bg-white px-3 py-3"
      >
        <img src={logo} alt="Punto Assicurativo" className="h-[88px] w-auto" />
      </Link>
      <nav className="flex flex-col gap-1">
        {voci.map((v) => {
          const Icona = ICONE_MENU[v.to];
          const attiva = v.attiva(pathname);
          return (
            <Link
              key={v.to}
              to={v.to}
              aria-current={attiva ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium no-underline text-[#c7d3e6] hover:bg-white/10 hover:text-white",
                attiva &&
                  "bg-white/10 font-bold text-white shadow-[inset_3px_0_0_var(--pa-verde)]",
                v.solo === "controlli" &&
                  "mt-3 relative before:absolute before:-top-2 before:left-1.5 before:right-1.5 before:h-px before:bg-white/15",
              )}
            >
              {Icona && <Icona className="size-5 shrink-0" aria-hidden />}
              {v.titolo}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
};
