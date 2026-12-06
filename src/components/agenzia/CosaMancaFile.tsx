/**
 * Plan v5 block 15: the "Cosa manca" line under the figures that wait for a file (see cosaManca.ts). Nothing is shown
 * when nothing is missing or the deadlines cannot be read: the line is a help, never an error on top of a figure.
 * The upload link only for who opens Carica file (the Controlli area); the others read who sends the file.
 */
import { useGetIdentity } from "ra-core";
import { Link } from "react-router";

import { useRuolo } from "./accesso";
import { daScadenza } from "./CaricaFile";
import {
  type FileManca,
  type TemaFile,
  COSA_ASPETTA,
  cosaManca,
  oggiLocale,
} from "./cosaManca";
import { useRighe } from "./datiLati";
import { dataIt, mesiInLettere } from "./formato";
import type { DatiCosa } from "./TueCose";

const primo = (s: string) => s.trim().split(/\s+/)[0].toLowerCase();

/** Pure: the sentence of one missing file; `io` = name of who is looking ("tocca a te" when the file is theirs). */
export const frase = (f: FileManca, io = ""): string =>
  `${mesiInLettere(f.cosa)}${
    !f.chi
      ? ""
      : io && primo(io) === primo(f.chi)
        ? ": tocca a te"
        : `: se ne occupa ${f.chi}`
  }, ${
    f.ritardo ? `era per il ${dataIt(f.entro)}` : "è per oggi"
  }. Aspettano questo file ${COSA_ASPETTA[f.tema]}.`;

export const RigheCosaManca = ({
  file,
  carica,
  io = "",
}: {
  file: FileManca[];
  /** name of who is looking */
  io?: string;
  /** link to Carica file (Controlli area) */
  carica: boolean;
}) =>
  file.length === 0 ? null : (
    <div
      role="note"
      aria-label="File che mancano"
      className="rounded-xl border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-950"
    >
      <div className="font-semibold">
        {file.length === 1
          ? "Un numero aspetta un file"
          : `Alcuni numeri aspettano ${file.length} file`}
      </div>
      <ul className="mt-1 flex flex-col gap-1">
        {file.map((f) => {
          const s = carica
            ? daScadenza(
                {
                  cosa: f.cosa,
                  scadenza: f.entro,
                  stato: "",
                  dettaglio: f.dettaglio,
                },
                f.chiave,
              )
            : null;
          return (
            <li key={f.chiave}>
              {frase(f, io)}{" "}
              {s && (
                <Link
                  to={`/controlli/carica-file?tipo=${s.tipo}&data=${encodeURIComponent(s.sotto)}`}
                  className="font-semibold text-pa-blu underline"
                >
                  Carica
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );

export const CosaMancaFile = ({ temi }: { temi: TemaFile[] }) => {
  const sca = useRighe<DatiCosa>("SCA");
  const ruolo = useRuolo();
  const { identity } = useGetIdentity();
  if (!sca.data) return null;
  return (
    <RigheCosaManca
      file={cosaManca(sca.data.righe, temi, oggiLocale())}
      carica={!!ruolo.data?.controlli}
      io={identity?.fullName ?? ""}
    />
  );
};
