import { useEffect, useRef, useState } from "react";
import { Form, required, useLogin, useNotify, useTranslate } from "ra-core";
import type { SubmitHandler, FieldValues } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/admin/text-input";
import { Notification } from "@/components/admin/notification";
import { useConfigurationContext } from "@/components/atomic-crm/root/ConfigurationContext.tsx";
import logoAccesso from "@/assets/punto_assicurativo.svg";
import { SSOAuthButton } from "./SSOAuthButton";
import {
  disableEmailPasswordAuthentication,
  googleWorkplaceDomain,
} from "./authConfig";

/**
 * Login page displayed when authentication is enabled and the user is not authenticated.
 *
 * Automatically shown when an unauthenticated user tries to access a protected route.
 * Handles login via authProvider.login() and displays error notifications on failure.
 *
 * @see {@link https://marmelab.com/shadcn-admin-kit/docs/loginpage LoginPage documentation}
 * @see {@link https://marmelab.com/shadcn-admin-kit/docs/security Security documentation}
 */
export const LoginPage = (props: { redirectTo?: string }) => {
  const { title } = useConfigurationContext();
  const { redirectTo } = props;
  const [loading, setLoading] = useState(false);
  const hasDisplayedRecoveryNotification = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();
  const login = useLogin();
  const notify = useNotify();
  const translate = useTranslate();

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const shouldNotify = searchParams.get("passwordRecoveryEmailSent") === "1";

    if (!shouldNotify || hasDisplayedRecoveryNotification.current) {
      return;
    }

    hasDisplayedRecoveryNotification.current = true;
    notify("crm.auth.recovery_email_sent", {
      type: "success",
      messageArgs: {
        _: "If you're a registered user, you should receive a password recovery email shortly.",
      },
    });

    searchParams.delete("passwordRecoveryEmailSent");
    const nextSearch = searchParams.toString();
    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : "",
      },
      { replace: true },
    );
  }, [location.pathname, location.search, navigate, notify]);

  const handleSubmit: SubmitHandler<FieldValues> = (values) => {
    setLoading(true);
    login(values, redirectTo)
      .then(() => {
        setLoading(false);
      })
      .catch((error) => {
        setLoading(false);
        notify(
          typeof error === "string"
            ? error
            : typeof error === "undefined" || !error.message
              ? "ra.auth.sign_in_error"
              : error.message,
          {
            type: "error",
            messageArgs: {
              _:
                typeof error === "string"
                  ? error
                  : error && error.message
                    ? error.message
                    : undefined,
            },
          },
        );
      });
  };

  // Plan v5 block 1 (05/12/2026): one centred column on phone and PC, the agency logo large on top, Italian texts.
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-[360px]">
          <div className="flex flex-col items-center">
            <img
              className="h-[150px] w-auto"
              src={logoAccesso}
              alt={title}
              data-testid="logo-accesso"
            />
            <p className="mt-6 mb-8 text-center text-[15px] leading-snug text-muted-foreground">
              Dashboard dell'agenzia
            </p>
          </div>
          {disableEmailPasswordAuthentication ? null : (
            <Form className="space-y-4" onSubmit={handleSubmit}>
              <TextInput
                label="Email"
                source="email"
                type="email"
                autoComplete="email"
                placeholder="nome@esempio.it"
                inputClassName="h-12 rounded-xl px-4 text-[15px] placeholder:text-slate-400"
                validate={required()}
              />
              <TextInput
                label="Password"
                source="password"
                type="password"
                autoComplete="current-password"
                inputClassName="h-12 rounded-xl px-4 text-[15px] placeholder:text-slate-400"
                validate={required()}
              />
              <Button
                type="submit"
                className="mt-2 h-12 w-full cursor-pointer rounded-xl text-base font-bold"
                disabled={loading}
              >
                Entra
              </Button>
            </Form>
          )}
          {googleWorkplaceDomain ? (
            <SSOAuthButton
              className="mt-4 w-full"
              domain={googleWorkplaceDomain}
            >
              {translate("crm.auth.sign_in_google_workspace", {
                _: "Sign in with Google Workplace",
              })}
            </SSOAuthButton>
          ) : null}
          {disableEmailPasswordAuthentication ? null : (
            <Link
              to={"/forgot-password"}
              className="mt-5 block text-center text-sm font-semibold text-pa-blu hover:underline"
            >
              Password dimenticata?
            </Link>
          )}
        </div>
      </div>
      <p className="pb-8 text-center text-xs text-slate-400">
        Punto Assicurativo · Vittoria Assicurazioni
      </p>
      <Notification />
    </div>
  );
};
