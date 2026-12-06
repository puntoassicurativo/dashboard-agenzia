/**
 * Renewal rate tile of the Cruscotto (plan of 30/11/2026, step 8). Big number: auto and RE together; under it the two
 * lines; pill in percentage points on the same months of last year; month by month bars. The market reference stays
 * in the explanation, as information only, never in red.
 */
import { BarreMesi } from "./BarreMesi";
import { useBlocchi } from "./datiLati";
import { meseSolo } from "./formato";
import {
  contoPeriodo,
  type LineaRinnovi,
  percento,
  periodoRinnovi,
  punti,
  puntiRinnovi,
  type RinnoviInfo,
  type RinnoviMese,
  spiegaRinnovi,
  tasso,
} from "./rinnovi";
import { Users } from "lucide-react";
import { Scheda } from "./SchedaCruscotto";
import { Spiegato } from "./Spiega";

/** A relative drop beyond this (in %) gets the red line, as the other tiles (SOGLIA_ALLARME of the Cruscotto). */
const SOGLIA_ALLARME = -10;

interface SchedaRinnoviProps {
  periodo: "anno" | "mese";
  /** month picked in the Cruscotto (AAAA-MM) */
  meseScelto: string;
  ricerca: string;
}

export const SchedaRinnovi = ({
  periodo,
  meseScelto,
  ricerca,
}: SchedaRinnoviProps) => {
  const q = useBlocchi<RinnoviMese, RinnoviInfo>("rinnovi");
  const info = q.data?.info;
  const dati = q.data?.mesi ?? {};
  if (!info?.fino_a) return null;
  const p = periodoRinnovi(periodo, meseScelto, info.fino_a);
  if (!p) return null;
  const t = (linea: LineaRinnovi, ap = false) =>
    tasso(contoPeriodo(dati, ap ? p.mesiAp : p.mesi, linea));
  const ac = t("insieme");
  const ap = t("insieme", true);
  const diff = ac != null && ap != null ? ac - ap : null;
  const relativa = diff != null && ap ? (diff / ap) * 100 : null;
  const anno = parseInt(p.mesi[0].slice(0, 4), 10);
  const riga = (linea: LineaRinnovi, nome: string) => (
    <span key={linea}>
      {nome}{" "}
      <Spiegato spiega={spiegaRinnovi(dati, info, p, linea)}>
        {percento(t(linea))}
      </Spiegato>
      , nel {anno - 1}{" "}
      <Spiegato spiega={spiegaRinnovi(dati, info, p, linea, true)}>
        {percento(t(linea, true))}
      </Spiegato>
    </span>
  );
  return (
    <Scheda
      voce="rinnovi"
      ricerca={ricerca}
      // general plan of 03/12/2026: the name of the question, the counting rule in the explanation
      titolo="Clienti che rinnovano"
      icona={Users}
      valore={percento(ac)}
      grande
      spiega={(() => {
        const s = spiegaRinnovi(dati, info, p, "insieme");
        return {
          ...s,
          cosa: (
            <>
              {s.cosa} Conta le polizze nel mese in cui scadono, solo i mesi già
              chiusi da BO (ultimo: {meseSolo(info.fino_a)}).
            </>
          ),
        };
      })()}
      allarme={relativa != null && relativa < SOGLIA_ALLARME}
      differenza={
        diff != null && (
          <span
            className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium sm:text-sm ${
              diff >= 0
                ? "bg-pa-verde-chiaro text-pa-verde-scuro"
                : "bg-pa-rosso-chiaro text-pa-rosso"
            }`}
          >
            {diff >= 0 ? "▲" : "▼"} {punti(diff)}
            <span className="hidden sm:inline"> sul {anno - 1}</span>
          </span>
        )
      }
      righe={
        <>
          <span>{p.testo}</span>
          {riga("auto", "auto")}
          {riga("re", "RE")}
          {p.ripiego && (
            <span>
              BO non ha ancora chiuso il mese scelto: ultimo mese chiuso.
            </span>
          )}
        </>
      }
      sotto={
        <BarreMesi
          punti={puntiRinnovi(dati, p, info.fino_a)}
          anno={anno}
          etichetta="Tasso di rinnovo"
          evidenzia={periodo === "mese" ? p.mesi[0] : undefined}
          formato={percento}
        />
      }
    />
  );
};
