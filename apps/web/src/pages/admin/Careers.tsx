import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { APPLICATION_STATUSES, DEPARTMENT_LABEL, JOB_DEPARTMENTS, type ApplicationStatus, type Job, type JobDepartment } from '@aurelia/shared';
import { api, downloadFile } from '../../lib/api';
import { Alert, EmptyState, errorMessage, Field, Icon, Modal, Spinner } from '../../components/ui';
import { PageHeader } from './AdminLayout';

function JobForm({ initial, onDone }: { initial: Job | null; onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    title: initial?.title ?? '',
    department: (initial?.department ?? 'ARCHITECTURE_DESIGN') as JobDepartment,
    location: initial?.location ?? 'Mumbai',
    employmentType: initial?.employmentType ?? 'Full-time',
    experience: initial?.experience ?? '',
    description: initial?.description ?? '',
    requirements: initial?.requirements.join('\n') ?? '',
  });
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, requirements: f.requirements.split('\n').map((s) => s.trim()).filter(Boolean) };
      return initial ? api.admin.jobs.update(initial.id, body) : api.admin.jobs.create(body);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin-jobs'] });
      onDone();
    },
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <form
      className="grid gap-4 md:grid-cols-2"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        m.mutate();
      }}
    >
      <div className="md:col-span-2">
        <Field label="Job title" htmlFor="j-title">
          <input id="j-title" className="input" value={f.title} onChange={set('title')} required minLength={3} />
        </Field>
      </div>
      <Field label="Department" htmlFor="j-dept">
        <select id="j-dept" className="input" value={f.department} onChange={(e) => setF((s) => ({ ...s, department: e.target.value as JobDepartment }))}>
          {JOB_DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {DEPARTMENT_LABEL[d]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Location" htmlFor="j-loc">
        <input id="j-loc" className="input" value={f.location} onChange={set('location')} required />
      </Field>
      <Field label="Employment type" htmlFor="j-type">
        <input id="j-type" className="input" value={f.employmentType} onChange={set('employmentType')} required />
      </Field>
      <Field label="Experience" htmlFor="j-exp">
        <input id="j-exp" className="input" value={f.experience} onChange={set('experience')} required placeholder="8+ years" />
      </Field>
      <div className="md:col-span-2">
        <Field label="Description" htmlFor="j-desc">
          <textarea id="j-desc" className="input min-h-[110px]" value={f.description} onChange={set('description')} required minLength={10} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Requirements (one per line)" htmlFor="j-req">
          <textarea id="j-req" className="input min-h-[90px]" value={f.requirements} onChange={set('requirements')} />
        </Field>
      </div>
      {m.isError && (
        <div className="md:col-span-2">
          <Alert>{errorMessage(m.error)}</Alert>
        </div>
      )}
      <div className="flex justify-end gap-2 md:col-span-2">
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
        <button className="btn-primary" disabled={m.isPending}>
          {m.isPending ? 'Saving…' : initial ? 'Save Job' : 'Publish Job'}
        </button>
      </div>
    </form>
  );
}

function Applications({ jobId }: { jobId?: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-applications', jobId], queryFn: () => api.admin.jobs.applications(jobId) });
  const [err, setErr] = useState<string | null>(null);
  const status = useMutation({
    mutationFn: ({ id, s }: { id: string; s: ApplicationStatus }) => api.admin.jobs.setApplicationStatus(id, s),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin-applications'] }),
  });
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <Alert>{errorMessage(q.error)}</Alert>;
  if (!q.data!.length) return <EmptyState icon="inbox" title="No applications yet" />;
  return (
    <div className="space-y-3">
      {err && <Alert>{err}</Alert>}
      {q.data!.map((a) => (
        <div key={a.id} className="card flex flex-wrap items-center gap-4 p-4">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-navy text-sm font-bold text-white">
            {a.fullName
              .split(' ')
              .map((s) => s[0])
              .slice(0, 2)
              .join('')}
          </span>
          <div className="min-w-[200px] flex-1">
            <p className="font-semibold text-navy">{a.fullName}</p>
            <p className="text-xs text-slate-aurelia">
              {a.job?.title} · {a.email} · {a.phone}
            </p>
            {a.coverNote && <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{a.coverNote}</p>}
            {a.portfolioUrl && (
              <a href={a.portfolioUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-gold-deep underline">
                Portfolio
              </a>
            )}
          </div>
          <span className="text-xs text-slate-aurelia">{new Date(a.createdAt).toLocaleDateString('en-IN')}</span>
          <select aria-label={`Status for ${a.fullName}`} className="input w-36 py-1.5" value={a.status} onChange={(e) => status.mutate({ id: a.id, s: e.target.value as ApplicationStatus })}>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            className="btn-outline btn-sm"
            onClick={() => downloadFile(api.admin.jobs.resumePath(a.id), a.resumeOriginalName).catch((e) => setErr(errorMessage(e)))}
          >
            <Icon name="download" className="text-[18px]" /> Resume
          </button>
        </div>
      ))}
    </div>
  );
}

export default function AdminCareers() {
  const qc = useQueryClient();
  const jobs = useQuery({ queryKey: ['admin-jobs'], queryFn: api.admin.jobs.list });
  const [editing, setEditing] = useState<Job | null | 'new'>(null);
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const toggle = useMutation({
    mutationFn: (j: Job) => api.admin.jobs.setOpen(j.id, !j.open),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin-jobs'] }),
  });

  return (
    <>
      <PageHeader
        eyebrow="Talent Acquisition"
        title="Careers Management"
        actions={
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <Icon name="add" className="text-[18px]" /> New Job
          </button>
        }
      >
        Create and close requisitions, review applicants and download resumes. Resumes are stored privately on the server.
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.3fr]">
        <section>
          <h2 className="mb-3 text-xl">Requisitions</h2>
          {jobs.isLoading ? (
            <Spinner />
          ) : jobs.isError ? (
            <Alert>{errorMessage(jobs.error)}</Alert>
          ) : (
            <div className="space-y-3">
              <button onClick={() => setSelected(undefined)} className={`w-full rounded-xl border px-4 py-3 text-left text-sm ${!selected ? 'border-gold bg-gold-wash' : 'border-hair bg-white'}`}>
                All applications
              </button>
              {jobs.data!.map((j) => (
                <div key={j.id} className={`card p-4 ${selected === j.id ? 'ring-2 ring-gold' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <button className="text-left" onClick={() => setSelected(j.id)}>
                      <p className="font-semibold text-navy">{j.title}</p>
                      <p className="text-xs text-slate-aurelia">
                        {DEPARTMENT_LABEL[j.department]} · {j.location} · {j.experience}
                      </p>
                    </button>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${j.open ? 'bg-emerald-100 text-emerald-800' : 'bg-navy/10 text-slate-aurelia'}`}>{j.open ? 'Open' : 'Closed'}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-hair pt-3">
                    <span className="text-xs text-slate-aurelia">{j.applicationCount ?? 0} applications</span>
                    <div className="flex gap-1">
                      <button className="btn-ghost btn-sm" onClick={() => setEditing(j)}>
                        Edit
                      </button>
                      <button className="btn-ghost btn-sm" onClick={() => toggle.mutate(j)}>
                        {j.open ? 'Close' : 'Reopen'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-xl">Applications Inbox</h2>
          <Applications jobId={selected} />
        </section>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'New Job Requisition' : 'Edit Job'} wide>
        {editing !== null && <JobForm initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
