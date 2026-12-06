-- Agency dashboard, plan v5 block 13 (05/12/2026): "Segnala pagata" on the invoices to pay. A partner or the owner
-- (utile_accesso) says an invoice is paid before the bank statement shows it: the invoice leaves the invoices to pay
-- for 15 days; if after 15 days the bank still does not show the payment, it comes back with a warning. The scheduled
-- agent reads the active rows with the secret key (segnalate.py, switch ACCESO) and never writes here.
-- WRITTEN, NOT APPLIED: it is applied only with the owner's ok, together with the publication of the site.
-- chiave = "<supplier>|<number>|<date>" of the drawer invoice (the same on the site and in the agent).
-- No delete: a mistaken flag is withdrawn with annullata = true. chi, chi_nome and quando are set by the database.

create table if not exists public.fatture_segnalate (
    id uuid primary key default gen_random_uuid(),
    chiave text not null check (char_length(chiave) between 3 and 300),
    importo numeric(12, 2) check (importo is null or abs(importo) < 10000000),
    chi uuid references auth.users (id),
    chi_nome text check (chi_nome is null or char_length(chi_nome) <= 80),
    quando timestamptz not null default now(),
    annullata boolean not null default false
);

-- one active flag per invoice
create unique index if not exists fatture_segnalate_una_attiva
    on public.fatture_segnalate (chiave) where not annullata;

-- who and when always from the database: the browser cannot sign as someone else nor move the date (the 15 days
-- count from here). The name is the first name of the CRM user, for "segnalata pagata da ...".
create or replace function public.fatture_segnalate_firma()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
    if tg_op = 'UPDATE' then
        -- only the withdrawal can change: the flag itself (invoice, amount, who, when) stays as it was
        new.chiave := old.chiave;
        new.importo := old.importo;
        new.chi := old.chi;
        new.chi_nome := old.chi_nome;
        new.quando := old.quando;
        -- a withdrawal is final: a withdrawn flag never comes back (a new flag is a new row)
        new.annullata := old.annullata or coalesce(new.annullata, false);
        return new;
    end if;
    new.chi := auth.uid();
    new.chi_nome := (select s.first_name from public.sales s where s.user_id = auth.uid() limit 1);
    new.quando := now();
    new.annullata := false;
    return new;
end;
$$;
drop trigger if exists fatture_segnalate_firma on public.fatture_segnalate;
create trigger fatture_segnalate_firma
    before insert or update on public.fatture_segnalate
    for each row execute function public.fatture_segnalate_firma();

alter table public.fatture_segnalate enable row level security;
drop policy if exists "fatture_segnalate lettura autorizzati" on public.fatture_segnalate;
create policy "fatture_segnalate lettura autorizzati" on public.fatture_segnalate
    for select to authenticated
    using (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()));
drop policy if exists "fatture_segnalate inserimento autorizzati" on public.fatture_segnalate;
create policy "fatture_segnalate inserimento autorizzati" on public.fatture_segnalate
    for insert to authenticated
    with check (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()));
drop policy if exists "fatture_segnalate ritiro autorizzati" on public.fatture_segnalate;
create policy "fatture_segnalate ritiro autorizzati" on public.fatture_segnalate
    for update to authenticated
    using (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()))
    with check (exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()));
revoke all on public.fatture_segnalate from anon;
revoke all on public.fatture_segnalate from authenticated;
grant select, insert, update on public.fatture_segnalate to authenticated;
