import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { DEPARTMENT_LABEL, IMAGES, JOB_DEPARTMENTS, type Job } from '@aurelia/shared';
import { api } from '../../lib/api';
import { Alert, EmptyState, errorMessage, Field, Icon, Spinner } from '../../components/ui';

export default function Careers() {
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: api.jobs.list });
  const [dept, setDept] = useState<string>('');
  const list = (jobs.data ?? []).filter((j) => !dept || j.department === dept);

  return (
    <>
      <section className="relative overflow-hidden bg-navy-deep">
        <img src={IMAGES.careersHero} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-deep via-navy-deep/80 to-transparent" />
        <div className="container-page relative py-24">
          <p className="label-caps text-gold">Careers at Aurelia</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-semibold text-white md:text-6xl">Build Your Career With Us</h1>
          <p className="mt-4 max-w-xl text-lg text-white/80">Join the architects, engineers and advisors shaping Mumbai&apos;s most enduring addresses.</p>
          <a href="#openings" className="btn-gold mt-8">
            View Open Roles <Icon name="arrow_downward" className="text-[18px]" />
          </a>
        </div>
      </section>

      <section className="container-page grid gap-10 py-20 lg:grid-cols-2">
        <div>
          <p className="label-caps text-gold-deep">Studio Culture</p>
          <h2 className="mt-2 text-3xl md:text-4xl">Craft, rigour and long-term thinking</h2>
          <p className="mt-4 text-slate-aurelia">
            Our studios in Mumbai and Bengaluru bring design, engineering and client advisory together under one roof. We invest in mentorship, international
            exposure and the time it takes to do things properly.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {[
              ['18+', 'Years Legacy'],
              ['94%', 'Retention'],
              ['12', 'Landmark Developments'],
            ].map(([v, k]) => (
              <div key={k} className="card p-4 text-center">
                <p className="font-display text-3xl text-navy">{v}</p>
                <p className="mt-1 text-xs text-slate-aurelia">{k}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <img src={IMAGES.careersTeam} alt="Aurelia architects reviewing material samples" className="h-full min-h-[260px] rounded-2xl object-cover" />
          <img src={IMAGES.careersStudio} alt="Aurelia design studio meeting" className="mt-10 h-full min-h-[260px] rounded-2xl object-cover" />
        </div>
      </section>

      <section id="openings" className="scroll-mt-24 bg-surface-low py-20">
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="label-caps text-gold-deep">Open Opportunities</p>
              <h2 className="mt-2 text-3xl md:text-4xl">Current Openings</h2>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by department">
              {['', ...JOB_DEPARTMENTS].map((d) => (
                <button
                  key={d || 'all'}
                  aria-pressed={dept === d}
                  onClick={() => setDept(d)}
                  className={`rounded-full border px-4 py-2 text-xs font-medium ${dept === d ? 'border-navy bg-navy text-white' : 'border-navy/15 bg-white text-navy'}`}
                >
                  {d ? DEPARTMENT_LABEL[d] : 'All Departments'}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-8 space-y-4">
            {jobs.isLoading ? (
              <Spinner />
            ) : jobs.isError ? (
              <Alert>{errorMessage(jobs.error)}</Alert>
            ) : list.length === 0 ? (
              <EmptyState icon="work_off" title="No open roles in this department">
                Check back soon, or send your portfolio to careers@aureliadevelopers.in.
              </EmptyState>
            ) : (
              list.map((j) => <JobRow key={j.id} job={j} />)
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function JobRow({ job }: { job: Job }) {
  return (
    <Link to={`/careers/${job.id}`} className="card flex flex-wrap items-center justify-between gap-4 p-6 transition hover:shadow-float">
      <div>
        <span className="badge-gold">{DEPARTMENT_LABEL[job.department]}</span>
        <h3 className="mt-2 text-xl">{job.title}</h3>
        <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-slate-aurelia">
          <span className="flex items-center gap-1">
            <Icon name="location_on" className="text-[16px]" />
            {job.location}
          </span>
          <span className="flex items-center gap-1">
            <Icon name="work_history" className="text-[16px]" />
            {job.experience}
          </span>
          <span>{job.employmentType}</span>
        </p>
      </div>
      <span className="btn-outline btn-sm">
        View &amp; Apply <Icon name="arrow_forward" className="text-[16px]" />
      </span>
    </Link>
  );
}

export function JobDetail() {
  const { id = '' } = useParams();
  const job = useQuery({ queryKey: ['job', id], queryFn: () => api.jobs.get(id) });
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ busy: boolean; error: string | null; done: boolean }>({ busy: false, error: null, done: false });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = fileRef.current?.files?.[0];
    if (!file) return setState({ busy: false, error: 'Please attach your resume.', done: false });
    if (file.size > 5 * 1024 * 1024) return setState({ busy: false, error: 'Resume must be 5 MB or smaller.', done: false });
    setState({ busy: true, error: null, done: false });
    try {
      await api.jobs.apply(id, form);
      setState({ busy: false, error: null, done: true });
    } catch (err) {
      setState({ busy: false, error: errorMessage(err), done: false });
    }
  }

  if (job.isLoading) return <Spinner />;
  if (job.isError || !job.data)
    return (
      <div className="container-page py-16">
        <EmptyState icon="work_off" title="This role is no longer open">
          <Link to="/careers" className="underline">
            See current openings
          </Link>
        </EmptyState>
      </div>
    );
  const j = job.data;

  return (
    <div className="container-page grid gap-10 py-12 lg:grid-cols-[1.3fr_1fr]">
      <article>
        <Link to="/careers" className="text-sm text-slate-aurelia hover:text-navy">
          ← All openings
        </Link>
        <span className="badge-gold mt-6">{DEPARTMENT_LABEL[j.department]}</span>
        <h1 className="mt-3 text-4xl md:text-5xl">{j.title}</h1>
        <p className="mt-3 flex flex-wrap gap-x-5 text-slate-aurelia">
          <span>{j.location}</span>
          <span>{j.experience}</span>
          <span>{j.employmentType}</span>
        </p>
        <h2 className="mt-10 text-2xl">The Role</h2>
        <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-soft">{j.description}</p>
        {j.requirements.length > 0 && (
          <>
            <h2 className="mt-10 text-2xl">What You Bring</h2>
            <ul className="mt-3 space-y-2">
              {j.requirements.map((r) => (
                <li key={r} className="flex gap-2 text-ink-soft">
                  <Icon name="check" className="text-gold-deep" /> {r}
                </li>
              ))}
            </ul>
          </>
        )}
      </article>
      <aside className="card h-fit p-8 lg:sticky lg:top-24">
        <h2 className="text-2xl">Apply for this role</h2>
        {state.done ? (
          <div className="mt-6">
            <Alert kind="success">Application received. Our talent team reviews every application and will be in touch.</Alert>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <Field label="Full Name" htmlFor="a-name">
              <input id="a-name" name="fullName" className="input" required minLength={2} autoComplete="name" />
            </Field>
            <Field label="Email" htmlFor="a-email">
              <input id="a-email" name="email" type="email" className="input" required autoComplete="email" />
            </Field>
            <Field label="Phone" htmlFor="a-phone">
              <input id="a-phone" name="phone" className="input" required inputMode="tel" autoComplete="tel" />
            </Field>
            <Field label="Portfolio URL (optional)" htmlFor="a-portfolio">
              <input id="a-portfolio" name="portfolioUrl" type="url" className="input" placeholder="https://" />
            </Field>
            <Field label="Resume (PDF, DOC, DOCX · max 5 MB)" htmlFor="a-resume">
              <input id="a-resume" ref={fileRef} name="resume" type="file" accept=".pdf,.doc,.docx" className="input file:mr-3 file:rounded file:border-0 file:bg-navy file:px-3 file:py-1 file:text-white" required />
            </Field>
            <Field label="Cover Note (optional)" htmlFor="a-cover">
              <textarea id="a-cover" name="coverNote" className="input min-h-[100px]" maxLength={3000} />
            </Field>
            {state.error && <Alert>{state.error}</Alert>}
            <button className="btn-primary w-full" disabled={state.busy}>
              {state.busy ? 'Submitting…' : 'Submit Application'}
            </button>
          </form>
        )}
      </aside>
    </div>
  );
}
