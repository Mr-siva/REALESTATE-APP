import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ENQUIRY_STAGES, ENQUIRY_STAGE_LABEL, VISIT_STATUSES, type Enquiry, type EnquiryStage, type VisitStatus } from '@aurelia/shared';
import { api } from '../../lib/api';
import { Alert, EmptyState, errorMessage, Field, Icon, Modal, Spinner } from '../../components/ui';
import { PageHeader } from './AdminLayout';

const STAGE_COLOR: Record<EnquiryStage, string> = {
  NEW: 'border-t-navy',
  CONTACTED: 'border-t-[#7992B1]',
  SITE_VISIT: 'border-t-gold',
  NEGOTIATION: 'border-t-gold-deep',
  CLOSED: 'border-t-emerald-500',
};

function scoreColor(n: number) {
  return n >= 80 ? 'bg-emerald-100 text-emerald-800' : n >= 60 ? 'bg-gold/15 text-gold-deep' : 'bg-navy/5 text-slate-aurelia';
}

function EnquiryDrawer({ e, onClose }: { e: Enquiry; onClose: () => void }) {
  const qc = useQueryClient();
  const [stage, setStage] = useState<EnquiryStage>(e.stage);
  const [assignedTo, setAssigned] = useState(e.assignedTo ?? '');
  const m = useMutation({
    mutationFn: () => api.admin.enquiries.update(e.id, stage, assignedTo),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin-enquiries'] });
      onClose();
    },
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl bg-surface-low p-4">
        <div>
          <p className="font-semibold text-navy">{e.name}</p>
          <p className="text-sm text-slate-aurelia">
            {e.phone ? `+91 ${e.phone}` : ''} {e.email ? `· ${e.email}` : ''}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${scoreColor(e.intentScore)}`}>{e.intentScore}/100</span>
      </div>
      <p className="text-sm">
        <span className="text-slate-aurelia">Property:</span> <b className="text-navy">{e.property?.title ?? 'General enquiry'}</b>
      </p>
      <p className="rounded-lg border border-hair p-3 text-sm text-ink-soft">{e.message}</p>
      <p className="text-xs text-slate-aurelia">
        Source: {e.source.replace(/_/g, ' ')} · Received {new Date(e.createdAt).toLocaleString('en-IN')}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Pipeline stage" htmlFor="e-stage">
          <select id="e-stage" className="input" value={stage} onChange={(ev) => setStage(ev.target.value as EnquiryStage)}>
            {ENQUIRY_STAGES.map((s) => (
              <option key={s} value={s}>
                {ENQUIRY_STAGE_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Assigned advisor" htmlFor="e-assign">
          <input id="e-assign" className="input" value={assignedTo} onChange={(ev) => setAssigned(ev.target.value)} placeholder="e.g. Rajiv Menon (Senior VP)" />
        </Field>
      </div>
      {m.isError && <Alert>{errorMessage(m.error)}</Alert>}
      <div className="flex justify-end gap-2">
        {e.phone && (
          <a className="btn-outline" href={`https://wa.me/91${e.phone}`} target="_blank" rel="noreferrer">
            <Icon name="chat" className="text-[18px]" /> WhatsApp
          </a>
        )}
        <button className="btn-primary" onClick={() => m.mutate()} disabled={m.isPending}>
          {m.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}

