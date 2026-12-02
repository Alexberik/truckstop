-- TRUCK STOP platform content: vehicle catalogue, Georgia marketplace, jobs and Hub.
create extension if not exists pgcrypto;
create or replace function public.is_truckstop_owner()
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.user_profiles p where p.id=auth.uid() and p.is_owner=true);
$$;
create table if not exists public.vehicle_makes(
 id uuid primary key default gen_random_uuid(),slug text not null unique,name text not null,logo_url text,created_at timestamptz not null default now()
);
create table if not exists public.vehicle_models(
 id uuid primary key default gen_random_uuid(),make_id uuid not null references public.vehicle_makes(id) on delete restrict,
 slug text not null,name text not null,vehicle_type text not null check(vehicle_type in('truck','trailer')),
 generation text,model_year_from integer,model_year_to integer,description text,specs jsonb not null default '{}'::jsonb,
 image_urls text[] not null default '{}',translations jsonb not null default '{}'::jsonb,is_published boolean not null default false,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(make_id,slug)
);
create table if not exists public.vehicle_listings(
 id uuid primary key default gen_random_uuid(),listing_code text unique,
 vehicle_type text not null check(vehicle_type in('truck','trailer')),
 make_id uuid references public.vehicle_makes(id) on delete set null,model_id uuid references public.vehicle_models(id) on delete set null,
 make_name text not null,model_name text not null,title text not null,year integer check(year between 1950 and 2100),
 mileage_km bigint check(mileage_km is null or mileage_km>=0),engine_power_hp integer check(engine_power_hp is null or engine_power_hp>0),
 emissions_class text,axle_config text,transmission text,fuel_type text,trailer_type text,payload_kg integer check(payload_kg is null or payload_kg>=0),
 price_amount numeric(14,2) check(price_amount is null or price_amount>=0),price_currency text not null default 'GEL' check(price_currency in('GEL','EUR','USD')),
 city text,country_code text not null default 'GE' check(country_code='GE'),description text,specs jsonb not null default '{}'::jsonb,
 image_urls text[] not null default '{}',translations jsonb not null default '{}'::jsonb,
 status text not null default 'draft' check(status in('draft','published','reserved','sold','archived')),
 published_at timestamptz,expires_at timestamptz,created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index if not exists vehicle_listings_public_idx on public.vehicle_listings(status,vehicle_type,created_at desc);
create index if not exists vehicle_models_public_idx on public.vehicle_models(is_published,vehicle_type,make_id);
create table if not exists public.job_categories(
 id uuid primary key default gen_random_uuid(),slug text not null unique,name text not null,translations jsonb not null default '{}'::jsonb,
 sort_order integer not null default 100,is_active boolean not null default true
);
create table if not exists public.job_employers(
 id uuid primary key default gen_random_uuid(),name text not null,website_url text,contact_name text,contact_email text,contact_phone text,
 country_code text,verified_at timestamptz,notes text,created_at timestamptz not null default now()
);
create table if not exists public.jobs(
 id uuid primary key default gen_random_uuid(),category_id uuid references public.job_categories(id) on delete set null,
 employer_id uuid references public.job_employers(id) on delete set null,title text not null,slug text not null unique,
 country text not null,city text,salary_min numeric(12,2),salary_max numeric(12,2),salary_currency text,
 pay_period text check(pay_period is null or pay_period in('hour','day','week','month')),employment_type text,schedule text,experience text,
 languages text[] not null default '{}',licence_requirements text[] not null default '{}',housing_available boolean not null default false,
 visa_support boolean not null default false,citizenship_requirements text,description text,requirements jsonb not null default '[]'::jsonb,
 translations jsonb not null default '{}'::jsonb,source_url text,source_name text,verified_at timestamptz,
 status text not null default 'draft' check(status in('draft','published','expired','closed')),published_at timestamptz,expires_at timestamptz,
 created_by uuid references auth.users(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index if not exists jobs_public_idx on public.jobs(status,country,category_id,created_at desc);
create table if not exists public.hub_articles(
 id uuid primary key default gen_random_uuid(),slug text not null unique,category text not null,title text not null,excerpt text,body text not null default '',
 translations jsonb not null default '{}'::jsonb,cover_image_url text,source_urls text[] not null default '{}',reviewed_at timestamptz,
 status text not null default 'draft' check(status in('draft','published','archived')),published_at timestamptz,
 created_by uuid references auth.users(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.hub_resources(
 id uuid primary key default gen_random_uuid(),category text not null,name text not null,description text,url text not null,
 countries text[] not null default '{}',platforms text[] not null default '{}',translations jsonb not null default '{}'::jsonb,
 checked_at timestamptz,status text not null default 'draft' check(status in('draft','published','archived')),created_at timestamptz not null default now()
);
insert into public.vehicle_makes(slug,name) values('daf','DAF'),('volvo','Volvo'),('scania','Scania'),('man','MAN'),('mercedes-benz','Mercedes-Benz'),('renault-trucks','Renault Trucks'),('iveco','Iveco') on conflict(slug) do nothing;
insert into public.job_categories(slug,name,sort_order) values('truck-driver','Truck Drivers',10),('van-driver','Van Drivers',20),('forklift','Forklift Operators',30),('reach-truck','Reach Truck Operators',40),('warehouse','Warehouse',50),('logistics','Logistics & Dispatch',60),('mechanic','Mechanics & Service',70),('other','Other Transport Jobs',90) on conflict(slug) do nothing;
alter table public.vehicle_makes enable row level security;alter table public.vehicle_models enable row level security;alter table public.vehicle_listings enable row level security;
alter table public.job_categories enable row level security;alter table public.job_employers enable row level security;alter table public.jobs enable row level security;
alter table public.hub_articles enable row level security;alter table public.hub_resources enable row level security;
create policy "public read vehicle makes" on public.vehicle_makes for select using(true);
create policy "owner manage vehicle makes" on public.vehicle_makes for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
create policy "public read published models" on public.vehicle_models for select using(is_published or public.is_truckstop_owner());
create policy "owner manage models" on public.vehicle_models for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
create policy "public read published vehicle listings" on public.vehicle_listings for select using((status='published' and (expires_at is null or expires_at>now())) or public.is_truckstop_owner());
create policy "owner manage vehicle listings" on public.vehicle_listings for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
create policy "public read job categories" on public.job_categories for select using(is_active or public.is_truckstop_owner());
create policy "owner manage job categories" on public.job_categories for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
create policy "owner manage employers" on public.job_employers for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
create policy "public read published jobs" on public.jobs for select using((status='published' and (expires_at is null or expires_at>now())) or public.is_truckstop_owner());
create policy "owner manage jobs" on public.jobs for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
create policy "public read published hub articles" on public.hub_articles for select using(status='published' or public.is_truckstop_owner());
create policy "owner manage hub articles" on public.hub_articles for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
create policy "public read published hub resources" on public.hub_resources for select using(status='published' or public.is_truckstop_owner());
create policy "owner manage hub resources" on public.hub_resources for all using(public.is_truckstop_owner()) with check(public.is_truckstop_owner());
comment on table public.vehicle_listings is 'Georgia-only owner-published truck and trailer marketplace.';
comment on table public.jobs is 'Owner-published transport, logistics and warehouse vacancies.';
comment on table public.hub_articles is 'Multilingual driver education and resource content.';

-- Public image buckets with owner-only uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
 ('vehicle-media','vehicle-media',true,8388608,array['image/jpeg','image/png','image/webp']),
 ('hub-media','hub-media',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "public read vehicle media" on storage.objects;
create policy "public read vehicle media" on storage.objects for select using(bucket_id='vehicle-media');
drop policy if exists "owner upload vehicle media" on storage.objects;
create policy "owner upload vehicle media" on storage.objects for insert with check(bucket_id='vehicle-media' and public.is_truckstop_owner());
drop policy if exists "owner update vehicle media" on storage.objects;
create policy "owner update vehicle media" on storage.objects for update using(bucket_id='vehicle-media' and public.is_truckstop_owner()) with check(bucket_id='vehicle-media' and public.is_truckstop_owner());
drop policy if exists "owner delete vehicle media" on storage.objects;
create policy "owner delete vehicle media" on storage.objects for delete using(bucket_id='vehicle-media' and public.is_truckstop_owner());
drop policy if exists "public read hub media" on storage.objects;
create policy "public read hub media" on storage.objects for select using(bucket_id='hub-media');
drop policy if exists "owner upload hub media" on storage.objects;
create policy "owner upload hub media" on storage.objects for insert with check(bucket_id='hub-media' and public.is_truckstop_owner());
drop policy if exists "owner update hub media" on storage.objects;
create policy "owner update hub media" on storage.objects for update using(bucket_id='hub-media' and public.is_truckstop_owner()) with check(bucket_id='hub-media' and public.is_truckstop_owner());
drop policy if exists "owner delete hub media" on storage.objects;
create policy "owner delete hub media" on storage.objects for delete using(bucket_id='hub-media' and public.is_truckstop_owner());
