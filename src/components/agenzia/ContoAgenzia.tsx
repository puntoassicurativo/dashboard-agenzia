import { Tendina } from "./Tendina";
import { conto, nomi } from "./nomi";

/**
 * Andamento page parts that follow the accounting model: the bank bridge ("where did this month's
 * commissions go"), expenses paid from the premium account with a proposed category, the uncategorized
 * outflows and the "not yet in these numbers" box. Data: andamento_blocchi type "modello" (agent, modello.py).
 */
export type Ponte = {
  provvigioni: number;
  altre_entrate_gest: number;
  broker: number;
  una_tantum_foglio: number;
  uscite_gest: number;
  utile_agenzia: number;
  rimasto_gest: number;
  tornato_conto_premi: number;
  girato_banca_b: number;
  rimasto_conto_premi: number;
  uscite_premi?: number;
  pagato_dal_conto_premi?: number;
  pna_ricavi?: number;
  pna_trattenute?: number;
  pna_nette?: number;
  banca_b_entrate?: number;
  banca_b_uscite?: number;
  banca_b_netto?: number;
  /** 30/11/2026: commissions from BO (partner, answer 4.Q1); the Saldi value and the gap stay in the bridge. */
  provvigioni_saldi?: number;
  provvigioni_fonte?: "bo" | "saldi";
  provv_bo_meno_saldi?: number;
  /** plan v5 block 6: cost the accrual adds to the month (invoices of the month paid elsewhere or not yet; negative =
   * an invoice of another month paid here). On both sides of the bridge, so it still closes. */
  competenza?: number;
};
export type SpesaPremi = {
  chi: string;
  movimenti: {
    data: string;
    importo: number;
    chiave?: string;
    voce?: string | null;
  }[];
  totale: number;
  proposta: string;
  nota: string;
};
export type InfoModello = {
  dal: string;
  nota: string;
  gruppi: Record<string, string[]>;
  spese_premi: SpesaPremi[];
  cosa_manca: string[];
  voci_tendina?: string[];
  da_classificare?: {
    chiave: string;
    giorno: string;
    importo: number;
    chi: string;
  }[];
  correzioni_applicate?: string[];
  correzioni_non_trovate?: {
    chiave: string;
    voce: string;
    quando: string | null;
  }[];
};

const euro = (v: number | null | undefined, decimali = 2) =>
  v == null
    ? "n.d."
    : v.toLocaleString("it-IT", {
        style: "currency",
        currency: "EUR",
        minimumFractionDigits: decimali,
        maximumFractionDigits: decimali,
        useGrouping: "always",
      } as unknown as Intl.NumberFormatOptions);
const dataIt = (iso: string) =>
  new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("it-IT");

const Riga = ({
  nome,
  valore,
  forte,
  segno,
}: {
  nome: string;
  valore: number;
  forte?: boolean;
  segno?: "+" | "-" | "=";
}) => (
  <li
    className={`flex justify-between gap-3 border-t py-1 tabular-nums ${forte ? "font-semibold" : ""}`}
  >
    <span>
      {segno && (
        <span className="inline-block w-4 text-muted-foreground">{segno}</span>
      )}
      {nome}
    </span>
    <span className="whitespace-nowrap">{euro(valore)}</span>
  </li>
);

