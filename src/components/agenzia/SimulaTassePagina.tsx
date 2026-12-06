/** Soldi > Simula tasse (general plan of 03/12/2026): the rebuilt simulator, with the figures of the Soldi page. */
import { Attesa } from "./Attesa";

import { ErroreCaricamento } from "./ErroreCaricamento";
import { Pagina } from "./Lato";
import { SimulaTasse } from "./SimulaTasse";
import { useSoldi } from "./useSoldi";

export const SimulaTassePagina = () => {
  const { isPending, error, dati, costiPending } = useSoldi();
  if (isPending || costiPending) return <Attesa />;
  if (error) return <ErroreCaricamento errore={error} />;
  return (
    <Pagina
      titolo="Simula tasse"
      indietro="/soldi"
      sotto="Quanto risparmiamo se spendo?"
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
