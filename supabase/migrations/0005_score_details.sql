-- 分數的詳細項目（音程、安定性、ビブラート…），各採點方案的項目定義在 src/lib/scoreFields.ts。可重複執行。
alter table score_entries add column if not exists details jsonb not null default '{}'::jsonb;
