import type {
  CoreAdminProps,
  AuthProvider,
  DashboardComponent,
  LayoutComponent,
} from "ra-core";
import { CustomRoutes, localStorageStore, Resource } from "ra-core";
import { useEffect, useMemo, useState } from "react";
import { Navigate, Route } from "react-router";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { Admin } from "@/components/admin/admin";
import { ForgotPasswordPage } from "@/components/supabase/forgot-password-page";
import { SetPasswordPage } from "@/components/supabase/set-password-page";
import { OAuthConsentPage } from "@/components/supabase/oauth-consent-page";

import { Dashboard } from "../dashboard/Dashboard";
import { MobileDashboard } from "../dashboard/MobileDashboard";
import { Layout } from "../layout/Layout";
import { MobileLayout } from "../layout/MobileLayout";
import { SignupPage } from "../login/SignupPage";
import { ConfirmationRequired } from "../login/ConfirmationRequired";
import { DaFarePagina } from "../../agenzia/DaFarePagina";
import {
  PaginaVecchia,
  PerSoci,
  VecchiaAmministrazione,
  VecchiaContabilita,
  VecchiaSezione,
} from "../../agenzia/Indirizzi";
import { Altro } from "../../agenzia/Altro";
import { ControlliPagina } from "../../agenzia/Controlli";
import { FattureSoci } from "../../agenzia/FattureSoci";
import { SimulaTassePagina } from "../../agenzia/SimulaTassePagina";
import { Soldi } from "../../agenzia/Soldi";
import { CruscottoDettaglio } from "../../agenzia/CruscottoDettaglio";
import {
  getAuthProvider as defaultAuthProviderBuilder,
  getDataProvider as defaultDataProviderBuilder,
} from "../providers/supabase";
import { SettingsPageMobile } from "../settings/SettingsPageMobile";
import { ProfilePage } from "../settings/ProfilePage";
import {
  CONFIGURATION_STORE_KEY,
  type ConfigurationContextValue,
} from "./ConfigurationContext";
import type { CrmDataProvider } from "../providers/types";
import {
  defaultCompanySectors,
  defaultCurrency,
  defaultDarkModeLogo,
  defaultDealCategories,
  defaultDealPipelineStatuses,
  defaultDealStages,
  defaultLightModeLogo,
  defaultNoteStatuses,
  defaultTaskTypes,
  defaultTitle,
} from "./defaultConfiguration";
import { i18nProvider as defaulti18nProvider } from "../providers/commons/i18nProvider";
import { StartPage } from "../login/StartPage.tsx";
import { useIsMobile } from "@/hooks/use-mobile.ts";

const defaultStore = localStorageStore(undefined, "CRM");

export type CRMProps = {
  dataProvider?: CrmDataProvider;
  authProvider?: AuthProvider;
  i18nProvider?: CoreAdminProps["i18nProvider"];
  disableTelemetry?: boolean;
  store?: CoreAdminProps["store"];
  dashboard?: DashboardComponent;
  layout?: LayoutComponent;
} & Partial<ConfigurationContextValue>;

/**
 * CRM Component
 *
 * This component sets up and renders the main CRM application using `ra-core`. It provides
 * default configurations and themes but allows for customization through props. The component
 * seeds the store with any custom prop values for backwards compatibility.
 *
 * @param {LabeledValue[]} companySectors - The list of company sectors used in the application.
 * @param {string} currency - The ISO 4217 currency code used to format monetary values (e.g. "USD", "EUR", "GBP").
 * @param {RaThemeOptions} darkTheme - The theme to use when the application is in dark mode.
 * @param {LabeledValue[]} dealCategories - The categories of deals used in the application.
 * @param {string[]} dealPipelineStatuses - The statuses of deals in the pipeline used in the application.
 * @param {DealStage[]} dealStages - The stages of deals used in the application.
 * @param {RaThemeOptions} lightTheme - The theme to use when the application is in light mode.
 * @param {string} darkModeLogo - Logo shown in dark mode and on the auth pages. Must be an imported asset, an absolute URL, or a data URI — never a route-relative path like "./logos/x.svg", which breaks on nested routes such as /oauth/consent (issue #291).
 * @param {string} lightModeLogo - Logo shown in light mode. Same rule as darkModeLogo: imported asset, absolute URL, or data URI only.
 * @param {NoteStatus[]} noteStatuses - The statuses of notes used in the application.
 * @param {LabeledValue[]} taskTypes - The types of tasks used in the application.
 * @param {string} title - The title of the CRM application.
 *
 * @returns {JSX.Element} The rendered CRM application.
 *
 * @example
 * // Basic usage of the CRM component
 * import { CRM } from '@/components/atomic-crm/dashboard/CRM';
 *
 * const App = () => (
 *     <CRM
 *         darkModeLogo="https://example.com/logo-dark.svg"
 *         lightModeLogo="https://example.com/logo-light.svg"
 *         title="My Custom CRM"
 *         lightTheme={{
 *             ...defaultTheme,
 *             palette: {
 *                 primary: { main: '#0000ff' },
 *             },
 *         }}
 *     />
 * );
 *
 * export default App;
 */
