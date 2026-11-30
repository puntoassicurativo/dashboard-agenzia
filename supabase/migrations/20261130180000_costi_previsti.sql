-- Agency dashboard, "Tasse" page: year-end expected costs the partners plan to pay (plan of 30/11/2026, step 3).
-- The authorized users (utile_accesso) add, change or cancel a cost from the page; the scheduled agent reads the
-- active rows with the secret key, finds what has already been paid in the bank statements and lowers the expected
-- taxable profit by what is still to pay. No rows here: the initial ones are written by the agent (private data).
-- No delete: a row is cancelled with annullata = true. chi and quando are set by the database, never by the browser.

create table if not exists public.costi_previsti (
    id uuid primary key default gen_random_uuid(),
    anno integer not null check (anno between 2020 and 2100),
    voce text not null check (char_length(voce) between 1 and 120),
    importo numeric(12, 2) not null check (importo > 0 and importo < 10000000),
    mese integer check (mese is null or mese between 1 and 12),
    cerca text check (cerca is null or char_length(cerca) between 2 and 60),
    pagato_a_mano numeric(12, 2) check (pagato_a_mano is null or (pagato_a_mano >= 0 and pagato_a_mano < 10000000)),
    nota text check (nota is null or char_length(nota) <= 300),
    chi uuid references auth.users (id),
    quando timestamptz not null default now(),
    annullata boolean not null default false
);

-- chi and quando always from the database: the browser cannot sign as someone else nor change the date.
-- Rows written by the agent (secret key, no auth.uid()) keep chi null.
create or replace function public.costi_previsti_firma()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    new.chi := auth.uid();
    new.quando := now();
    return new;
end;
$$;
drop trigger if exists costi_previsti_firma on public.costi_previsti;
create trigger costi_previsti_firma
    before insert or update on public.costi_previsti
    for each row execute function public.costi_previsti_firma();

alter table public.costi_previsti enable row level security;
drop policy if exists "costi_previsti lettura autorizzati" on public.costi_previsti;
create policy "costi_previsti lettura autorizzati" on public.costi_previsti
    for select to authenticated
    using (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()));
drop policy if exists "costi_previsti inserimento autorizzati" on public.costi_previsti;
create policy "costi_previsti inserimento autorizzati" on public.costi_previsti
    for insert to authenticated
    with check (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()));
drop policy if exists "costi_previsti modifica autorizzati" on public.costi_previsti;
create policy "costi_previsti modifica autorizzati" on public.costi_previsti
    for update to authenticated
    using (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()))
    with check (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()));
revoke all on public.costi_previsti from anon;
revoke all on public.costi_previsti from authenticated;
grant select, insert, update on public.costi_previsti to authenticated;