export const PonteBanca = ({ p, mese }: { p: Ponte; mese: string }) => (
  <div className="rounded-lg border bg-card p-4 text-sm">
    <h3 className="text-base font-semibold">
      Dove sono finite le provvigioni di {mese}
    </h3>
    <ul className="mt-2">
      <Riga
        nome={
          p.provvigioni_fonte === "bo"
            ? "Provvigioni maturate (BusinessObjects)"
            : "Provvigioni maturate (foglio Saldi)"
        }
        valore={p.provvigioni}
      />
      {p.altre_entrate_gest !== 0 && (
        <Riga
          segno="+"
          nome={`Altre entrate sul ${conto.gest()}`}
          valore={p.altre_entrate_gest}
        />
      )}
      {!!p.pna_ricavi && (
        <Riga
          segno="+"
          nome="Incentivi e contributi della compagnia (partite non assicurative)"
          valore={p.pna_ricavi}
        />
      )}
      {!!p.banca_b_entrate && (
        <Riga
          segno="+"
          nome={`Altre entrate sui conti di ${nomi().banca_b}`}
          valore={p.banca_b_entrate}
        />
      )}
      <Riga segno="-" nome="Provvigioni lasciate ai broker" valore={p.broker} />
      {p.una_tantum_foglio !== 0 && (
        <Riga
          segno="-"
          nome="Uscite una tantum dal conto premi"
          valore={p.una_tantum_foglio}
        />
      )}
      <Riga
        segno="-"
        nome={`Uscite dell'agenzia dal ${conto.gest()}`}
        valore={p.uscite_gest}
      />
      {!!p.banca_b_uscite && (
        <Riga
          segno="-"
          nome={`Uscite dell'agenzia dai conti di ${nomi().banca_b}`}
          valore={p.banca_b_uscite}
        />
      )}
      {!!p.uscite_premi && (
        <Riga
          segno="-"
          nome={`Spese pagate dal ${conto.premi()}`}
          valore={p.uscite_premi}
        />
      )}
      {!!p.pna_trattenute && (
        <Riga
          segno="-"
          nome="Trattenute della compagnia"
          valore={p.pna_trattenute}
        />
      )}
      {!!p.competenza && (
        <Riga
          segno={p.competenza > 0 ? "-" : "+"}
          nome="Fatture contate nel mese della fattura (competenza)"
          valore={Math.abs(p.competenza)}
        />
      )}
      <Riga
        segno="="
        nome="Utile dell'agenzia"
        valore={p.utile_agenzia}
        forte
      />
    </ul>
    <div className="mt-3 text-muted-foreground">Di cui:</div>
    <ul>
      <Riga nome={`rimasto sul ${conto.gest()}`} valore={p.rimasto_gest} />
      <Riga
        nome={`girato al conto gestionale di ${nomi().banca_b}`}
        valore={p.girato_banca_b}
      />
      <Riga
        nome="rimasto sul conto premi (avanzo del foglio Saldi)"
        valore={p.rimasto_conto_premi}
      />
      {!!p.pna_nette && (
        <Riga
          nome={`partite non assicurative nette, pagate sul conto gestionale di ${nomi().banca_b}`}
          valore={p.pna_nette}
        />
      )}
      {!!p.banca_b_netto && (
        <Riga
          nome={`entrate meno uscite dell'agenzia sui conti di ${nomi().banca_b}`}
          valore={p.banca_b_netto}
        />
      )}
      {!!p.pagato_dal_conto_premi && (
        <Riga
          nome={`pagato dal ${conto.premi()}`}
          valore={p.pagato_dal_conto_premi}
        />
      )}
      {!!p.provv_bo_meno_saldi && (
        <Riga
          nome="differenza fra le provvigioni di BO e quelle del foglio Saldi"
          valore={p.provv_bo_meno_saldi}
        />
      )}
      {!!p.competenza && (
        <Riga
          nome="fatture contate qui ma pagate in un altro mese, o non ancora pagate"
          valore={-p.competenza}
        />
      )}
      {p.tornato_conto_premi !== 0 && (
        <Riga
          nome={`tornato dal ${nomi().conto_gest} al conto premi, o scritto diverso nel foglio`}
          valore={p.tornato_conto_premi}
        />
      )}
    </ul>
    <p className="mt-2 text-xs text-muted-foreground">
      Le due colonne danno sempre lo stesso totale: è il controllo che non manca
      niente fra il foglio Saldi e la banca.
    </p>
  </div>
);

