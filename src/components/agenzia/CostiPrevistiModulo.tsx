/**
 * Add or change one expected cost (plan of 30/11/2026, step 3). Amounts typed the Italian way; the limits of the table
 * are checked before saving so that the partner reads a plain message.
 */
import { useState } from "react";

import {
  erroreModulo,
  LIMITI,
  type RigaCostoPrevisto,
} from "./calcoloCostiPrevisti";
import { meseSolo, numero } from "./formato";
import { parseAmount } from "./tasse";
import { useSalvaCosto } from "./useCostiPrevisti";

const MESI = Array.from({ length: 12 }, (_, i) => i + 1);

const importoScritto = (v: number | null | undefined): string =>
  v == null ? "" : numero(v, Number.isInteger(v) ? 0 : 2);

interface ModuloProps {
  anno: number;
  riga?: RigaCostoPrevisto;
  onFatto: () => void;
}

export const CostiPrevistiModulo = ({ anno, riga, onFatto }: ModuloProps) => {
  const salva = useSalvaCosto();
  const [voce, setVoce] = useState(riga?.voce ?? "");
  const [importo, setImporto] = useState(importoScritto(riga?.importo));
  const [mese, setMese] = useState(riga?.mese ? String(riga.mese) : "");
  const [cerca, setCerca] = useState(riga?.cerca ?? "");
  const [aMano, setAMano] = useState(importoScritto(riga?.pagato_a_mano));
  const [nota, setNota] = useState(riga?.nota ?? "");
  const [errore, setErrore] = useState<string | null>(null);

  const invia = () => {
    const dati = {
      voce,
      importo: parseAmount(importo),
      mese: mese ? Number(mese) : null,
      cerca,
      pagatoAMano: aMano.trim() ? parseAmount(aMano) : null,
      nota,
    };
    if (aMano.trim() && dati.pagatoAMano == null) {
      setErrore("Il pagato a mano non è un importo: per esempio 1.500.");
      return;
    }
    const problema = erroreModulo(dati);
    setErrore(problema);
    if (problema || dati.importo == null) return;
    salva.mutate(
      {
        id: riga?.id,
        anno,
        voce: voce.trim(),
        importo: dati.importo,
        mese: dati.mese,
        cerca: cerca.trim() || null,
        pagato_a_mano: dati.pagatoAMano,
        nota: nota.trim() || null,
      },
      { onSuccess: onFatto },
    );
  };

  const campo = "min-w-0 rounded border bg-background px-2 py-1 text-sm w-full";
  return (
    <form
      className="mt-2 grid grid-cols-1 gap-2 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        invia();
      }}
    >
      <label className="flex flex-col gap-0.5 sm:col-span-2">
        Voce
        <input
          className={campo}
          maxLength={LIMITI.voceMax}
          value={voce}
          onChange={(e) => setVoce(e.target.value)}
          placeholder="per esempio: fattura di un consulente"
        />
      </label>
      <label className="flex flex-col gap-0.5">
        Importo (€)
        <input
          className={campo}
          inputMode="decimal"
          value={importo}
          onChange={(e) => setImporto(e.target.value)}
          placeholder="12.500"
        />
      </label>
      <label className="flex flex-col gap-0.5">
        Mese previsto (facoltativo)
        <select
          className={campo}
          value={mese}
          onChange={(e) => setMese(e.target.value)}
        >
          <option value="">non so</option>
          {MESI.map((m) => (
            <option key={m} value={m}>
              {meseSolo(`${anno}-${String(m).padStart(2, "0")}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-0.5">
        Nome in banca (facoltativo)
        <input
          className={campo}
          maxLength={LIMITI.cercaMax}
          value={cerca}
          onChange={(e) => setCerca(e.target.value)}
          placeholder="come compare nel bonifico"
        />
        <span className="text-xs text-muted-foreground">
          Il giro del mattino cerca questo nome nelle uscite dell'anno e conta
          come pagato quello che trova.
        </span>
      </label>
      <label className="flex flex-col gap-0.5">
        Già pagato, segnato a mano (facoltativo)
        <input
          className={campo}
          inputMode="decimal"
          value={aMano}
          onChange={(e) => setAMano(e.target.value)}
          placeholder="0"
        />
        <span className="text-xs text-muted-foreground">
          Per i pagamenti che il nome in banca non trova (carta, contanti).
        </span>
      </label>
      <label className="flex flex-col gap-0.5 sm:col-span-2">
        Nota (facoltativa)
        <input
          className={campo}
          maxLength={LIMITI.notaMax}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="chi l'ha detto e quando"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <button
          type="submit"
          className="rounded bg-primary px-3 py-1 text-primary-foreground disabled:opacity-50"
          disabled={salva.isPending}
        >
          {riga ? "Salva le modifiche" : "Aggiungi"}
        </button>
        <button
          type="button"
          className="rounded border px-3 py-1 hover:bg-muted"
          onClick={onFatto}
        >
          Lascia stare
        </button>
        {(errore || salva.isError) && (
          <span role="alert" className="text-red-700">
            {errore ?? `Non salvato: ${String((salva.error as Error).message)}`}
          </span>
        )}
      </div>
    </form>
  );
};
