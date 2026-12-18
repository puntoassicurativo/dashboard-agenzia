/**
 * 17/12/2026 (partner request): the new production of Vita and Protezione drawn as two bars, this year against the same closed
 * months of last year, with the change in a pill. It replaces the grey line inside the Vita and Protezione tiles and is
 * shown on the phone too.
 */
import { euro, meseSolo } from "./formato";
import { Spiegato, type Spiegazione } from "./Spiega";
import {
  npVitaSenzaProt,
  spiegaNpVita,
  spiegaProtezioneNp,
  type Area,
  type VitaInfo,
} from "./spiegaVita";

const percento = (v: number): string =>
  `${v >= 0 ? "+" : ""}${v.toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`;

const Barra = ({
  anno,
  valore,
  max,
  pezzi,
  spiega,
  scura,
}: {
  anno: number;
  valore: number;
  max: number;
  pezzi: number | null;
  spiega: Spiegazione;
  scura: boolean;
}) => (
  <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-x-1.5 gap-y-0.5 sm:grid-cols-[2.75rem_minmax(0,1fr)] sm:gap-x-2">
    <span className="text-xs text-muted-foreground tabular-nums">{anno}</span>
    <span className="whitespace-nowrap text-sm tabular-nums">
      <Spiegato spiega={spiega}>
        <b className={scura ? "text-foreground" : "text-muted-foreground"}>
          {euro(valore, 0)}
        </b>
      </Spiegato>
    </span>
    <span />
    <span
      className={`block h-2.5 rounded-full ${scura ? "bg-pa-blu" : "bg-pa-blu/30"}`}
      style={{ width: `${(Math.max(valore, 0) / max) * 100}%` }}
      aria-hidden
    />
    {pezzi != null && (
      <>
        <span />
        <span className="text-xs text-muted-foreground">
          {pezzi} {pezzi === 1 ? "polizza" : "polizze"}
        </span>
      </>
    )}
  </div>
);

export const NuovaProduzioneBarre = ({
  info,
  area,
}: {
  info: VitaInfo;
  area: Area;
}) => {
  const np = info.np_ytd;
  if (!np || !info.np_fino_a) return null;
  const vita = area === "vita";
  if (!vita && np.ac.prot == null) return null;
  const ac = vita ? npVitaSenzaProt(np.ac) : (np.ac.prot ?? 0);
  const ap = vita ? npVitaSenzaProt(np.ap) : np.ap.prot;
  const spiegaAc = vita ? spiegaNpVita(info) : spiegaProtezioneNp(info);
  if (!spiegaAc) return null;
  const anno = Number(info.np_fino_a.slice(0, 4));
  const fino = meseSolo(info.np_fino_a);
  const max = Math.max(ac, ap ?? 0, 1);
  const cresc = ap != null && ap > 0 ? ((ac - ap) / ap) * 100 : null;
  const spiegaAp: Spiegazione = {
    titolo: `Nuova produzione ${vita ? "vita" : "protezione"} gennaio-${fino} ${anno - 1}`,
    cosa: "Gli stessi mesi chiusi dell'anno prima, contati allo stesso modo: la barra chiara si confronta con quella scura.",
    calcolo: vita
      ? [
          { voce: "Annui", valore: np.ap.annui, segno: "+" },
          { voce: "Unici", valore: np.ap.unici, segno: "+" },
          { voce: "Aggiuntivi", valore: np.ap.aggiuntivi, segno: "+" },
          ...(np.ap.prot != null
            ? [
                {
                  voce: "Protezione, a parte",
                  valore: np.ap.prot,
                  segno: "-" as const,
                },
              ]
            : []),
          { voce: "Nuova produzione vita", valore: ap ?? 0, segno: "=" },
        ]
      : [
          { voce: "Protezione", valore: ap ?? 0 },
          { voce: "Polizze", valore: `${np.ap.prot_pezzi ?? 0}` },
        ],
    fonte: spiegaAc.fonte,
  };
  return (
    <div className="mt-1 flex w-full min-w-0 flex-col gap-1.5 rounded-xl border border-pa-blu/20 bg-pa-blu-chiaro/50 p-2 sm:p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="text-[11px] font-semibold uppercase leading-tight tracking-wide text-pa-blu sm:text-xs">
          Nuova produzione
          <span className="hidden sm:inline"> gen-{fino}</span>
        </span>
        {cresc != null && (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
              cresc >= 0
                ? "bg-pa-verde-chiaro text-pa-verde-scuro"
                : "bg-pa-rosso-chiaro text-pa-rosso"
            }`}
          >
            {cresc >= 0 ? "▲" : "▼"} {percento(cresc)}
          </span>
        )}
      </div>
      <Barra
        anno={anno}
        valore={ac}
        max={max}
        pezzi={vita ? null : (np.ac.prot_pezzi ?? 0)}
        spiega={spiegaAc}
        scura
      />
      {ap != null && (
        <Barra
          anno={anno - 1}
          valore={ap}
          max={max}
          pezzi={vita ? null : (np.ap.prot_pezzi ?? 0)}
          spiega={spiegaAp}
          scura={false}
        />
      )}
    </div>
  );
};
