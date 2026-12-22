-- ============================================================================
-- Seed Data: Domains & Sample Jobs for 3J Infotech Solutions
-- Idempotent (safe to re-run with ON CONFLICT DO NOTHING).
-- ============================================================================

INSERT INTO public.domains (name, slug, is_active)
VALUES
  ('Software Engineering', 'software-engineering', true),
  ('Cloud & DevOps', 'cloud-devops', true),
  ('Data & AI', 'data-ai', true),
  ('QA & Automation', 'qa-automation', true),
  ('UI/UX & Product Design', 'ui-ux-design', true),
  ('IT Support & Infrastructure', 'it-support-infrastructure', true)
ON CONFLICT (slug) DO NOTHING;

-- Sample jobs (includes published active roles, one draft, and one expired role for RLS testing)
WITH domain_map AS (
  SELECT id, slug FROM public.domains
)
INSERT INTO public.jobs (
  title,
  slug,
  domain_id,
  location,
  work_mode,
  job_type,
  experience_min,
  experience_max,
  salary_min,
  salary_max,
  salary_currency,
  salary_period,
  show_salary,
  openings,
  jd_html,
  requirements,
  closing_date,
  status,
  published_at
)
VALUES
  (
    'Senior Full-Stack Engineer (Next.js & TypeScript)',
    'senior-full-stack-engineer-nextjs',
    (SELECT id FROM domain_map WHERE slug = 'software-engineering'),
    'Bengaluru, India',
    'hybrid',
    'full_time',
    4,
    8,
    1800000,
    2800000,
    'INR',
    'year',
    true,
    2,
    '<p>Join 3J Infotech Solutions to architect high-performance web applications using Next.js 15, TypeScript, and PostgreSQL.</p><ul><li>Build scalable App Router features and secure APIs.</li><li>Optimize Core Web Vitals for mobile users across India.</li></ul>',
    '4+ years with React/Next.js, TypeScript, PostgreSQL/Supabase, and automated testing.',
    current_date + interval '45 days',
    'published',
    now()
  ),
  (
    'Cloud & DevOps Engineer (AWS / Kubernetes)',
    'cloud-devops-engineer-aws',
    (SELECT id FROM domain_map WHERE slug = 'cloud-devops'),
    'Kochi, India',
    'onsite',
    'full_time',
    3,
    6,
    1200000,
    2000000,
    'INR',
    'year',
    true,
    1,
    '<p>Manage CI/CD pipelines, Kubernetes clusters, and cloud security posture for enterprise client deployments.</p>',
    'AWS Certified Solutions Architect or equivalent, Terraform, Docker, GitHub Actions.',
    current_date + interval '30 days',
    'published',
    now()
  ),
  (
    'QA Automation Engineer (Playwright & API)',
    'qa-automation-engineer-playwright',
    (SELECT id FROM domain_map WHERE slug = 'qa-automation'),
    'Remote (India)',
    'remote',
    'full_time',
    2,
    5,
    900000,
    1500000,
    'INR',
    'year',
    false,
    2,
    '<p>Own end-to-end Playwright regression suites, accessibility audits, and release quality gates.</p>',
    'Playwright, TypeScript/JavaScript, REST API testing, WCAG 2.1 AA familiarity.',
    current_date + interval '60 days',
    'published',
    now()
  ),
  (
    'Data Analyst Intern (SQL & Python)',
    'data-analyst-intern-sql-python',
    (SELECT id FROM domain_map WHERE slug = 'data-ai'),
    'Chennai, India',
    'hybrid',
    'internship',
    0,
    1,
    25000,
    35000,
    'INR',
    'month',
    true,
    3,
    '<p>Work alongside our analytics engineers on reporting pipelines, KPI dashboards, and data quality checks.</p>',
    'Strong SQL fundamentals, Python basics, eagerness to learn.',
    current_date + interval '20 days',
    'published',
    now()
  )
ON CONFLICT (slug) DO NOTHING;
