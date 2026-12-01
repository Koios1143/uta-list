-- 新的 Supabase 專案不會自動把 public schema 的新表開放給 Data API，需明確 grant。
-- 只開給登入者（authenticated），不開給未登入的 anon；實際可見範圍仍由 RLS 限制。
grant usage on schema public to authenticated;
grant select on machines, scoring_systems, song_best_scores to authenticated;
grant select, insert, update, delete on songs, availability, score_entries to authenticated;
