-- Run once in Supabase SQL Editor AFTER creating your staff user in Authentication -> Users.
-- Replace the placeholder email below with your real Supabase Auth admin email.

insert into public.user_roles (user_id, role)
select id, 'admin'
from auth.users
where email = 'admin@futurebuild-demo.ae'
on conflict (user_id) do update set role = 'admin';