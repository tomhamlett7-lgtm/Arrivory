-- One row per Arrivory account. The email itself lives in auth.users. Already applied to the live database.
create table public.members (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  offers boolean not null default false,
  offers_changed_at timestamptz,
  offers_wording text check (char_length(offers_wording) <= 300)
);
comment on column public.members.offers is 'Agreed to marketing emails. False unless they ticked the box themselves.';
comment on column public.members.offers_wording is 'The exact words they agreed to, kept as proof of consent.';
alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;
grant insert (offers, offers_wording), update (offers, offers_wording) on public.members to authenticated;
create policy "Read your own" on public.members for select to authenticated using ((select auth.uid()) = id);
create policy "Add your own" on public.members for insert to authenticated with check ((select auth.uid()) = id);
create policy "Change your own" on public.members for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create function public.stamp_offers() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.offers is distinct from old.offers then new.offers_changed_at := now(); end if;
  return new;
end $$;
create trigger stamp_offers before insert or update on public.members for each row execute function public.stamp_offers();
revoke execute on function public.stamp_offers() from public, anon, authenticated;

-- Lets someone delete their own account, and nobody else's.
create function public.delete_my_account() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
