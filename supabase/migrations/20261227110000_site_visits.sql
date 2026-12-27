-- ============================================================================
-- นับจำนวนคนเข้าเว็บ (รวมคนที่ไม่ล็อกอิน เช่น ห้องทดลองเสมือน)
--
-- * ไม่เก็บชื่อ อีเมล IP หรือรุ่นเครื่อง — visitor คือรหัสสุ่มที่เบราว์เซอร์สร้างเอง
-- * site_visitors   หนึ่งแถว = หนึ่งเบราว์เซอร์ต่อวัน (นับ "คน")
-- * site_page_views จำนวนครั้งที่เปิดแต่ละหน้าต่อวัน (นับ "ครั้ง")
-- * เขียนได้ทางฟังก์ชัน track_visit เท่านั้น อ่านได้เฉพาะครูทาง visit_stats
-- * ใครก็เรียก track_visit ได้ จึงจำกัดจำนวนแถวต่อวันไว้ กันฐานข้อมูลบวม
-- ============================================================================

create table public.site_visitors (
  day date not null,
  visitor uuid not null,
  primary key (day, visitor)
);
create table public.site_page_views (
  day date not null,
  page text not null check (length(page) <= 60),
  views integer not null default 0,
  primary key (day, page)
);
alter table public.site_visitors enable row level security;
alter table public.site_page_views enable row level security;
revoke all on public.site_visitors, public.site_page_views from public, anon, authenticated;

comment on table public.site_visitors is 'ผู้เข้าเว็บต่อวัน (รหัสสุ่มจากเบราว์เซอร์ ไม่ผูกกับบัญชี)';
comment on table public.site_page_views is 'จำนวนครั้งที่เปิดแต่ละหน้าต่อวัน';

create or replace function public.track_visit(p_visitor uuid, p_page text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if p_visitor is null or p_page is null or p_page !~ '^/[a-z0-9/-]{0,59}$' then
    return;
  end if;
  if (select count(*) from public.site_visitors where day = v_day) < 5000 then
    insert into public.site_visitors (day, visitor) values (v_day, p_visitor) on conflict do nothing;
  end if;
  update public.site_page_views set views = views + 1 where day = v_day and page = p_page;
  if not found and (select count(*) from public.site_page_views where day = v_day) < 100 then
    insert into public.site_page_views (day, page, views) values (v_day, p_page, 1)
    on conflict (day, page) do update set views = site_page_views.views + 1;
  end if;
end;
$$;
revoke execute on function public.track_visit(uuid, text) from public;
grant execute on function public.track_visit(uuid, text) to anon, authenticated;

-- สถิติย้อนหลัง p_days วัน (นับวันนี้ด้วย) — ครูเท่านั้น
create or replace function public.visit_stats(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_from date := v_today - (least(greatest(coalesce(p_days, 30), 1), 366) - 1);
begin
  if not coalesce(public.is_teacher(), false) then
    raise exception 'สถิติผู้เข้าเว็บดูได้เฉพาะครู' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'since', (select min(day) from public.site_visitors),
    'total_people', (select count(distinct visitor) from public.site_visitors),
    'total_views', (select coalesce(sum(views), 0) from public.site_page_views),
    'range_people', (select count(distinct visitor) from public.site_visitors where day >= v_from),
    'days', (
      select jsonb_agg(jsonb_build_object(
        'day', d::date,
        'people', (select count(*) from public.site_visitors v where v.day = d::date),
        'views', (select coalesce(sum(views), 0) from public.site_page_views p where p.day = d::date)
      ) order by d)
      from generate_series(v_from::timestamp, v_today::timestamp, interval '1 day') d
    ),
    'pages', coalesce((
      select jsonb_agg(jsonb_build_object('page', page, 'views', n) order by n desc, page)
      from (select page, sum(views) n from public.site_page_views where day >= v_from group by page order by n desc, page limit 20) t
    ), '[]'::jsonb)
  );
end;
$$;
revoke execute on function public.visit_stats(integer) from public, anon;
grant execute on function public.visit_stats(integer) to authenticated;
