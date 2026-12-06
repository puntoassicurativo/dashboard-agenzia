/**
 * "Le tue cose" (improvement plan v5, block 5, 05/12/2026): at the top of Da fare, the deadline rows that belong to the
 * logged-in person, each with how it is done and where the file goes. A row closes by itself when the morning run sees
 * the file or the mail; where it cannot, the person ticks Fatto. Shown only when the run writes the new rows
 * (scadenze.LISTA_PERSONA in the backend, info "lista_persona"): with the switch off the page is as before.
 * The person comes from the user's own name in the CRM (first word), matched with "chi" of the rows: no names in the code.
 */
import { useGetIdentity } from "ra-core";

import { type RigaLato, FattoNota, useRighe } from "./datiLati";
import { dataIt } from "./formato";

export interface DatiCosa {
  scadenza: string;
  cosa: string;
  stato: string;
  dettaglio?: string;
  chi?: string;
  /** how it is done (plan v5) */
  come?: string;
}

const primo = (s: string | undefined | null) =>
  (s ?? "").trim().split(/\s+/)[0].toLowerCase();

const chiusa = (r: RigaLato<DatiCosa>) => r.fatto || /fatto/.test(r.dati.stato);

/** Pure: the open rows of the person (first name, any case), oldest due date first. */
export const tueCose = (
  righe: RigaLato<DatiCosa>[],
  nome: string | undefined | null,
): RigaLato<DatiCosa>[] => {
  const io = primo(nome);
  if (!io) return [];
  return righe
    .filter((r) => !chiusa(r) && primo(r.dati.chi) === io)
    .sort((a, b) => a.dati.scadenza.localeCompare(b.dati.scadenza));
};

const coloreStato = (s: string) =>
  /ritardo/.test(s) ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800";

export const ListaTueCose = ({ righe }: { righe: RigaLato<DatiCosa>[] }) => (
  <section aria-labelledby="tue-cose" className="flex flex-col gap-2">
    <h2 id="tue-cose" className="titolo-sezione">
      Le tue cose ({righe.length})
    </h2>
    {righe.length === 0 ? (
      <div className="rounded-lg border bg-card p-3 text-sm text-muted-foreground">
        Niente da fare: tutto chiuso.
      </div>
    ) : (
      righe.map((r) => (
        <div
          key={r.chiave}
          className="rounded-lg border bg-card p-3 text-sm flex flex-col gap-1"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-medium">
              {dataIt(r.dati.scadenza)} {r.dati.cosa}
            </span>
            <span
              className={`rounded-full px-2 text-xs font-semibold ${coloreStato(r.dati.stato)}`}
            >
              {r.dati.stato}
            </span>
          </div>
          {r.dati.come && <div>{r.dati.come}</div>}
          {r.dati.dettaglio && (
            <div className="text-muted-foreground">{r.dati.dettaglio}</div>
          )}
          <FattoNota r={r} />
        </div>
      ))
    )}
  </section>
);

export const TueCose = () => {
  const sca = useRighe<DatiCosa>("SCA");
  const { identity } = useGetIdentity();
  if (!sca.data || sca.data.info?.riepilogo?.lista_persona !== true)
    return null;
  if (!identity?.fullName) return null;
  return <ListaTueCose righe={tueCose(sca.data.righe, identity.fullName)} />;
};
