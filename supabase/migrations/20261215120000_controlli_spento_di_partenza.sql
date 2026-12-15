-- December corrections, block 6 (15/12/2026): a NEW row of utile_accesso no longer opens the Controlli area by itself.
-- The column was added on 03/12/2026 with default true (20261203120000_controlli_riservati.sql) so that nobody lost
-- anything; now the partners' rows say false and the owner's row says true explicitly, so the default can be the safe one.
-- The site reads only an explicit true (accesso.tsx, ruoloDa).
--
-- INERT for the existing rows: only the default changes, no row is updated.

alter table public.utile_accesso alter column controlli set default false;