function Kanban() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-enquiries'], queryFn: api.admin.enquiries.list });
  const [open, setOpen] = useState<Enquiry | null>(null);
  const move = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: EnquiryStage }) => api.admin.enquiries.update(id, stage),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin-enquiries'] }),
  });
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <Alert>{errorMessage(q.error)}</Alert>;

  return (
    <>
      <div className="grid gap-4 overflow-x-auto pb-4 lg:grid-cols-5">
        {ENQUIRY_STAGES.map((stage, si) => {
          const items = q.data!.filter((e) => e.stage === stage);
          return (
            <section key={stage} className={`min-w-[240px] rounded-2xl border-t-4 bg-surface-low p-3 ${STAGE_COLOR[stage]}`} aria-label={ENQUIRY_STAGE_LABEL[stage]}>
              <header className="mb-3 flex items-center justify-between px-1">
                <h2 className="font-heading text-sm font-semibold text-navy">{ENQUIRY_STAGE_LABEL[stage]}</h2>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-navy">{items.length}</span>
              </header>
              <div className="space-y-3">
                {items.map((e) => (
                  <article key={e.id} className="card p-3">
                    <button className="block w-full text-left" onClick={() => setOpen(e)}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-navy">{e.name}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${scoreColor(e.intentScore)}`}>{e.intentScore}</span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-aurelia">{e.property?.title ?? 'General enquiry'}</p>
                      <p className="mt-2 line-clamp-2 text-xs text-ink-soft">{e.message}</p>
                      {e.assignedTo && (
                        <p className="mt-2 flex items-center gap-1 text-[11px] text-gold-deep">
                          <Icon name="person" className="text-[14px]" /> {e.assignedTo}
                        </p>
                      )}
                    </button>
                    <div className="mt-2 flex justify-between border-t border-hair pt-2">
                      <button className="btn-ghost btn-sm px-2" disabled={si === 0 || move.isPending} onClick={() => move.mutate({ id: e.id, stage: ENQUIRY_STAGES[si - 1] })} aria-label="Move to previous stage">
                        <Icon name="chevron_left" className="text-[18px]" />
                      </button>
                      <span className="self-center text-[10px] text-slate-aurelia">{new Date(e.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                      <button className="btn-ghost btn-sm px-2" disabled={si === ENQUIRY_STAGES.length - 1 || move.isPending} onClick={() => move.mutate({ id: e.id, stage: ENQUIRY_STAGES[si + 1] })} aria-label="Move to next stage">
                        <Icon name="chevron_right" className="text-[18px]" />
                      </button>
                    </div>
                  </article>
                ))}
                {items.length === 0 && <p className="px-1 py-6 text-center text-xs text-slate-aurelia">No enquiries</p>}
              </div>
            </section>
          );
        })}
      </div>
      <Modal open={!!open} onClose={() => setOpen(null)} title="Patron Enquiry">
        {open && <EnquiryDrawer e={open} onClose={() => setOpen(null)} />}
      </Modal>
    </>
  );
}

const VISIT_BADGE: Record<VisitStatus, string> = {
  PENDING: 'bg-gold/15 text-gold-deep',
  CONFIRMED: 'bg-emerald-100 text-emerald-800',
  COMPLETED: 'bg-navy/10 text-navy',
  CANCELLED: 'bg-red-100 text-red-700',
};

function Visits() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-visits'], queryFn: api.admin.visits.list });
  const m = useMutation({
    mutationFn: ({ id, status }: { id: string; status: VisitStatus }) => api.admin.visits.update(id, status),
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin-visits'] }),
  });
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <Alert>{errorMessage(q.error)}</Alert>;
  if (!q.data!.length) return <EmptyState icon="event_busy" title="No site visits yet" />;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[820px]">
        <thead className="bg-surface-low">
          <tr>
            {['Date', 'Time', 'Patron', 'Property', 'Chauffeur', 'Status', 'Update'].map((h) => (
              <th key={h} className="admin-th">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hair">
          {q.data!.map((v) => (
            <tr key={v.id}>
              <td className="admin-td whitespace-nowrap font-semibold text-navy">{new Date(`${v.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
              <td className="admin-td">{v.timeSlot}</td>
              <td className="admin-td">
                {v.user?.name}
                <p className="text-xs text-slate-aurelia">{v.user?.phone ? `+91 ${v.user.phone}` : v.user?.email}</p>
              </td>
              <td className="admin-td">{v.property?.title}</td>
              <td className="admin-td">{v.chauffeur ? <Icon name="directions_car" className="text-gold-deep" /> : '—'}</td>
              <td className="admin-td">
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${VISIT_BADGE[v.status]}`}>{v.status}</span>
              </td>
              <td className="admin-td">
                <select aria-label={`Update status for ${v.user?.name}`} className="input py-1.5" value={v.status} onChange={(e) => m.mutate({ id: v.id, status: e.target.value as VisitStatus })}>
                  {VISIT_STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminLeads() {
  const [tab, setTab] = useState<'pipeline' | 'visits'>('pipeline');
  return (
    <>
      <PageHeader eyebrow="Sales Pipeline" title="Leads & Enquiries">
        Move enquiries through the five-stage pipeline and confirm private site visits. Confirmed visits notify opted-in patrons on WhatsApp.
      </PageHeader>
      <div role="tablist" className="mb-6 inline-flex gap-1 rounded-xl bg-surface-low p-1">
        {(
          [
            ['pipeline', 'Pipeline Board'],
            ['visits', 'Site Visits'],
          ] as const
        ).map(([t, l]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-lg px-4 py-2 text-sm ${tab === t ? 'bg-navy font-semibold text-white' : 'text-slate-aurelia'}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'pipeline' ? <Kanban /> : <Visits />}
    </>
  );
}
