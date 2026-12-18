// 18/12/2026: an invitation or password link of Supabase comes back as "#access_token=...&type=recovery"; the hash
// router needs "#/set-password?access_token=..." to open the page where the person chooses the password
const ritorno = window.location.hash;
if (
  /^#access_token=/.test(ritorno) &&
  /[&?]type=(recovery|invite|signup|magiclink)\b/.test(ritorno)
)
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}#/set-password?${ritorno.slice(1)}`,
  );

export {};
