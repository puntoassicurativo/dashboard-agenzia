import { type ReactNode, useRef } from "react";

import { cn } from "@/lib/utils";

import { Esporta } from "./Esporta";

/**
 * Plan v5 block 12: a table of a page with Esporta on top. The table inside is read at the click, so the export has
 * the rows, the order and the filters the user sees. `testa` (the table's own heading) goes on the same line as the
 * button; without it the button sits alone on the right.
 */
export const Esportabile = ({
  titolo,
  filtri,
  datiAl,
  testa,
  className,
  children,
}: {
  titolo: string;
  filtri?: string;
  datiAl?: string;
  testa?: ReactNode;
  className?: string;
  children: ReactNode;
}) => {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={className}>
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          testa ? "justify-between" : "justify-end",
        )}
      >
        {testa}
        <Esporta
          titolo={titolo}
          filtri={filtri}
          datiAl={datiAl}
          tabella={box}
        />
      </div>
      {children}
    </div>
  );
};
