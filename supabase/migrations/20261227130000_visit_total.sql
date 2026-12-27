-- ยอดเข้าชมรวมที่โชว์บนหน้าเว็บ — เปิดให้ทุกคนอ่านได้เฉพาะตัวเลขรวมตัวเดียว
-- รายละเอียดรายวันและรายหน้ายังดูได้เฉพาะครูผ่าน visit_stats
create or replace function public.visit_total()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(views), 0)::bigint from public.site_page_views;
$$;
revoke execute on function public.visit_total() from public;
grant execute on function public.visit_total() to anon, authenticated;
