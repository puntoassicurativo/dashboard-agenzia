/**
 * Plan v5 block 12: who may export (decided 04/12/2026: the owner and the partners, i.e. the users in utile_accesso)
 * and the name printed on the PDF. Default "no": a page outside the layout (and every test that does not ask for it)
 * shows no Esporta button.
 */
import { createContext, useContext } from "react";

export interface PermessoEsporta {
  attivo: boolean;
  /** full name of the user, printed on the PDF ("stampato il ... da ...") */
  chi: string;
}

export const EsportaPermesso = createContext<PermessoEsporta>({
  attivo: false,
  chi: "",
});

export const usePermessoEsporta = (): PermessoEsporta =>
  useContext(EsportaPermesso);
