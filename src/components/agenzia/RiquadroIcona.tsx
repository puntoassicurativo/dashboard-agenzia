import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Bolla } from "./SchedaCruscotto";

/**
 * Plan v5 block 3 (05/12/2026): link card with the icon bubble, the name in bold and a short line below (Soldi page:
 * Simula tasse, Fatture da pagare, Saldo del conto premi).
 */
export const RiquadroIcona = ({
  to,
  icona,
  titolo,
  children,
}: {
  to: string;
  icona: LucideIcon;
  titolo: string;
  children?: ReactNode;
}) => (
  <Link
    to={to}
    className="flex min-w-0 flex-col gap-2 rounded-2xl border bg-card p-4 text-foreground no-underline transition hover:-translate-y-0.5 hover:shadow-md"
  >
    <Bolla icona={icona} />
    <span className="text-[17px] font-bold leading-tight text-pa-blu">
      {titolo}
    </span>
    {children && (
      <span className="text-sm text-muted-foreground">{children}</span>
    )}
  </Link>
);
