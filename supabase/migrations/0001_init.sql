-- uta-list 初始 schema。在 Supabase Dashboard → SQL Editor 貼上執行即可。

create type brand as enum ('joysound', 'dam');
create type availability_status as enum ('yes', 'no', 'unknown');

-- 機種與評分方案是共用參考資料：登入者可讀，新增或修改請在 SQL Editor 進行。
create table machines (
  id smallint generated always as identity primary key,
  brand brand not null,
  name text not null unique,
  sort smallint not null default 0
);

create table scoring_systems (
  id smallint generated always as identity primary key,
  brand brand not null,
  name text not null unique,
  max_score numeric(6, 3) not null default 100,
  sort smallint not null default 0
);

create table songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  artist text not null default '',
  album text not null default '',
  release_year smallint,
  artwork_url text,
  preview_url text,
  itunes_track_id bigint,
  youtube_url text,
  key_shift smallint not null default 0 check (key_shift between -12 and 12),
  key_note text not null default '',
  tags text[] not null default '{}',
  lyrics_hint text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index songs_user_idx on songs (user_id);

create table availability (
  song_id uuid not null references songs on delete cascade,
  machine_id smallint not null references machines on delete cascade,
  status availability_status not null,
  checked_at timestamptz not null default now(),
  primary key (song_id, machine_id)
);

create table score_entries (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references songs on delete cascade,
  scoring_system_id smallint not null references scoring_systems,
  machine_id smallint references machines,
  score numeric(6, 3) not null check (score >= 0),
  key_shift smallint not null default 0 check (key_shift between -12 and 12),
  sung_at date not null default current_date,
  memo text not null default '',
  created_at timestamptz not null default now()
);
create index score_entries_song_idx on score_entries (song_id, scoring_system_id, sung_at);

-- 每首歌、每個評分方案的最高分。security_invoker 讓 view 套用呼叫者的 RLS。
create view song_best_scores with (security_invoker = true) as
select song_id, scoring_system_id, max(score) as best_score, count(*) as times_sung
from score_entries
group by song_id, scoring_system_id;

create function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger songs_touch before update on songs
  for each row execute function touch_updated_at();

-- Row Level Security：每個人只看得到自己的歌與分數。
alter table machines enable row level security;
alter table scoring_systems enable row level security;
alter table songs enable row level security;
alter table availability enable row level security;
alter table score_entries enable row level security;

create policy "read machines" on machines for select to authenticated using (true);
create policy "read scoring systems" on scoring_systems for select to authenticated using (true);

create policy "own songs" on songs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own availability" on availability for all to authenticated
  using (exists (select 1 from songs s where s.id = song_id and s.user_id = auth.uid()))
  with check (exists (select 1 from songs s where s.id = song_id and s.user_id = auth.uid()));

create policy "own scores" on score_entries for all to authenticated
  using (exists (select 1 from songs s where s.id = song_id and s.user_id = auth.uid()))
  with check (exists (select 1 from songs s where s.id = song_id and s.user_id = auth.uid()));

-- 初始資料，依實際情況自行增刪。
insert into machines (brand, name, sort) values
  ('dam', 'LIVE DAM Ai', 10),
  ('dam', 'LIVE DAM WAO!', 20),
  ('dam', 'LIVE DAM STADIUM', 30),
  ('dam', 'Premier DAM', 40),
  ('joysound', 'JOYSOUND X1', 10),
  ('joysound', 'JOYSOUND MAX GO', 20),
  ('joysound', 'JOYSOUND MAX2', 30),
  ('joysound', 'JOYSOUND f1', 40);

insert into scoring_systems (brand, name, sort) values
  ('dam', '精密採点Ai', 10),
  ('dam', '精密採点Ai Heart', 20),
  ('dam', '精密採点DX-G', 30),
  ('joysound', '分析採点AI+', 10),
  ('joysound', '分析採点マスター', 20);