export const SpesePremi = ({
  spese,
  voci,
  applicate,
}: {
  spese: SpesaPremi[];
  voci: string[];
  applicate: string[];
}) => (
  <details className="rounded-lg border bg-card p-4 text-sm">
    <summary className="cursor-pointer select-none text-base font-semibold">
      Spese pagate dal {conto.premi()}{" "}
      <span className="font-normal text-muted-foreground">
        ({spese.length} sopra i 300 euro nell'anno)
      </span>
    </summary>
    <p className="mt-2 text-muted-foreground">
      Dal conto premi dovrebbero uscire solo premi e giroconti. Queste uscite
      non sono né premi a Vittoria né giroconti fra i conti dell'agenzia. Per
      ognuna c'è una proposta: entra nei conti solo quando qualcuno la sceglie
      con la tendina e la salva.
    </p>
    <ul className="mt-2">
      {spese.map((s) => (
        <li key={s.chi} className="border-t py-1.5">
          <div className="flex flex-wrap justify-between gap-x-3 tabular-nums">
            <span className="font-medium">{s.chi}</span>
            <span>{euro(s.totale)}</span>
          </div>
          <div className="text-muted-foreground">
            Proposta: {s.proposta}, {s.nota}.
          </div>
          <ul className="mt-1 pl-3">
            {s.movimenti.map((x, i) => (
              <li key={x.chiave ?? i} className="py-1">
                <span className="tabular-nums">
                  {dataIt(x.data)} {euro(x.importo)}
                </span>
                {x.chiave && (
                  <Tendina
                    chiave={x.chiave}
                    voci={voci}
                    applicate={applicate}
                    proposta={s.proposta}
                  />
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  </details>
);

/** Outflows of the operating account the agent cannot categorize, each with the category picker. */
export const DaClassificare = ({ info }: { info: InfoModello }) => {
  const lista = info.da_classificare ?? [];
  const perse = info.correzioni_non_trovate ?? [];
  if (lista.length === 0 && perse.length === 0) return null;
  return (
    <div className="rounded-lg border bg-card p-4 text-sm">
      <h3 className="text-base font-semibold">
        Uscite che l'agente non sa dove mettere{" "}
        <span className="font-normal text-muted-foreground">
          ({lista.length})
        </span>
      </h3>
      <p className="mt-1 text-muted-foreground">
        Scegli la voce giusta e salva: dal prossimo aggiornamento il movimento
        entra in quella voce.
      </p>
      <ul className="mt-2">
        {lista.map((x) => (
          <li key={x.chiave} className="border-t py-1.5">
            <div className="flex flex-wrap justify-between gap-x-3 tabular-nums">
              <span>
                {dataIt(x.giorno)} {x.chi}
              </span>
              <span>{euro(x.importo)}</span>
            </div>
            <Tendina
              chiave={x.chiave}
              voci={info.voci_tendina ?? []}
              applicate={info.correzioni_applicate ?? []}
            />
          </li>
        ))}
      </ul>
      {perse.length > 0 && (
        <div className="mt-3 rounded border border-red-300 bg-red-50 p-2 dark:border-red-800 dark:bg-red-950/40">
          Correzioni che non trovano più il loro movimento (l'estratto conto è
          cambiato): {perse.map((x) => x.voce).join(", ")}. Vanno rifatte.
        </div>
      )}
    </div>
  );
};

/** Collapsible list of every outflow of the month, to correct categories the agent already assigned. */
export const CorreggiVoce = ({
  movimenti,
  info,
}: {
  movimenti: {
    chiave: string;
    data: string;
    importo: number;
    chi: string;
    voce: string;
  }[];
  info: InfoModello;
}) => (
  <details className="rounded-lg border bg-card p-4 text-sm">
    <summary className="cursor-pointer select-none text-base font-semibold">
      Correggi una voce{" "}
      <span className="font-normal text-muted-foreground">
        ({movimenti.length} uscite del mese)
      </span>
    </summary>
    <ul className="mt-2">
      {movimenti.map((x) => (
        <li key={x.chiave} className="border-t py-1">
          <details>
            <summary className="flex cursor-pointer flex-wrap justify-between gap-x-3 tabular-nums">
              <span>
                {dataIt(x.data)} {x.chi}{" "}
                <span className="text-muted-foreground">({x.voce})</span>
              </span>
              <span>{euro(x.importo)}</span>
            </summary>
            <Tendina
              chiave={x.chiave}
              voci={info.voci_tendina ?? []}
              applicate={info.correzioni_applicate ?? []}
            />
          </details>
        </li>
      ))}
    </ul>
  </details>
);

export const CosaManca = ({ voci }: { voci: string[] }) => (
  <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-800 dark:bg-amber-950/40">
    <h3 className="text-base font-semibold">
      Cosa non c'è ancora in questi numeri
    </h3>
    <ul className="mt-1 list-disc pl-5 space-y-1">
      {voci.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  </div>
);
