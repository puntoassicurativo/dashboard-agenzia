-- General plan of 02-03/12/2026, phase 2: the partners see Agenzia, Soldi and Da fare; the "Controlli" area (uploads,
-- complete invoices with outflows without an invoice, staff, withholdings, mortgages, broker statements, checks and
-- corrections, decade check H, the questions for the studio) is for the users of utile_accesso with controlli = true.
-- Who sees what is enforced here, not only in the menu.
--
-- INERT when applied: the column defaults to true, so every current user keeps everything. It takes effect when the
-- partners' rows are set to false (with the secret key, together with the publication of the new site).

alter table public.utile_accesso add column if not exists controlli boolean not null default true;

-- true when the logged-in user may open the Controlli area
create or replace function public.vede_controlli()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (select 1 from public.utile_accesso a where a.user_id = auth.uid() and a.controlli);
$$;
revoke execute on function public.vede_controlli() from public, anon;
grant execute on function public.vede_controlli() to authenticated, service_role;

-- blocks of the Controlli area; every other block stays readable by all the users of utile_accesso
drop policy if exists "andamento_blocchi solo autorizzati" on public.andamento_blocchi;
create policy "andamento_blocchi solo autorizzati" on public.andamento_blocchi
    for select to authenticated
    using (
        exists (select 1 from public.utile_accesso a where a.user_id = auth.uid())
        and (tipo not in ('ritenute', 'personale', 'studio', 'studio_domande', 'controllo_fatture', 'mutui',
                          'broker_saldi', 'commercialista', 'sub_decadi', 'bollette', 'bonifici', 'estratti',
                          'modello', 'tombale')
             or public.vede_controlli())
    );

-- decade check (H) and broker statements (BRK) go to Controlli; the loss ratio (F) stays with the partners
drop policy if exists "sezioni lettura autenticati" on public.sezione_righe;
create policy "sezioni lettura autenticati" on public.sezione_righe
    for select to authenticated
    using (sezione not in ('F', 'H', 'BRK')
           or (sezione = 'F' and exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()))
           or (sezione in ('H', 'BRK') and public.vede_controlli()));

drop policy if exists "sezioni fatto e nota autenticati" on public.sezione_righe;
create policy "sezioni fatto e nota autenticati" on public.sezione_righe
    for update to authenticated
    using (sezione not in ('F', 'H', 'BRK')
           or (sezione = 'F' and exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()))
           or (sezione in ('H', 'BRK') and public.vede_controlli()))
    with check (sezione not in ('F', 'H', 'BRK')
           or (sezione = 'F' and exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()))
           or (sezione in ('H', 'BRK') and public.vede_controlli()));

drop policy if exists "sezioni info lettura autenticati" on public.sezione_info;
create policy "sezioni info lettura autenticati" on public.sezione_info
    for select to authenticated
    using (sezione not in ('F', 'H', 'BRK')
           or (sezione = 'F' and exists (select 1 from public.utile_accesso a where a.user_id = auth.uid()))
           or (sezione in ('H', 'BRK') and public.vede_controlli()));

-- corrections of the bank movements (checks and corrections)
drop policy if exists "utile_correzioni lettura autorizzati" on public.utile_correzioni;
create policy "utile_correzioni lettura autorizzati" on public.utile_correzioni
    for select to authenticated using (public.vede_controlli());
drop policy if exists "utile_correzioni inserimento autorizzati" on public.utile_correzioni;
create policy "utile_correzioni inserimento autorizzati" on public.utile_correzioni
    for insert to authenticated with check (public.vede_controlli());
drop policy if exists "utile_correzioni modifica autorizzati" on public.utile_correzioni;
create policy "utile_correzioni modifica autorizzati" on public.utile_correzioni
    for update to authenticated using (public.vede_controlli()) with check (public.vede_controlli());

-- uploads (Carica file is inside Controlli)
drop policy if exists "caricamenti lettura soci" on storage.objects;
create policy "caricamenti lettura soci" on storage.objects
    for select to authenticated
    using (bucket_id = 'caricamenti' and public.vede_controlli());
drop policy if exists "caricamenti caricamento soci" on storage.objects;
create policy "caricamenti caricamento soci" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'caricamenti' and (storage.foldername(name))[1] = 'da_scaricare'
                and public.vede_controlli());
drop policy if exists "caricamenti rimozione soci" on storage.objects;
create policy "caricamenti rimozione soci" on storage.objects
    for delete to authenticated
    using (bucket_id = 'caricamenti' and (storage.foldername(name))[1] = 'da_scaricare'
           and public.vede_controlli());
