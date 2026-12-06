import { Attesa } from "./Attesa";
import { Spiegato } from "./Spiega";
import { spiegaCifra } from "./spiegaSchede";
import { Commercialista } from "./Commercialista";
import { DomandeStudio } from "./DomandeStudio";
import { useBlocchi } from "./datiLati";
import { ErroreCaricamento } from "./ErroreCaricamento";
import { euro, nomeMese } from "./formato";
import { Pagina } from "./Lato";
import { nomi } from "./nomi";
import { Esportabile } from "./Esportabile";

interface Pacchetto {
  mese: string;
  file: string;
  /** accounts by role (premi, gest, gest_b, premi_b), plan 30/11/2026 step 2 */
  conti_ruoli?: Partial<
    Record<string, { movimenti: number; entrate: number; uscite: number }>
  >;
  fatture: number;
  mutui_interessi?: {
    mutuo: string;
    nome: string;
    interessi_mese: number;
    interessi_anno: number;
  }[];
}

/** Accounts of the package in their order, by role; the bank and the number come from the private names (nomi.tsx). */
const CONTI = ["premi", "gest", "gest_b", "premi_b"] as const;
const nomeConto = (c: (typeof CONTI)[number]): string => {
  const n = nomi();
  return {
    premi: `${n.banca_a} ${n.conto_premi}, conto premi`,
    gest: `${n.banca_a} ${n.conto_gest}, operativo`,
    gest_b: `${n.banca_b} ${n.conto_gest_b}, gestionale`,
    premi_b: `${n.banca_b} ${n.conto_premi_b}, premi`,
  }[c];
};

const FONTE_PACCHETTO =
  "estratti conto letti dal giro della mattina, gli stessi movimenti del pacchetto per lo studio";
const FONTE_MUTUI =
  "piani di ammortamento dei mutui letti dal giro della mattina";

/** Tasse > Per lo studio (phase 10): monthly package for the accountant plus the existing summary. */
export const PerLoStudio = () => {
  const q = useBlocchi<Pacchetto, unknown>("studio");
  if (q.isPending) return <Attesa />;
  if (q.error) return <ErroreCaricamento errore={q.error} />;
  const mesi = Object.keys(q.data.mesi).sort();
  const p = mesi.length ? q.data.mesi[mesi[mesi.length - 1]] : null;
  return (
    <Pagina
      titolo="Per lo studio"
      sotto="Ogni mese lo studio chiede le banche del mese. Il pacchetto lo prepara il giro della mattina; lo manda chi segue lo studio."
    >
      <DomandeStudio />
      {p ? (
        <div className="rounded-lg border bg-card p-4 text-sm space-y-2">
          <h2 className="text-base font-semibold">
            Pacchetto di {nomeMese(p.mese)}
          </h2>
          <p>
            File: <code>{p.file}</code> (movimenti del mese per conto, in CSV
            che si apre con Excel
            {p.fatture ? `, piu' ${p.fatture} fatture` : ""}).
          </p>
          <Esportabile titolo={`Pacchetto per lo studio, ${nomeMese(p.mese)}`}>
            <table className="w-full tabular-nums">
              <thead className="text-muted-foreground text-left">
                <tr>
                  <th className="font-normal">Conto</th>
                  <th className="font-normal text-right">Movimenti</th>
                  <th className="font-normal text-right">Entrate</th>
                  <th className="font-normal text-right">Uscite</th>
                </tr>
              </thead>
              <tbody>
                {CONTI.flatMap((c) => {
                  const v = p.conti_ruoli?.[c];
                  return v
                    ? [
                        <tr key={c} className="border-t">
                          <td>{nomeConto(c)}</td>
                          <td className="text-right">{v.movimenti}</td>
                          <td className="text-right">
                            <Spiegato
                              spiega={spiegaCifra(
                                `Entrate di ${nomeMese(p.mese)}, ${nomeConto(c)}`,
                                v.entrate,
                                `Somma dei ${v.movimenti} movimenti del mese che entrano sul conto: gli stessi del file per lo studio.`,
                                FONTE_PACCHETTO,
                              )}
                            >
                              {euro(v.entrate)}
                            </Spiegato>
                          </td>
                          <td className="text-right">
                            <Spiegato
                              spiega={spiegaCifra(
                                `Uscite di ${nomeMese(p.mese)}, ${nomeConto(c)}`,
                                v.uscite,
                                `Somma dei movimenti del mese che escono dal conto: gli stessi del file per lo studio.`,
                                FONTE_PACCHETTO,
                              )}
                            >
                              {euro(v.uscite)}
                            </Spiegato>
                          </td>
                        </tr>,
                      ]
                    : [];
                })}
              </tbody>
            </table>
          </Esportabile>
          {(p.mutui_interessi ?? []).length > 0 && (
            <>
              <h3 className="pt-2 font-semibold">
                Interessi dei mutui {nomi().banca_b}
              </h3>
              <p className="text-muted-foreground">
                Da confrontare con la certificazione della banca.
              </p>
              <Esportabile titolo={`Interessi dei mutui, ${nomeMese(p.mese)}`}>
                <table className="w-full tabular-nums">
                  <thead className="text-muted-foreground text-left">
                    <tr>
                      <th className="font-normal">Mutuo</th>
                      <th className="font-normal text-right">
                        {nomeMese(p.mese)}
                      </th>
                      <th className="font-normal text-right">Da gennaio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(p.mutui_interessi ?? []).map((x) => (
                      <tr key={x.mutuo} className="border-t">
                        <td>
                          {x.nome} (n. {x.mutuo})
                        </td>
                        <td className="text-right">
                          <Spiegato
                            spiega={spiegaCifra(
                              `Interessi di ${nomeMese(p.mese)}, ${x.nome}`,
                              x.interessi_mese,
                              "Quota interessi della rata del mese, dal piano di ammortamento del mutuo.",
                              FONTE_MUTUI,
                            )}
                          >
                            {euro(x.interessi_mese)}
                          </Spiegato>
                        </td>
                        <td className="text-right">
                          <Spiegato
                            spiega={spiegaCifra(
                              `Interessi da gennaio, ${x.nome}`,
                              x.interessi_anno,
                              "Somma delle quote interessi delle rate da gennaio: da confrontare con la certificazione della banca.",
                              FONTE_MUTUI,
                            )}
                          >
                            {euro(x.interessi_anno)}
                          </Spiegato>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Esportabile>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-lg border bg-card p-4 text-sm">
          Il pacchetto non e' ancora stato preparato.
        </div>
      )}
      {p && <Commercialista mese={p.mese} />}
    </Pagina>
  );
};
