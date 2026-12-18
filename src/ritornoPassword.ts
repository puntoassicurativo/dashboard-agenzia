// 18/12/2026: an invitation or password link of Supabase comes back as "#/set-password#access_token=...&type=recovery"
// (its redirect plus a second "#"), or as "#access_token=..." on the home page; the password page reads the token only
// after a "?", so the address becomes "#/set-password?access_token=..." before anything reads it
const ritorno = window.location.hash;
const token = ritorno.match(/^#(?:\/set-password#)?(access_token=.*)$/)?.[1];
if (token && /(^|&)type=(recovery|invite|signup|magiclink)(&|$)/.test(token))
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}#/set-password?${token}`,
  );

export {};
