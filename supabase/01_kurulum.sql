-- =====================================================================
-- MASİF DEKORASYON – İŞ TAKİP  |  Veritabanı kurulumu (Supabase)
-- Supabase panelinde: SQL Editor → New query → bu dosyanın tamamını
-- yapıştırın → Run. Tekrar çalıştırmak güvenlidir (mevcut veriyi silmez).
-- =====================================================================

-- ---------- Kullanıcı profilleri ve roller ----------
create table if not exists public.profiller (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  ad_soyad   text not null default '',
  rol        text not null default 'bekliyor'
             check (rol in ('yonetici','editor','izleyici','bekliyor')),
  aktif      boolean not null default true,
  olusturma  timestamptz not null default now()
);

create or replace function public.benim_rolum() returns text
language sql stable security definer set search_path = '' as $$
  select rol from public.profiller where id = auth.uid() and aktif
$$;
create or replace function public.okuyabilir() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.benim_rolum() in ('yonetici','editor','izleyici'), false)
$$;
create or replace function public.yazabilir() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.benim_rolum() in ('yonetici','editor'), false)
$$;
create or replace function public.yonetici_mi() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.benim_rolum() = 'yonetici', false)
$$;

-- Yeni kullanıcı oluşunca profil açılır. Sistemdeki ilk kullanıcı yönetici olur,
-- sonrakiler yönetici rol verene kadar "bekliyor" durumunda kalır (hiçbir veriyi göremez).
create or replace function public.yeni_kullanici() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiller (id, email, ad_soyad, rol)
  values (new.id, coalesce(new.email,''),
          coalesce(new.raw_user_meta_data->>'ad_soyad',''),
          case when exists (select 1 from public.profiller) then 'bekliyor' else 'yonetici' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists yeni_kullanici_tetik on auth.users;
create trigger yeni_kullanici_tetik after insert on auth.users
  for each row execute function public.yeni_kullanici();

-- Rol/aktiflik yalnızca yönetici tarafından değiştirilir; yönetici kendi rolünü değiştiremez.
create or replace function public.profil_koru() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;  -- sistem / servis işlemi
  if new.email <> old.email then new.email := old.email; end if;
  if (new.rol <> old.rol or new.aktif <> old.aktif) then
    if not public.yonetici_mi() then
      raise exception 'Rol ve durum değişikliğini yalnızca yönetici yapabilir';
    end if;
    if old.id = auth.uid() then
      raise exception 'Kendi rolünüzü veya durumunuzu değiştiremezsiniz';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profil_koru_tetik on public.profiller;
create trigger profil_koru_tetik before update on public.profiller
  for each row execute function public.profil_koru();

-- ---------- Projeler ----------
create table if not exists public.projeler (
  id               uuid primary key default gen_random_uuid(),
  ad               text not null check (length(trim(ad)) > 0),
  musteri          text not null default '',
  adres            text not null default '',
  sozlesme_bedeli  numeric(14,2) not null default 0 check (sozlesme_bedeli >= 0),
  baslangic        date,
  bitis            date,
  durum            text not null default 'devam' check (durum in ('devam','tamamlandi','arsiv')),
  notlar           text not null default '',
  olusturan        uuid,
  olusturma        timestamptz not null default now(),
  guncelleyen      uuid,
  guncelleme       timestamptz
);

-- ---------- Taşeronlar (her proje kendi taşeronlarına sahip) ----------
create table if not exists public.taseronlar (
  id                uuid primary key default gen_random_uuid(),
  proje_id          uuid not null references public.projeler(id) on delete cascade,
  ad                text not null check (length(trim(ad)) > 0),
  is_tanimi         text not null default '',
  telefon           text not null default '',
  anlasilan_fiyat   numeric(14,2) not null default 0 check (anlasilan_fiyat >= 0),
  belirlenen_fiyat  numeric(14,2) not null default 0 check (belirlenen_fiyat >= 0),
  ayrilan_butce     numeric(14,2) not null default 0 check (ayrilan_butce >= 0),
  sira              integer not null default 0,
  olusturan         uuid,
  olusturma         timestamptz not null default now(),
  guncelleyen       uuid,
  guncelleme        timestamptz
);
create index if not exists taseronlar_proje on public.taseronlar(proje_id);

-- ---------- Gelir / gider hareketleri ----------
create table if not exists public.islemler (
  id             uuid primary key default gen_random_uuid(),
  proje_id       uuid not null references public.projeler(id) on delete cascade,
  tarih          date not null,
  aciklama       text not null check (length(trim(aciklama)) > 0),
  tur            text not null check (tur in ('Gelir','Tahsilat','Gider','Planlanan Alacak','Şahsi Ödeme İadesi')),
  kategori       text not null default '',
  tutar          numeric(14,2) not null check (tutar > 0),
  taseron_id     uuid references public.taseronlar(id) on delete restrict,
  odeme_kaynagi  text check (odeme_kaynagi in ('Proje Kasası','Şahsi Kredi Kartı','Şahsi Banka Hesabı','Şahsi Nakit')),
  odeyen         text not null default '',
  olusturan      uuid,
  olusturma      timestamptz not null default now(),
  guncelleyen    uuid,
  guncelleme     timestamptz,
  -- Taşeron ve ödeme kaynağı yalnızca giderlerde bulunur
  constraint gider_alanlari check (
    (tur = 'Gider' and odeme_kaynagi is not null)
    or (tur <> 'Gider' and taseron_id is null and odeme_kaynagi is null)
  )
);
create index if not exists islemler_proje on public.islemler(proje_id, tarih);
create index if not exists islemler_taseron on public.islemler(taseron_id);

-- Taşeron, işlemle aynı projeye ait olmalı
create or replace function public.taseron_proje_kontrol() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.taseron_id is not null and not exists (
     select 1 from public.taseronlar t where t.id = new.taseron_id and t.proje_id = new.proje_id) then
    raise exception 'Seçilen taşeron bu projeye ait değil';
  end if;
  return new;
end $$;
drop trigger if exists taseron_proje_tetik on public.islemler;
create trigger taseron_proje_tetik before insert or update on public.islemler
  for each row execute function public.taseron_proje_kontrol();

-- ---------- Kim / ne zaman damgası ----------
create or replace function public.damga() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.olusturan := auth.uid();
    new.olusturma := now();
    new.guncelleyen := null; new.guncelleme := null;
  else
    new.olusturan := old.olusturan;
    new.olusturma := old.olusturma;
    new.guncelleyen := auth.uid();
    new.guncelleme := now();
  end if;
  return new;
end $$;
drop trigger if exists damga_tetik on public.projeler;
create trigger damga_tetik before insert or update on public.projeler for each row execute function public.damga();
drop trigger if exists damga_tetik on public.taseronlar;
create trigger damga_tetik before insert or update on public.taseronlar for each row execute function public.damga();
drop trigger if exists damga_tetik on public.islemler;
create trigger damga_tetik before insert or update on public.islemler for each row execute function public.damga();

-- ---------- İşlem günlüğü (kim, ne zaman, ne yaptı) ----------
create table if not exists public.islem_gunlugu (
  id            bigserial primary key,
  zaman         timestamptz not null default now(),
  kullanici     uuid,
  kullanici_ad  text not null default '',
  tablo         text not null,
  kayit_id      uuid,
  proje_id      uuid,
  islem         text not null,
  eski          jsonb,
  yeni          jsonb
);
create index if not exists gunluk_zaman on public.islem_gunlugu(zaman desc);

create or replace function public.gunluge_yaz() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  kayit jsonb := coalesce(to_jsonb(new), to_jsonb(old));
  ad text;
begin
  select coalesce(nullif(p.ad_soyad,''), p.email) into ad from public.profiller p where p.id = auth.uid();
  insert into public.islem_gunlugu (kullanici, kullanici_ad, tablo, kayit_id, proje_id, islem, eski, yeni)
  values (auth.uid(), coalesce(ad, 'Sistem'), tg_table_name, (kayit->>'id')::uuid,
          case when tg_table_name = 'projeler' then (kayit->>'id')::uuid else (kayit->>'proje_id')::uuid end,
          case tg_op when 'INSERT' then 'Ekleme' when 'UPDATE' then 'Güncelleme' else 'Silme' end,
          case when tg_op = 'INSERT' then null else to_jsonb(old) end,
          case when tg_op = 'DELETE' then null else to_jsonb(new) end);
  return coalesce(new, old);
end $$;
drop trigger if exists gunluk_tetik on public.projeler;
create trigger gunluk_tetik after insert or update or delete on public.projeler for each row execute function public.gunluge_yaz();
drop trigger if exists gunluk_tetik on public.taseronlar;
create trigger gunluk_tetik after insert or update or delete on public.taseronlar for each row execute function public.gunluge_yaz();
drop trigger if exists gunluk_tetik on public.islemler;
create trigger gunluk_tetik after insert or update or delete on public.islemler for each row execute function public.gunluge_yaz();
drop trigger if exists gunluk_tetik on public.profiller;
create trigger gunluk_tetik after update on public.profiller for each row execute function public.gunluge_yaz();

-- ---------- Satır düzeyinde güvenlik (RLS) ----------
alter table public.profiller     enable row level security;
alter table public.projeler      enable row level security;
alter table public.taseronlar    enable row level security;
alter table public.islemler      enable row level security;
alter table public.islem_gunlugu enable row level security;

drop policy if exists profil_oku on public.profiller;
create policy profil_oku on public.profiller for select to authenticated
  using (id = auth.uid() or public.okuyabilir());
drop policy if exists profil_guncelle on public.profiller;
create policy profil_guncelle on public.profiller for update to authenticated
  using (id = auth.uid() or public.yonetici_mi())
  with check (id = auth.uid() or public.yonetici_mi());

do $$
declare t text;
begin
  foreach t in array array['projeler','taseronlar','islemler'] loop
    execute format('drop policy if exists oku on public.%I', t);
    execute format('create policy oku on public.%I for select to authenticated using (public.okuyabilir())', t);
    execute format('drop policy if exists ekle on public.%I', t);
    execute format('create policy ekle on public.%I for insert to authenticated with check (public.yazabilir())', t);
    execute format('drop policy if exists guncelle on public.%I', t);
    execute format('create policy guncelle on public.%I for update to authenticated using (public.yazabilir()) with check (public.yazabilir())', t);
    execute format('drop policy if exists sil on public.%I', t);
  end loop;
end $$;
-- Proje silmek yalnızca yöneticinin işi; taşeron ve işlem silmeyi kayıt yetkilileri yapabilir
create policy sil on public.projeler   for delete to authenticated using (public.yonetici_mi());
create policy sil on public.taseronlar for delete to authenticated using (public.yazabilir());
create policy sil on public.islemler   for delete to authenticated using (public.yazabilir());

drop policy if exists gunluk_oku on public.islem_gunlugu;
create policy gunluk_oku on public.islem_gunlugu for select to authenticated using (public.yonetici_mi());

-- Uygulamanın (giriş yapmış kullanıcıların) tablolara erişim izni; kurallar yukarıdaki RLS ile sınırlıdır
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.projeler, public.taseronlar, public.islemler to authenticated;
grant select, update on public.profiller to authenticated;
grant select on public.islem_gunlugu to authenticated;
grant execute on function public.benim_rolum(), public.okuyabilir(), public.yazabilir(), public.yonetici_mi() to authenticated;
-- Giriş yapmamış ziyaretçiler hiçbir tabloya erişemez
revoke all on public.profiller, public.projeler, public.taseronlar, public.islemler, public.islem_gunlugu from anon;

-- ---------- Canlı güncelleme (bir cihazdaki kayıt diğerlerine anında yansır) ----------
do $$
declare t text;
begin
  foreach t in array array['projeler','taseronlar','islemler','profiller'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
