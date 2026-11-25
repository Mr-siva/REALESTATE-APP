import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, downloadFile } from '../../lib/api';
import { Alert, EmptyState, errorMessage, Icon, Spinner } from '../../components/ui';
import { PageHeader } from './AdminLayout';

function istToday(offsetDays = 0): string {
  return new Date(Date.now() + 330 * 60_000 + offsetDays * 86400_000).toISOString().slice(0, 10);
}

function time(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}

function LoginsByDate() {
  const [date, setDate] = useState(istToday());
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState<'pdf' | 'csv' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['admin-logins', date], queryFn: () => api.admin.users.byDate(date) });
  const rows = (q.data ?? []).filter((r) => {
    const s = filter.toLowerCase();
    return !s || [r.name, r.phone, r.email, r.city].some((v) => v?.toLowerCase().includes(s));
  });
  const phone = (q.data ?? []).filter((r) => r.method === 'PHONE_OTP').length;
  const wa = (q.data ?? []).filter((r) => r.whatsappConsent).length;

  async function exportAs(fmt: 'pdf' | 'csv') {
    setErr(null);
    setBusy(fmt);
    try {
      await downloadFile(api.admin.users.exportUrl(date, fmt), `aurelia-logins-${date}.${fmt}`);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const quick = [
    ['Today', istToday()],
    ['Yesterday', istToday(-1)],
    ['2 days ago', istToday(-2)],
  ] as const;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-hair bg-white p-2 shadow-card">
        <label className="flex items-center gap-2 rounded-lg bg-surface-low px-3 py-1.5 text-sm font-semibold text-navy">
          <Icon name="calendar_month" className="text-[18px]" />
          <span className="sr-only">Login date</span>
          <input type="date" value={date} max={istToday()} onChange={(e) => e.target.value && setDate(e.target.value)} className="bg-transparent focus:outline-none" />
        </label>
        {quick.map(([label, d]) => (
          <button key={label} onClick={() => setDate(d)} className={`rounded-lg px-3 py-1.5 text-sm ${date === d ? 'bg-navy font-semibold text-white' : 'text-slate-aurelia hover:text-navy'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-6 rounded-2xl bg-gradient-to-r from-navy-deep to-navy p-6 text-white shadow-float">
        <span className="grid h-14 w-14 place-items-center rounded-xl bg-gradient-to-br from-gold-soft to-gold text-navy">
          <Icon name="how_to_reg" className="text-3xl" />
        </span>
        <div className="flex-1">
          <p className="font-display text-3xl text-white">{q.data?.length ?? '—'} Patrons Logged In</p>
          <p className="text-sm text-white/60">
            Recorded sessions for{' '}
            <b className="text-white">{new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</b> (IST)
          </p>
        </div>
        {[
          ['Mobile OTP', phone],
          ['Email OTP', (q.data?.length ?? 0) - phone],
          ['WhatsApp opt-in', wa],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-white/5 px-5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">{k}</p>
            <p className="font-display text-2xl">{v}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-hair p-4">
          <input aria-label="Filter logins" className="input max-w-md flex-1" placeholder="Filter by name, phone, email or city…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <div className="ml-auto flex gap-2">
            <button className="btn-outline btn-sm" onClick={() => exportAs('pdf')} disabled={!!busy}>
              <Icon name="picture_as_pdf" className="text-[18px]" /> {busy === 'pdf' ? 'Preparing…' : 'Download PDF'}
            </button>
            <button className="btn-primary btn-sm" onClick={() => exportAs('csv')} disabled={!!busy}>
              <Icon name="table_view" className="text-[18px]" /> {busy === 'csv' ? 'Preparing…' : 'Export CSV'}
            </button>
          </div>
        </div>
        {err && (
          <div className="p-4">
            <Alert>{err}</Alert>
          </div>
        )}
        <div className="flex items-center gap-2 border-b border-hair bg-surface-low/60 px-4 py-2.5 text-xs text-slate-aurelia">
          <Icon name="schedule_send" className="text-[16px] text-gold-deep" />
          <b className="text-navy">Daily dispatch:</b> the PDF + CSV for each day are generated automatically at 9:00 PM IST and saved on the server.
        </div>
        {q.isLoading ? (
          <Spinner />
        ) : q.isError ? (
          <div className="p-4">
            <Alert>{errorMessage(q.error)}</Alert>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon="person_off" title="No logins on this date" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead className="bg-surface-low">
                <tr>
                  {['Name', 'Phone', 'Email', 'City', 'Login Time (IST)', 'Method', 'WhatsApp'].map((h) => (
                    <th key={h} className="admin-th">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-hair">
                {rows.map((r) => (
                  <tr key={r.userId}>
                    <td className="admin-td">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-xs font-bold text-white">
                          {r.name
                            .split(' ')
                            .map((s) => s[0])
                            .slice(0, 2)
                            .join('')}
                        </span>
                        <span className="font-semibold text-navy">{r.name}</span>
                      </div>
                    </td>
                    <td className="admin-td whitespace-nowrap">{r.phone ? `+91 ${r.phone}` : '—'}</td>
                    <td className="admin-td">{r.email ?? '—'}</td>
                    <td className="admin-td">{r.city ?? '—'}</td>
                    <td className="admin-td">{time(r.loginAt)}</td>
                    <td className="admin-td text-xs">{r.method === 'PHONE_OTP' ? 'Mobile OTP' : 'Email OTP'}</td>
                    <td className="admin-td">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.whatsappConsent ? 'bg-emerald-700 text-white' : 'bg-navy/5 text-slate-aurelia'}`}>
                        {r.whatsappConsent ? 'Yes' : 'No'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function Registry() {
  const [q, setQ] = useState('');
  const users = useQuery({ queryKey: ['admin-users', q], queryFn: () => api.admin.users.all(q || undefined) });
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-hair p-4">
        <input aria-label="Search all users" className="input max-w-md" placeholder="Search all registered users…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {users.isLoading ? (
        <Spinner />
      ) : users.isError ? (
        <div className="p-4">
          <Alert>{errorMessage(users.error)}</Alert>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-surface-low">
              <tr>
                {['Name', 'Role', 'Phone', 'Email', 'City', 'Signed Up', 'Last Login', 'Logins', 'WhatsApp'].map((h) => (
                  <th key={h} className="admin-th">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-hair">
              {users.data!.map((u) => (
                <tr key={u.id}>
                  <td className="admin-td font-semibold text-navy">
                    {u.name}
                    {u.tier && <p className="text-[11px] font-normal text-gold-deep">{u.tier}</p>}
                  </td>
                  <td className="admin-td">
                    <span className={u.role === 'ADMIN' ? 'badge-navy' : 'badge-gold'}>{u.role}</span>
                  </td>
                  <td className="admin-td whitespace-nowrap">{u.phone ? `+91 ${u.phone}` : '—'}</td>
                  <td className="admin-td">{u.email ?? '—'}</td>
                  <td className="admin-td">{u.city ?? '—'}</td>
                  <td className="admin-td whitespace-nowrap">{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                  <td className="admin-td whitespace-nowrap">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
                  <td className="admin-td">{u.loginCount}</td>
                  <td className="admin-td">{u.whatsappConsent ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function AdminUsers() {
  const [tab, setTab] = useState<'logins' | 'all'>('logins');
  return (
    <>
      <PageHeader eyebrow="Institutional Registry" title="Patron & User Management">
        Pick a date to see every user who logged in that day, then download the PDF summary or export CSV.
      </PageHeader>
      <div role="tablist" className="mb-6 inline-flex gap-1 rounded-xl bg-surface-low p-1">
        {(
          [
            ['logins', 'Logins by Date'],
            ['all', 'All Registered Users'],
          ] as const
        ).map(([t, l]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-lg px-4 py-2 text-sm ${tab === t ? 'bg-navy font-semibold text-white' : 'text-slate-aurelia'}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'logins' ? <LoginsByDate /> : <Registry />}
    </>
  );
}
