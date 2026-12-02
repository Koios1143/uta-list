-- 新增家用版 カラオケJOYSOUND for Nintendo Switch。可重複執行。
insert into machines (brand, name, sort) values
  ('joysound', 'カラオケJOYSOUND for Nintendo Switch', 60)
on conflict (name) do update set brand = excluded.brand, sort = excluded.sort;
