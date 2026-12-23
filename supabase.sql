create table people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  person_id uuid not null references people(id) on delete cascade,
  label text not null,
  file_name text not null,
  file_path text not null,
  mime text,
  size bigint,
  created_at timestamptz not null default now()
);

alter table people enable row level security;
alter table documents enable row level security;

create policy "own people" on people for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own documents" on documents for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

insert into storage.buckets (id, name, public) values ('vault', 'vault', false);

create policy "own files read" on storage.objects for select
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files insert" on storage.objects for insert
  with check (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files delete" on storage.objects for delete
  using (bucket_id = 'vault' and (storage.foldername(name))[1] = auth.uid()::text);
