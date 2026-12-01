-- 更新機種與採點清單、分數不再記錄機種、歌曲新增歌詞與長度。
-- 可重複執行。

-- 機種：舊名稱改名（保留 id，收錄標記不會遺失），補上新機種，移除清單外的舊機種。
update machines m set name = r.new_name
from (values
  ('LIVE DAM WAO!', 'LIVEDAM WAO!'),
  ('LIVE DAM Ai', 'LIVEDAM Ai'),
  ('LIVE DAM STADIUM', 'LIVEDAM STADIUM'),
  ('JOYSOUND MAX GO', 'JOYSOUND MAXGO'),
  ('JOYSOUND MAX2', 'JOYSOUND MAXII')
) as r(old_name, new_name)
where m.name = r.old_name and not exists (select 1 from machines where name = r.new_name);

insert into machines (brand, name, sort) values
  ('dam', 'LIVEDAM WAO!', 10),
  ('dam', 'LIVEDAM Ai R', 20),
  ('dam', 'LIVEDAM Ai', 30),
  ('dam', 'LIVEDAM STADIUM STAGE', 40),
  ('dam', 'LIVEDAM STADIUM', 50),
  ('joysound', 'JOYSOUND X1 GOLD', 10),
  ('joysound', 'JOYSOUND X1', 20),
  ('joysound', 'JOYSOUND MAXGO', 30),
  ('joysound', 'JOYSOUND MAXII', 40),
  ('joysound', 'JOYSOUND MAX', 50)
on conflict (name) do update set brand = excluded.brand, sort = excluded.sort;

-- 分數不再記錄機種，先移除欄位才能刪除被引用的舊機種。
alter table score_entries drop column if exists machine_id;

delete from machines where name not in (
  'LIVEDAM WAO!', 'LIVEDAM Ai R', 'LIVEDAM Ai', 'LIVEDAM STADIUM STAGE', 'LIVEDAM STADIUM',
  'JOYSOUND X1 GOLD', 'JOYSOUND X1', 'JOYSOUND MAXGO', 'JOYSOUND MAXII', 'JOYSOUND MAX'
);

-- 採點：半形 + 改成正式名稱的全形 ＋。
update scoring_systems set name = '分析採点AI＋'
where name = '分析採点AI+' and not exists (select 1 from scoring_systems where name = '分析採点AI＋');

insert into scoring_systems (brand, name, sort) values
  ('dam', '精密採点Ai Heart', 10),
  ('dam', '精密採点コラボ', 20),
  ('dam', '精密採点Ai', 30),
  ('dam', '精密採点DXミリオン', 40),
  ('dam', '精密採点DX-G', 50),
  ('dam', '精密採点DXデュエット', 60),
  ('joysound', '分析採点AI＋', 10),
  ('joysound', 'スマホで分析採点AI＋', 20),
  ('joysound', '分析採点AI', 30),
  ('joysound', 'スマホで分析採点AI', 40),
  ('joysound', '分析採点マスター', 50),
  ('joysound', 'スマホで分析採点', 60)
on conflict (name) do update set brand = excluded.brand, sort = excluded.sort;

-- 清單外、且沒有任何分數引用的採點才刪除，避免誤刪紀錄。
delete from scoring_systems s
where s.name not in (
  '精密採点Ai Heart', '精密採点コラボ', '精密採点Ai', '精密採点DXミリオン', '精密採点DX-G', '精密採点DXデュエット',
  '分析採点AI＋', 'スマホで分析採点AI＋', '分析採点AI', 'スマホで分析採点AI', '分析採点マスター', 'スマホで分析採点'
)
and not exists (select 1 from score_entries e where e.scoring_system_id = s.id);

-- 歌詞（可搜尋）與歌曲長度（用來向 LRCLIB 比對正確版本）。
alter table songs add column if not exists lyrics text not null default '';
alter table songs add column if not exists duration_sec smallint;
