/**
 * Plan v5 of 05/12/2026, block 15: the person's menu in the round button with the initial, top right, on the computer
 * AND on the phone (before, the phone header had no round button and the logout was two taps away in Altro). Inside:
 * name and role, Profilo, Cambia password (a confirmation first: it mails a link to choose the new password, the same
 * edge function update_password of the profile page), Esci in red. The phone bar at the bottom does not change.
 * No names in the code: the name comes from the CRM identity, the role from utile_accesso.
 */
import { useMutation } from "@tanstack/react-query";
import { KeyRound, LogOut, User } from "lucide-react";
import { useDataProvider, useGetIdentity, useLogout, useNotify } from "ra-core";
import { useState } from "react";
import { Link } from "react-router";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { CrmDataProvider } from "../atomic-crm/providers/types";
import { type Ruolo, useRuolo } from "./accesso";

/** Pure: the word under the name. Controlli = the owner's full access, utile_accesso = partner, otherwise staff. */
export const ruoloPersona = (ruolo: Ruolo | undefined): string =>
  !ruolo
    ? ""
    : ruolo.controlli
      ? "accesso completo"
      : ruolo.socio
        ? "socio"
        : "collega";

/** Pure: the initial in the round button (first letter of the name, upper case; "?" while the name is not there). */
export const iniziale = (nome: string | undefined | null): string =>
  (nome ?? "").trim().charAt(0).toUpperCase() || "?";

export const MenuPersona = ({
  profilo,
  className = "",
}: {
  /** the profile page: /profile on the computer, /settings on the phone (the phone has no /profile) */
  profilo: string;
  className?: string;
}) => {
  const { identity } = useGetIdentity();
  const ruolo = useRuolo();
  const logout = useLogout();
  const notify = useNotify();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [aperto, setAperto] = useState(false);
  const [chiedi, setChiedi] = useState(false);

  const password = useMutation({
    mutationFn: async () => {
      if (!identity) throw new Error("utente non trovato");
      return dataProvider.updatePassword(identity.id);
    },
    onSuccess: () => {
      setChiedi(false);
      notify("crm.profile.password_reset_sent", {
        messageArgs: {
          _: "Ti abbiamo mandato una mail per reimpostare la password",
        },
      });
    },
    onError: () => {
      setChiedi(false);
      notify("Mail non partita: riprova fra qualche minuto.", {
        type: "error",
      });
    },
  });

  const nome = identity?.fullName ?? "";
  const sotto = ruoloPersona(ruolo.data);

  return (
    <>
      <DropdownMenu open={aperto} onOpenChange={setAperto}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className={`relative h-9 w-9 shrink-0 rounded-full p-0 ${className}`}
            aria-label={nome ? `Menu di ${nome}` : "Menu della persona"}
          >
            <Avatar className="h-9 w-9">
              <AvatarImage src={identity?.avatar} role="presentation" />
              <AvatarFallback className="bg-pa-blu! text-white font-bold">
                {iniziale(nome)}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-60" align="end">
          <DropdownMenuLabel className="font-normal">
            <span className="block text-sm font-semibold leading-tight">
              {nome}
            </span>
            {sotto && (
              <span className="block text-xs text-muted-foreground">
                {sotto}
              </span>
            )}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild className="min-h-11 md:min-h-0">
            <Link to={profilo} className="flex items-center gap-2">
              <User />
              Profilo
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer md:min-h-0"
            onSelect={() => setChiedi(true)}
          >
            <KeyRound />
            Cambia password
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="min-h-11 cursor-pointer text-pa-rosso focus:text-pa-rosso md:min-h-0 [&_svg]:text-pa-rosso!"
            onSelect={() => logout()}
          >
            <LogOut />
            Esci
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={chiedi} onOpenChange={setChiedi}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cambia password</DialogTitle>
            <DialogDescription>
              Ti mandiamo una mail con il link per scegliere la password nuova,
              all'indirizzo con cui entri nella dashboard. Fino a quando non la
              cambi resta valida quella di adesso.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChiedi(false)}>
              No
            </Button>
            <Button
              onClick={() => password.mutate()}
              disabled={password.isPending}
            >
              {password.isPending ? "Mando..." : "Sì, mandala"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
