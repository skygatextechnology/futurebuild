-- Optional private storage bucket for BOQ drawings and CVs.
-- Keep buckets private; upload via a verified Edge Function or authenticated staff session.

insert into storage.buckets (id, name, public)
values ('quotation-uploads', 'quotation-uploads', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('career-cvs', 'career-cvs', false)
on conflict (id) do nothing;