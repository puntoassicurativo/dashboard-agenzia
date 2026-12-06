import { Suspense, type ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Notification } from "@/components/admin/notification";
import { Error } from "@/components/admin/error";

import { useConfigurationLoader } from "../root/useConfigurationLoader";
import Header from "./Header";
import { MenuLato } from "../../agenzia/MenuLato";
import { ConNomi } from "../../agenzia/nomi";
import { ConEsporta } from "../../agenzia/ConEsporta";
import { Attesa } from "../../agenzia/Attesa";

export const Layout = ({ children }: { children: ReactNode }) => {
  useConfigurationLoader();
  return (
    <>
      {/* plan v5 block 2: full-height blue menu on the left, white header and light grey page on the right */}
      <div className="flex min-h-screen bg-background">
        <MenuLato />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main className="flex-1 min-w-0 px-7 pt-6 pb-8" id="main-content">
            <ErrorBoundary FallbackComponent={Error}>
              <Suspense fallback={<Attesa />}>
                <ConEsporta>
                  <ConNomi>{children}</ConNomi>
                </ConEsporta>
              </Suspense>
            </ErrorBoundary>
          </main>
        </div>
      </div>
      <Notification />
    </>
  );
};
