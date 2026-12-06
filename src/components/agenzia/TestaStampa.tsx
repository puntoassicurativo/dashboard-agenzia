import logo from "@/assets/punto_assicurativo.svg";

import { dataIt } from "./esportaDati";

/** Plan v5 block 12: head of every printed sheet: logo, title, filters, date of the data, who printed it and when. */
export const TestaStampa = ({
  titolo,
  filtri,
  datiAl,
  chi,
  onLogo,
}: {
  titolo: string;
  filtri?: string;
  datiAl?: string;
  chi: string;
  onLogo: () => void;
}) => (
  <div className="testa-stampa">
    <img src={logo} alt="Punto Assicurativo" onLoad={onLogo} />
    <div className="testa-stampa-testo">
      <div className="testa-stampa-titolo">{titolo}</div>
      {filtri && <div>{filtri}</div>}
      <div>
        {datiAl ? `dati al ${datiAl}, ` : ""}stampato il {dataIt(new Date())}
        {chi ? ` da ${chi}` : ""}
      </div>
    </div>
  </div>
);
