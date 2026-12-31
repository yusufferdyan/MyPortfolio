-- Database untuk like, komentar, dan unduhan.
-- Tempel seluruh isi file ini di Supabase: SQL Editor > New query > Run.
-- Aman dijalankan ulang, data lama tidak hilang.

create table if not exists public.suka (
  karya_id text not null,
  pengunjung uuid not null,
  dibuat timestamptz not null default now(),
  primary key (karya_id, pengunjung)
);
create table if not exists public.unduhan (
  karya_id text not null,
  pengunjung uuid not null,
  jumlah integer not null default 1,
  dibuat timestamptz not null default now(),
  terakhir timestamptz not null default now(),
  primary key (karya_id, pengunjung)
);
create table if not exists public.komentar (
  id bigint generated always as identity primary key,
  karya_id text not null,
  pengunjung uuid not null,
  nama text not null check (char_length(nama) between 1 and 40),
  isi text not null check (char_length(isi) between 1 and 500),
  sembunyikan boolean not null default false,
  dibuat timestamptz not null default now()
);
create index if not exists suka_dibuat on public.suka (dibuat);
create index if not exists unduhan_dibuat on public.unduhan (dibuat);
create index if not exists komentar_dibuat on public.komentar (dibuat);
create index if not exists komentar_karya on public.komentar (karya_id, dibuat desc);

-- Tabel tertutup untuk publik. Pengunjung hanya bisa lewat fungsi di bawah.
alter table public.suka enable row level security;
alter table public.unduhan enable row level security;
alter table public.komentar enable row level security;
revoke all on public.suka, public.unduhan, public.komentar from anon, authenticated;

create or replace function public.ambil_statistik(p_pengunjung uuid)
returns table (karya_id text, suka bigint, disukai boolean, unduhan bigint, orang bigint, komentar bigint)
language sql stable security definer set search_path = '' as $$
  with s as (
    select x.karya_id, count(*) n, bool_or(x.pengunjung = p_pengunjung) saya from public.suka x group by 1
  ), u as (
    select x.karya_id, sum(x.jumlah)::bigint n, count(*) o from public.unduhan x group by 1
  ), k as (
    select x.karya_id, count(*) n from public.komentar x where not x.sembunyikan group by 1
  ), semua as (
    select s.karya_id from s union select u.karya_id from u union select k.karya_id from k
  )
  select a.karya_id, coalesce(s.n, 0), coalesce(s.saya, false), coalesce(u.n, 0), coalesce(u.o, 0), coalesce(k.n, 0)
  from semua a
  left join s on s.karya_id = a.karya_id
  left join u on u.karya_id = a.karya_id
  left join k on k.karya_id = a.karya_id;
$$;

