-- Temuan penasihat keamanan Supabase: kunci search_path dan cabut hak eksekusi fungsi pemicu.
alter function forbid_change() set search_path = pg_temp;
revoke all on function forbid_change() from public, anon, authenticated;
