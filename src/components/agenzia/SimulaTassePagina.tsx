/** Soldi > Simula tasse (general plan of 03/12/2026): the rebuilt simulator, with the figures of the Soldi page. */
import { Link } from "react-router";

import { ErroreCaricamento } from "./ErroreCaricamento";
import { Pagina } from "./Lato";
import { SimulaTasse } from "./SimulaTasse";
import { useSoldi } from "./useSoldi";

export const SimulaTassePagina = () => {
  const { isPending, error, dati, costiPending } = useSoldi();
  if (isPending || costiPending)
    return <div className="p-4 text-muted-foreground">Carico i dati...</div>;
  if (error) return <ErroreCaricamento errore={error} />;
  return (
    <Pagina
      titolo="Simula tasse"
      sotto={
        <>
          Quanto risparmiamo se spendo?{" "}
          <Link
            to="/soldi"
            className="text-pa-blu no-underline hover:underline"
          >
            ‹ Torna a Soldi
          </Link>
        </>
      }
    >
      {dati ? (
        <SimulaTasse d={dati} />
      ) : (
        <div className="rounded-lg border bg-card p-4 text-sm">
          L'utile previsto non è ancora stato calcolato.
        </div>
      )}
    </Pagina>
  );
};