create or replace function public.atur_suka(p_karya text, p_pengunjung uuid, p_suka boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_karya !~ '^[a-z0-9-]{1,60}$' then raise exception 'karya_tidak_valid'; end if;
  if p_suka then
    -- Rem darurat terhadap banjir otomatis.
    if (select count(*) from public.suka where dibuat > now() - interval '1 minute') >= 200 then
      raise exception 'terlalu_ramai';
    end if;
    insert into public.suka (karya_id, pengunjung) values (p_karya, p_pengunjung) on conflict do nothing;
  else
    delete from public.suka where karya_id = p_karya and pengunjung = p_pengunjung;
  end if;
end $$;

create or replace function public.catat_unduhan(p_karya text, p_pengunjung uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_karya !~ '^[a-z0-9-]{1,60}$' then raise exception 'karya_tidak_valid'; end if;
  if (select count(*) from public.unduhan where dibuat > now() - interval '1 minute') >= 200 then
    raise exception 'terlalu_ramai';
  end if;
  insert into public.unduhan as u (karya_id, pengunjung) values (p_karya, p_pengunjung)
  on conflict (karya_id, pengunjung) do update set jumlah = u.jumlah + 1, terakhir = now();
end $$;

create or replace function public.ambil_komentar(p_karya text)
returns table (id bigint, nama text, isi text, dibuat timestamptz)
language sql stable security definer set search_path = '' as $$
  select k.id, k.nama, k.isi, k.dibuat from public.komentar k
  where k.karya_id = p_karya and not k.sembunyikan
  order by k.dibuat desc limit 200;
$$;

create or replace function public.kirim_komentar(p_karya text, p_pengunjung uuid, p_nama text, p_isi text)
returns table (id bigint, nama text, isi text, dibuat timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if p_karya !~ '^[a-z0-9-]{1,60}$' then raise exception 'karya_tidak_valid'; end if;
  if exists (select 1 from public.komentar k where k.pengunjung = p_pengunjung and k.dibuat > now() - interval '20 seconds') then
    raise exception 'terlalu_cepat';
  end if;
  if (select count(*) from public.komentar k where k.dibuat > now() - interval '1 minute') >= 30 then
    raise exception 'terlalu_ramai';
  end if;
  return query
    insert into public.komentar as k (karya_id, pengunjung, nama, isi)
    values (p_karya, p_pengunjung, btrim(p_nama), btrim(p_isi))
    returning k.id, k.nama, k.isi, k.dibuat;
end $$;

revoke execute on function
  public.ambil_statistik(uuid), public.atur_suka(text, uuid, boolean), public.catat_unduhan(text, uuid),
  public.ambil_komentar(text), public.kirim_komentar(text, uuid, text, text) from public;
grant execute on function
  public.ambil_statistik(uuid), public.atur_suka(text, uuid, boolean), public.catat_unduhan(text, uuid),
  public.ambil_komentar(text), public.kirim_komentar(text, uuid, text, text) to anon, authenticated;


-- ============================================================
-- CMS: isi website, akun admin, dan penyimpanan gambar/lagu
-- ============================================================

create table if not exists public.konten (
  id smallint primary key default 1 check (id = 1),
  isi jsonb not null check (jsonb_typeof(isi) = 'object'),
  diubah timestamptz not null default now()
);
-- Hanya akun yang terdaftar di sini yang bisa mengubah isi.
-- Mendaftar atau login saja tidak cukup untuk menjadi admin.
create table if not exists public.admin (
  pengguna uuid primary key references auth.users (id) on delete cascade
);
alter table public.konten enable row level security;
alter table public.admin enable row level security;
revoke all on public.konten, public.admin from anon, authenticated;

create or replace function public.saya_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin where pengguna = auth.uid());
$$;

create or replace function public.ambil_konten()
returns jsonb language sql stable security definer set search_path = '' as $$
  select isi from public.konten where id = 1;
$$;

create or replace function public.simpan_konten(p_isi jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.saya_admin() then raise exception 'bukan_admin'; end if;
  insert into public.konten (id, isi) values (1, p_isi)
  on conflict (id) do update set isi = excluded.isi, diubah = now();
end $$;

create or replace function public.admin_komentar()
returns table (id bigint, karya_id text, nama text, isi text, sembunyikan boolean, dibuat timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.saya_admin() then raise exception 'bukan_admin'; end if;
  return query select k.id, k.karya_id, k.nama, k.isi, k.sembunyikan, k.dibuat
    from public.komentar k order by k.dibuat desc limit 500;
end $$;

create or replace function public.admin_atur_komentar(p_id bigint, p_sembunyikan boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.saya_admin() then raise exception 'bukan_admin'; end if;
  update public.komentar set sembunyikan = p_sembunyikan where id = p_id;
end $$;

create or replace function public.admin_hapus_komentar(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.saya_admin() then raise exception 'bukan_admin'; end if;
  delete from public.komentar where id = p_id;
end $$;

revoke execute on function
  public.saya_admin(), public.ambil_konten(), public.simpan_konten(jsonb), public.admin_komentar(),
  public.admin_atur_komentar(bigint, boolean), public.admin_hapus_komentar(bigint) from public, anon;
grant execute on function public.ambil_konten() to anon, authenticated;
grant execute on function
  public.saya_admin(), public.simpan_konten(jsonb), public.admin_komentar(),
  public.admin_atur_komentar(bigint, boolean), public.admin_hapus_komentar(bigint) to authenticated;

-- Tempat gambar dan lagu. Semua orang bisa melihat, hanya admin yang bisa mengunggah atau menghapus.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/webp', 'image/png', 'image/jpeg', 'image/gif', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/ogg', 'audio/wav', 'audio/x-wav'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media admin lihat" on storage.objects;
drop policy if exists "media admin unggah" on storage.objects;
drop policy if exists "media admin hapus" on storage.objects;
create policy "media admin lihat" on storage.objects for select to authenticated using (bucket_id = 'media' and public.saya_admin());
create policy "media admin unggah" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.saya_admin());
create policy "media admin hapus" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.saya_admin());
