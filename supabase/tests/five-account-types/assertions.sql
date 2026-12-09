\set ON_ERROR_STOP on
create trigger guard_profile_privileges before insert or update on public.profiles
for each row execute function public.guard_profile_privileges();
create trigger protect_profile_privileges before update on public.profiles
for each row execute function public.prevent_profile_privilege_changes();

-- A forged legacy role must be replaced by the canonical mapping.
set role authenticated;
select set_config('request.jwt.claim.role','authenticated',false);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
insert into public.profiles(id,user_type,role,is_admin,is_verified,is_active,subscription_type)
values ('00000000-0000-0000-0000-000000000001','visitor','merchant',true,true,false,'pro');
reset role;
do $$ begin
  if not exists(select 1 from public.profiles where id='00000000-0000-0000-0000-000000000001'
    and user_type='visitor' and role='user' and is_admin=false and is_verified=false
    and is_active=true and subscription_type='free') then
    raise exception 'visitor privilege derivation failed';
  end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
insert into public.profiles(id,user_type,role) values ('00000000-0000-0000-0000-000000000002','repair_shop','user');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
insert into public.profiles(id,user_type,role) values ('00000000-0000-0000-0000-000000000003','seller','user');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
insert into public.profiles(id,user_type,role) values ('00000000-0000-0000-0000-000000000004','technician','user');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',false);
insert into public.profiles(id,user_type,role) values ('00000000-0000-0000-0000-000000000005','advertiser','merchant');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',false);
insert into public.profiles(id,user_type,role) values ('00000000-0000-0000-0000-000000000006','unknown','admin');
reset role;

do $$ begin
  if (select role from public.profiles where id='00000000-0000-0000-0000-000000000002') <> 'merchant'
    or (select role from public.profiles where id='00000000-0000-0000-0000-000000000003') <> 'merchant'
    or (select role from public.profiles where id='00000000-0000-0000-0000-000000000004') <> 'agent'
    or (select role from public.profiles where id='00000000-0000-0000-0000-000000000005') <> 'user'
    or (select user_type from public.profiles where id='00000000-0000-0000-0000-000000000006') <> 'visitor'
    or (select role from public.profiles where id='00000000-0000-0000-0000-000000000006') <> 'user' then
    raise exception 'five account role mapping failed';
  end if;
end $$;

-- Owner cannot elevate their own account type; the trigger preserves the original value.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
update public.profiles set user_type='seller', role='merchant', is_admin=true
where id='00000000-0000-0000-0000-000000000001';
reset role;
do $$ begin
  if (select user_type from public.profiles where id='00000000-0000-0000-0000-000000000001') <> 'visitor'
     or (select role from public.profiles where id='00000000-0000-0000-0000-000000000001') <> 'user'
     or (select is_admin from public.profiles where id='00000000-0000-0000-0000-000000000001') is true then
    raise exception 'self privilege escalation was not blocked';
  end if;
end $$;

-- Validate the six owner policies under authenticated requests.
insert into public.stores(id,user_id) values
 ('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000003'),
 ('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000004');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
insert into public.items(store_id) values ('10000000-0000-0000-0000-000000000003');
insert into public.listings(user_id) values ('00000000-0000-0000-0000-000000000003');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
insert into public.repair_services(store_id) values ('10000000-0000-0000-0000-000000000004');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
insert into public.repair_shops(user_id) values ('00000000-0000-0000-0000-000000000002');
insert into public.listings(user_id) values ('00000000-0000-0000-0000-000000000002');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',false);
insert into public.listings(user_id) values ('00000000-0000-0000-0000-000000000005');
insert into public.ad_campaigns(advertiser_id,status,payment_status,total_impressions,total_clicks)
values ('00000000-0000-0000-0000-000000000005','draft','pending',0,0);
reset role;

-- Negative tests: each forbidden write must be rejected by RLS.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ begin
  begin insert into public.stores(user_id) values (auth.uid()); raise exception 'visitor unexpectedly inserted store';
  exception when insufficient_privilege then null; end;
  begin insert into public.listings(user_id) values (auth.uid()); raise exception 'visitor unexpectedly inserted listing';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$ begin
  begin insert into public.items(store_id) values ('10000000-0000-0000-0000-000000000003'); raise exception 'repair_shop unexpectedly inserted item';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $$ begin
  begin insert into public.repair_shops(user_id) values (auth.uid()); raise exception 'seller unexpectedly inserted repair shop';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$ begin
  begin insert into public.items(store_id) values ('10000000-0000-0000-0000-000000000004'); raise exception 'technician unexpectedly inserted item';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