export const CRM = ({
  companySectors = defaultCompanySectors,
  currency = defaultCurrency,
  dealCategories = defaultDealCategories,
  dealPipelineStatuses = defaultDealPipelineStatuses,
  dealStages = defaultDealStages,
  darkModeLogo = defaultDarkModeLogo,
  lightModeLogo = defaultLightModeLogo,
  noteStatuses = defaultNoteStatuses,
  taskTypes = defaultTaskTypes,
  title = defaultTitle,
  dataProvider = defaultDataProviderBuilder(),
  authProvider = defaultAuthProviderBuilder(),
  i18nProvider = defaulti18nProvider,
  store = defaultStore,
  disableTelemetry,
  ...rest
}: CRMProps) => {
  useEffect(() => {
    if (
      disableTelemetry ||
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      typeof window.location === "undefined" ||
      typeof Image === "undefined"
    ) {
      return;
    }
    const img = new Image();
    img.src = `https://atomic-crm-telemetry.marmelab.com/atomic-crm-telemetry?domain=${window.location.hostname}`;
  }, [disableTelemetry]);

  // Seed the store with CRM prop values if not already stored
  // (backwards compatibility for prop-based config)
  useEffect(() => {
    if (!store.getItem(CONFIGURATION_STORE_KEY)) {
      store.setItem(CONFIGURATION_STORE_KEY, {
        companySectors,
        currency,
        dealCategories,
        dealPipelineStatuses,
        dealStages,
        noteStatuses,
        taskTypes,
        title,
        darkModeLogo,
        lightModeLogo,
      } satisfies ConfigurationContextValue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  const isMobile = useIsMobile();

  // on login, pre-fetch the configuration to avoid a flickering
  // when accessing the app for the first time
  const wrappedAuthProvider = useMemo<AuthProvider>(
    () => ({
      ...authProvider,
      login: async (params: any) => {
        const result = await authProvider.login(params);
        try {
          const config = await dataProvider.getConfiguration();
          if (Object.keys(config).length > 0) {
            store.setItem(CONFIGURATION_STORE_KEY, config);
          }
        } catch {
          // Non-critical: config will load via useConfigurationLoader
        }
        return result;
      },
      handleCallback: async (params: any) => {
        if (!authProvider.handleCallback) {
          throw new Error(
            "handleCallback is not implemented in the authProvider",
          );
        }
        const result = await authProvider.handleCallback(params);
        try {
          const config = await dataProvider.getConfiguration();
          if (Object.keys(config).length > 0) {
            store.setItem(CONFIGURATION_STORE_KEY, config);
          }
        } catch {
          // Non-critical: config will load via useConfigurationLoader
        }
        return result;
      },
      logout: async (params: any) => {
        try {
          store.removeItem(CONFIGURATION_STORE_KEY);
        } catch {
          // Ignore
        }
        return authProvider.logout(params);
      },
    }),
    [authProvider, dataProvider, store],
  );

  const ResponsiveAdmin = isMobile ? MobileAdmin : DesktopAdmin;

  return (
    <ResponsiveAdmin
      dataProvider={dataProvider}
      authProvider={wrappedAuthProvider}
      i18nProvider={i18nProvider}
      store={store}
      loginPage={StartPage}
      requireAuth
      disableTelemetry
      {...rest}
    />
  );
};

// Agency pages after the simplification plan of 21/11/2026 (P4), the same on the computer and on the phone.
// Partners: Cruscotto, Fatture, Utile e costi, Tasse, Carica file; everyone: Da fare. Old addresses open the new pages.
// General plan of 02-03/12/2026 (phase 2): partners Agenzia, Soldi, Da fare; the owner also Controlli; the staff Da fare.
// The pages of before (Utile e costi, Tasse, Carica file and the older ones) open their new place.
const rottePagineNuove = [
  <Route
    key="cd"
    path="/cruscotto/:voce"
    element={
      <PerSoci>
        <CruscottoDettaglio />
      </PerSoci>
    }
  />,
  <Route
    key="so"
    path="/soldi"
    element={
      <PerSoci>
        <Soldi />
      </PerSoci>
    }
  />,
  <Route
    key="sos"
    path="/soldi/simula"
    element={
      <PerSoci>
        <SimulaTassePagina />
      </PerSoci>
    }
  />,
  <Route
    key="f"
    path="/fatture"
    element={
      <PerSoci>
        <FattureSoci />
      </PerSoci>
    }
  />,
  <Route key="co" path="/controlli" element={<ControlliPagina />} />,
  <Route key="cov" path="/controlli/:voce" element={<ControlliPagina />} />,
  <Route key="al" path="/altro" element={<Altro />} />,
  <Route key="df" path="/da-fare" element={<DaFarePagina />} />,
  // old addresses
  <Route
    key="uc"
    path="/utile-costi"
    element={<PaginaVecchia base="utile-costi" />}
  />,
  <Route
    key="ucv"
    path="/utile-costi/:voce"
    element={<PaginaVecchia base="utile-costi" />}
  />,
  <Route key="t" path="/tasse" element={<PaginaVecchia base="tasse" />} />,
  <Route
    key="tv"
    path="/tasse/:voce"
    element={<PaginaVecchia base="tasse" />}
  />,
  <Route
    key="cf"
    path="/carica-file"
    element={<PaginaVecchia base="carica-file" />}
  />,
  <Route
    key="a"
    path="/andamento"
    element={<Navigate to="/soldi" replace />}
  />,
  <Route key="c" path="/contabilita" element={<VecchiaContabilita />} />,
  <Route key="cv" path="/contabilita/:voce" element={<VecchiaContabilita />} />,
  <Route
    key="am"
    path="/amministrazione"
    element={<VecchiaAmministrazione />}
  />,
  <Route
    key="amv"
    path="/amministrazione/:voce"
    element={<VecchiaAmministrazione />}
  />,
  <Route key="s" path="/sezioni" element={<VecchiaSezione />} />,
  <Route key="sv" path="/sezioni/:lettera" element={<VecchiaSezione />} />,
];

const DesktopAdmin = (
  props: CoreAdminProps & {
    dashboard?: DashboardComponent;
    layout?: LayoutComponent;
  },
) => {
  return (
    <Admin
      layout={props.layout ?? Layout}
      dashboard={props.dashboard ?? Dashboard}
      {...props}
    >
      <CustomRoutes noLayout>
        <Route path={SignupPage.path} element={<SignupPage />} />
        <Route
          path={ConfirmationRequired.path}
          element={<ConfirmationRequired />}
        />
        <Route path={SetPasswordPage.path} element={<SetPasswordPage />} />
        <Route
          path={ForgotPasswordPage.path}
          element={<ForgotPasswordPage />}
        />
        <Route path={OAuthConsentPage.path} element={<OAuthConsentPage />} />
      </CustomRoutes>

      <CustomRoutes>
        <Route path={ProfilePage.path} element={<ProfilePage />} />
        {rottePagineNuove}
      </CustomRoutes>
      {/* review R044/R105 (23/11/2026): the Atomic CRM pages (contacts, companies, deals, users, settings, import,
          changelog) have no route in the agency dashboard; the resources stay registered for the CRM internals */}
      <Resource name="deals" />
      <Resource name="contacts" />
      <Resource name="companies" />
      <Resource name="contact_notes" />
      <Resource name="deal_notes" />
      <Resource name="tasks" />
      <Resource name="sales" />
      <Resource name="tags" />
    </Admin>
  );
};

// react-admin resources whose queries may be kept offline on the phone (query key starts with the resource name)
const RISORSE_CRM = [
  "contacts",
  "companies",
  "deals",
  "tasks",
  "contact_notes",
  "deal_notes",
  "sales",
  "tags",
];

const MobileAdmin = (
  props: CoreAdminProps & {
    dashboard?: DashboardComponent;
    layout?: LayoutComponent;
  },
) => {
  // created once (review R102): a new client at every render reloaded every query on the phone
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 1000 * 60 * 60 * 24, // 24 hours
            networkMode: "offlineFirst",
          },
          mutations: {
            networkMode: "offlineFirst",
          },
        },
      }),
  );
  const [asyncStoragePersister] = useState(() =>
    createAsyncStoragePersister({
      storage: localStorage,
    }),
  );

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        // 15/11/2026: the phone saves the query cache as JSON in localStorage. Agency data (Map objects in the
        // Andamento pages, partners' figures) came back broken when the app was reopened ("attive.get is not a
        // function", whole page down) and should not sit on the phone anyway. Only the CRM resources are kept;
        // the buster drops the broken cache already saved on the phones.
        buster: "agenzia-2026-11-15",
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            query.state.status === "success" &&
            typeof query.queryKey[0] === "string" &&
            RISORSE_CRM.includes(query.queryKey[0]),
        },
      }}
    >
      <Admin
        queryClient={queryClient}
        layout={props.layout ?? MobileLayout}
        dashboard={props.dashboard ?? MobileDashboard}
        {...props}
      >
        <CustomRoutes noLayout>
          <Route path={SignupPage.path} element={<SignupPage />} />
          <Route
            path={ConfirmationRequired.path}
            element={<ConfirmationRequired />}
          />
          <Route path={SetPasswordPage.path} element={<SetPasswordPage />} />
          <Route
            path={ForgotPasswordPage.path}
            element={<ForgotPasswordPage />}
          />
          <Route path={OAuthConsentPage.path} element={<OAuthConsentPage />} />
        </CustomRoutes>
        <CustomRoutes>
          <Route
            path={SettingsPageMobile.path}
            element={<SettingsPageMobile />}
          />
          {rottePagineNuove}
        </CustomRoutes>
        {/* review R044/R105: no Atomic CRM pages on the phone either */}
        <Resource name="contacts" />
        <Resource name="companies" />
        <Resource name="tasks" />
      </Admin>
    </PersistQueryClientProvider>
  );
};
