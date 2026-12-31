-- The year read as a rhythm. MATCH_RECOGNIZE looks for shapes across rows, the way a regular expression looks across letters.
use schema OWA.YEAR;

-- 1. Power cuts: three or more days in a row with nothing made in public.
create or replace view POWER_CUTS as
select * from DAYS match_recognize (
  order by day
  measures first(day) as from_day, last(day) as to_day, count(*) as nights
  one row per match after match skip past last row
  pattern (dark{3,})
  define dark as contributions = 0
) order by nights desc;

-- 2. Comebacks: a power cut, then at least two days in a row with ten contributions or more.
create or replace view COMEBACKS as
select * from DAYS match_recognize (
  order by day
  measures first(dark.day) as went_dark, first(burst.day) as came_back, last(burst.day) as burst_ended, count(dark.*) as nights, count(burst.*) as burst_days, sum(burst.contributions) as burst_size
  one row per match after match skip past last row
  pattern (dark{3,} burst{2,})
  define dark as contributions = 0, burst as contributions >= 10
) order by burst_size desc;

-- 3. Invisible work: version after version whose opening picture is exactly the same.
create or replace view INVISIBLE_WORK as
select * from (select * from VERSIONS where started) match_recognize (
  partition by project order by made_at
  measures first(sha) as from_sha, last(sha) as to_sha, count(same.*) as versions_nobody_saw, datediff('minute', first(made_at), last(made_at)) as minutes_spent
  one row per match after match skip past last row
  pattern (seen same+)
  define same as picture_hash = lag(picture_hash)
) order by versions_nobody_saw desc;

-- 4. How long an address lived in the record, by project.
create or replace view LOST_ADDRESSES as
select repo, count(*) as addresses, count_if(state = 'gone') as gone, round(100 * gone / addresses) as percent_gone from ADDRESSES group by repo order by addresses desc;
