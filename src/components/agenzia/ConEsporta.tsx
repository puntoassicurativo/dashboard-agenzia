import { useGetIdentity } from "ra-core";
import type { ReactNode } from "react";

import { useAccessoUtile } from "./accesso";
import { EsportaPermesso } from "./esportaPermesso";

/** Plan v5 block 12: Esporta for the users in utile_accesso (owner and partners), mounted once in both layouts. */
export const ConEsporta = ({ children }: { children: ReactNode }) => {
  const accesso = useAccessoUtile();
  const { identity } = useGetIdentity();
  return (
    <EsportaPermesso.Provider
      value={{
        attivo: accesso.data === true,
        chi: identity?.fullName ?? "",
      }}
    >
      {children}
    </EsportaPermesso.Provider>
  );
};
