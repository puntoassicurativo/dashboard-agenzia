import { Error } from "@/components/admin/error";
import { Notification } from "@/components/admin/notification";
import { Suspense, type ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { Campanella } from "../../agenzia/Campanella";
import { ModoRiservato } from "../../agenzia/ModoRiservato";
import { MenuPersona } from "../../agenzia/MenuPersona";
import { useConfigurationLoader } from "../root/useConfigurationLoader";
import { MobileNavigation } from "./MobileNavigation";
import { PullToRefresh } from "./PullToRefresh";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { Link } from "react-router";
import { ConNomi } from "../../agenzia/nomi";
import { ConEsporta } from "../../agenzia/ConEsporta";
import { Attesa } from "../../agenzia/Attesa";
import marchio from "@/assets/punto_assicurativo_marchio.svg";

export const MobileLayout = ({ children }: { children: ReactNode }) => {
  useConfigurationLoader();
  const { title } = useConfigurationContext();
  return (
    <>
      <PullToRefresh />
      {/* plan v5 block 2: white header with the PA mark and the two-colour name, the bell on the right */}
      <header className="h-14 bg-white border-b border-border flex items-center px-4 gap-2 print:hidden">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2 no-underline"
          aria-label={title}
        >
          <img className="h-8 w-auto shrink-0" src={marchio} alt="" />
          <span className="truncate text-[15px] font-bold leading-none tracking-[0.01em]">
            <span className="text-pa-verde">PUNTO</span>{" "}
            <span className="text-pa-blu">ASSICURATIVO</span>
          </span>
        </Link>
        <ModoRiservato className="ml-auto" />
        <Campanella />
        {/* plan v5 block 15: the person's menu also on the phone; the bottom bar stays as it is */}
        <MenuPersona profilo="/settings" />
      </header>
      <div className="fixed inset-0 -z-10 bg-background" aria-hidden />
      <ErrorBoundary FallbackComponent={Error}>
        <Suspense fallback={<Attesa />}>
          <ConEsporta>
            <ConNomi>{children}</ConNomi>
          </ConEsporta>
        </Suspense>
      </ErrorBoundary>
      <MobileNavigation />
      <Notification mobileOffset={{ bottom: "72px" }} />
    </>
  );
};
