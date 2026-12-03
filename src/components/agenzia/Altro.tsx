/**
 * "Altro" of the phone bar (general plan of 02-03/12/2026): the bar has four buttons (Agenzia, Soldi, Da fare, Altro).
 * Here: Controlli for the owner, the instructions to put the dashboard on the phone, the profile.
 */
import { Link } from "react-router";

import { useIsMobile } from "@/hooks/use-mobile";

import { useRuolo } from "./accesso";
import { Pagina } from "./Lato";
import { Telefono } from "./Telefono";

const Voce = ({
  to,
  titolo,
  sotto,
}: {
  to: string;
  titolo: string;
  sotto: string;
}) => (
  <Link
    to={to}
    className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-foreground no-underline shadow-sm hover:bg-muted/60"
  >
    <span>
      <span className="block font-semibold">{titolo}</span>
      <span className="text-sm text-muted-foreground">{sotto}</span>
    </span>
    <span aria-hidden className="text-pa-blu">
      ›
    </span>
  </Link>
);

export const Altro = () => {
  const ruolo = useRuolo();
  // check of 03/12/2026: on the phone the profile page does not exist (MobileAdmin has /settings, with the password
  // change and the logout); /profile there opened "page not found" and nobody could log out from the phone
  const telefono = useIsMobile();
  return (
    <Pagina titolo="Altro">
      {ruolo.data?.controlli && (
        <Voce
          to="/controlli"
          titolo="Controlli"
          sotto="carica file, fatture complete, personale, ritenute, mutui, broker, decade, studio"
        />
      )}
      <Telefono />
      <Voce
        to={telefono ? "/settings" : "/profile"}
        titolo="Profilo ed esci"
        sotto="password, dati dell'utente, uscita dalla dashboard"
      />
    </Pagina>
  );
};
