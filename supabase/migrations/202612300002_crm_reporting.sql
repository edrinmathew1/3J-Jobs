-- Keep base-table RLS in force and expose only the fields used by the CRM.
create or replace view public.crm_applicants with (security_invoker=true) as
select a.id, a.job_id, a.domain_id, a.full_name, a.email, a.phone,
       a.experience_years, a.qualification, a.expected_salary, a.salary_currency,
       a.salary_period, a.additional_remarks, a.status, a.consent_at, a.created_at,
       a.deleted_at, j.title as job_title, d.name as domain_name,
       lower(j.title) as job_sort, lower(d.name) as domain_sort,
       lower(a.full_name) as name_sort,
       array_position(array['new','reviewed','shortlisted','interview','offered','hired','rejected'],a.status) as stage_sort,
       concat_ws(' ',a.full_name,a.email,a.phone,j.title,d.name) as search_text
from public.applications a
join public.jobs j on j.id=a.job_id
join public.domains d on d.id=a.domain_id
where (select public.is_staff());
revoke all on public.crm_applicants from public, anon, authenticated;
grant select on public.crm_applicants to authenticated;

create index if not exists applications_active_page on public.applications(created_at desc,id desc) where deleted_at is null;
create index if not exists applications_active_stage on public.applications(status,created_at desc,id desc) where deleted_at is null;

-- UTC calendar days, including today. The previous period has the same length.
create or replace function public.crm_dashboard(days integer)
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
with bounds as (
  select (now() at time zone 'UTC')::date as today
  where public.is_staff() and days in (0,7,30,90)
), base as (
  select a.job_id,a.status,(a.created_at at time zone 'UTC')::date as day,b.today
  from public.applications a cross join bounds b
  where a.deleted_at is null and (days=0 or a.created_at >= ((b.today-2*days+1)::timestamp at time zone 'UTC'))
), period as (
  select * from base where days=0 or day>today-days
), counts as (
  select job_id,count(*) as n from period group by job_id
), buckets as (
  select case when days=0 then date_trunc('month',day::timestamp)::date else day end as dt,
         count(*) as n from period group by 1
)
select jsonb_build_object(
 'today',today,
 'jobs',(select coalesce(jsonb_agg(jsonb_build_object(
    'id',j.id,'title',j.title,'slug',j.slug,'status',j.status,'openings',j.openings,
    'closing_date',j.closing_date,'created_at',j.created_at,'applicantCount',coalesce(c.n,0))
    order by j.created_at desc,j.id),'[]') from public.jobs j left join counts c on c.job_id=j.id),
 'stages',(select coalesce(jsonb_object_agg(status,n),'{}') from (select status,count(*) n from period group by status) s),
 'previous',(select coalesce(jsonb_object_agg(status,n),'{}') from (select status,count(*) n from base where days>0 and day<=base.today-days group by status) s),
 'trend',(select coalesce(jsonb_object_agg(dt,n),'{}') from buckets)
) from bounds;
$$;
revoke all on function public.crm_dashboard(integer) from public,anon;
grant execute on function public.crm_dashboard(integer) to authenticated;

-- Counts cover every match. Only the newest cards per stage cross the network.
create or replace function public.crm_pipeline(term text)
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
with ranked as (
  select id,status,created_at,
    row_number() over(partition by status order by created_at desc,id desc) as rn,
    count(*) over(partition by status) as total
  from public.crm_applicants
  where deleted_at is null and (term='' or strpos(lower(search_text),lower(term))>0)
)
select jsonb_build_object(
  'counts',coalesce(jsonb_object_agg(r.status,r.total),'{}'),
  'rows',coalesce(jsonb_agg(jsonb_build_object(
     'id',a.id,'job_id',a.job_id,'full_name',a.full_name,'email',a.email,
     'experience_years',a.experience_years,'qualification',a.qualification,
     'status',a.status,'created_at',a.created_at,
     'job',jsonb_build_object('id',a.job_id,'title',a.job_title),
     'domain',jsonb_build_object('id',a.domain_id,'name',a.domain_name)
  ) order by r.created_at desc,r.id desc),'[]'))
from ranked r join public.crm_applicants a on a.id=r.id where r.rn<=15;
$$;
revoke all on function public.crm_pipeline(text) from public,anon;
grant execute on function public.crm_pipeline(text) to authenticated;
