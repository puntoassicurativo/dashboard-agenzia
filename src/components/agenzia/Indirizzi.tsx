/**
 * Final menu of the simplification plan of 21/11/2026 (P4, 23/11/2026): partners see Cruscotto, Fatture, Utile e costi, Tasse,
 * Carica file; everyone sees Da fare. The old addresses (saved links, phone home icons) open the new pages; the old pages stay
 * in the code until the new ones are tried.
 */
import { Navigate, useLocation, useParams } from "react-router";

import { Carico, PerSoci, useAccessoUtile } from "./accesso";
import { Cruscotto } from "./CruscottoSemplice";
import { ErroreCaricamento } from "./ErroreCaricamento";

export { PerSoci };

/** Home: the Cruscotto for the partners, Da fare for everyone else; a failed read is shown, not taken as "not a partner". */
export const Inizio = () => {
  const accesso = useAccessoUtile();
  if (accesso.isPending) return <Carico />;
  if (accesso.isError)
    return <ErroreCaricamento cosa="i permessi" errore={accesso.error} />;
  return accesso.data ? <Cruscotto /> : <Navigate to="/da-fare" replace />;
};

/** Where each old tab of Contabilita' went. */
export const DA_CONTABILITA: Record<string, string> = {
  andamento: "/soldi",
  personale: "/controlli/personale",
  ritenute: "/controlli/ritenute",
  mutui: "/controlli/mutui",
  studio: "/controlli/studio",
  "simula-tasse": "/soldi/simula",
  "tutte-le-fatture": "/fatture",
  fatture: "/fatture",
};

/**
 * General plan of 03/12/2026: where the pages of before went (saved links, icons on the phones). Utile e costi and Tasse
 * became Soldi for the partners; their check tabs and Carica file went to Controlli (a partner without Controlli lands on
 * Soldi, PerControlli).
 */
export const DA_PAGINE_VECCHIE: Record<string, string> = {
  "utile-costi": "/soldi",
  "utile-costi/blocchi": "/soldi",
  "utile-costi/personale": "/controlli/personale",
  "utile-costi/ritenute": "/controlli/ritenute",
  "utile-costi/mutui": "/controlli/mutui",
  "utile-costi/broker": "/controlli/broker",
  "utile-costi/controlli": "/controlli/correzioni",
  tasse: "/soldi",
  "tasse/anno": "/soldi",
  "tasse/simula-tasse": "/soldi/simula",
  "tasse/studio": "/controlli/studio",
  "tasse/utile-fiscale": "/controlli/utile-fiscale",
  "carica-file": "/controlli/carica-file",
};

/** An old page: goes to its new place, keeping the query (e.g. ?periodo= of Utile e costi). */
export const PaginaVecchia = ({
  base,
}: {
  base: "utile-costi" | "tasse" | "carica-file";
}) => {
  const { voce } = useParams();
  const { search } = useLocation();
  const dove =
    DA_PAGINE_VECCHIE[voce ? `${base}/${voce}` : base] ??
    DA_PAGINE_VECCHIE[base];
  return <Navigate to={`${dove}${search}`} replace />;
};

/** Where each old tab of Amministrazione went (soci = partners' page, tutti = everyone else). */
export const DA_AMMINISTRAZIONE: Record<
  string,
  { soci: string; tutti: string }
> = {
  scadenze: {
    soci: "/da-fare?lista=scadenze",
    tutti: "/da-fare?lista=scadenze",
  },
  sezioni: { soci: "/da-fare", tutti: "/da-fare" },
  decadi: { soci: "/da-fare?lista=decadi", tutti: "/da-fare?lista=decadi" },
  "fatture-subagenti": {
    soci: "/fatture?tipo=subagenti",
    tutti: "/da-fare?lista=decadi",
  },
  broker: { soci: "/controlli/broker", tutti: "/da-fare" },
  condizioni: {
    soci: "/da-fare?lista=condizioni",
    tutti: "/da-fare?lista=condizioni",
  },
};

export const VecchiaContabilita = () => {
  const { voce = "" } = useParams();
  return <Navigate to={DA_CONTABILITA[voce] ?? "/soldi"} replace />;
};

export const VecchiaAmministrazione = () => {
  const { voce = "" } = useParams();
  const accesso = useAccessoUtile();
  if (accesso.isPending) return <Carico />;
  if (accesso.isError)
    return <ErroreCaricamento cosa="i permessi" errore={accesso.error} />;
  const dove = DA_AMMINISTRAZIONE[voce];
  return (
    <Navigate
      to={dove ? (accesso.data ? dove.soci : dove.tutti) : "/da-fare"}
      replace
    />
  );
};

export const VecchiaSezione = () => {
  const { lettera = "" } = useParams();
  return (
    <Navigate
      to={lettera ? `/da-fare?lista=${lettera.toUpperCase()}` : "/da-fare"}
      replace
    />
  );
};
