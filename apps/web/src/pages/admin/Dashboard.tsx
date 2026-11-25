import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../lib/api';
import { Alert, errorMessage, Icon, Spinner } from '../../components/ui';
import { PageHeader } from './AdminLayout';

const NAVY = '#0F2A44';
const GOLD = '#C9A24D';
const DONUT = ['#0F2A44', '#C9A24D', '#10B981', '#7992B1', '#795905', '#B0C9EA'];

function Kpi({ icon, label, value, hint, to }: { icon: string; label: string; value: number | string; hint: string; to: string }) {
  return (
    <Link to={to} className="card group p-5 transition hover:shadow-float">
      <div className="flex items-start justify-between">
        <p className="label-caps text-slate-aurelia">{label}</p>
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-surface-low text-navy group-hover:bg-gold/15">
          <Icon name={icon} className="text-[18px]" />
        </span>
      </div>
      <p className="mt-3 font-display text-4xl text-navy">{value}</p>
      <p className="mt-1 text-xs text-slate-aurelia">{hint}</p>
    </Link>
  );
}

function sourceLabel(s: string) {
  return s
    .toLowerCase()
    .split('_')
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

export default function Dashboard() {
  const q = useQuery({ queryKey: ['admin-stats'], queryFn: api.admin.stats, refetchInterval: 60_000 });
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <Alert>{errorMessage(q.error)}</Alert>;
  const s = q.data!;
  const logins = s.dailyLogins.map((d) => ({ ...d, label: new Date(`${d.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }));
  const totalSources = s.enquirySources.reduce((a, x) => a + x.count, 0) || 1;

  return (
    <>
      <PageHeader eyebrow="Executive Terminal" title="Executive Command Dashboard">
        Real-time overview of portfolio performance, patron engagement, and active enquiries across flagship developments.
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Kpi icon="how_to_reg" label="Patrons Active" value={s.loginsToday} hint="Users logged in today" to="/admin/users" />
        <Kpi icon="person_add" label="Acquisition" value={s.signupsToday} hint="New sign-ups today" to="/admin/users" />
        <Kpi icon="domain" label="Asset Portfolio" value={s.totalProperties} hint={`${s.publishedProperties} published`} to="/admin/properties" />
        <Kpi icon="forum" label="Pipelines" value={s.openEnquiries} hint="Open enquiries" to="/admin/leads" />
        <Kpi icon="event" label="Private Showings" value={s.visitsThisWeek} hint="Site visits next 7 days" to="/admin/leads" />
        <Kpi icon="work" label="Talent Studio" value={s.openJobs} hint="Open positions" to="/admin/careers" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <section className="card p-6">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl">Daily Patron Logins</h2>
            <span className="rounded bg-navy-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-navy">30 days</span>
          </div>
          <p className="text-sm text-slate-aurelia">Unique users signing in per day (IST)</p>
          <div className="mt-6 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={logins} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="g-logins" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={GOLD} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={GOLD} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#0F2A4410" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6C7A89' }} tickLine={false} axisLine={false} interval={4} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6C7A89' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #0F2A4415' }} formatter={(v) => [v, 'Patrons']} />
                <Area type="monotone" dataKey="count" stroke={NAVY} strokeWidth={2} fill="url(#g-logins)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-2xl">Patron Inflow</h2>
          <p className="text-sm text-slate-aurelia">Enquiries by acquisition channel</p>
          <div className="relative mt-4 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={s.enquirySources} dataKey="count" nameKey="source" innerRadius={58} outerRadius={84} paddingAngle={2} stroke="none">
                  {s.enquirySources.map((_, i) => (
                    <Cell key={i} fill={DONUT[i % DONUT.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, n) => [v, sourceLabel(String(n))]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="font-display text-3xl text-navy">{totalSources}</p>
                <p className="text-[10px] uppercase tracking-wider text-slate-aurelia">Enquiries</p>
              </div>
            </div>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-xs">
            {s.enquirySources.map((x, i) => (
              <li key={x.source} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: DONUT[i % DONUT.length] }} />
                <span className="font-semibold text-navy">{Math.round((x.count / totalSources) * 100)}%</span>
                <span className="truncate text-slate-aurelia">{sourceLabel(x.source)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card mt-6 p-6">
        <h2 className="text-2xl">Flagship Developments: Inquiry Velocity</h2>
        <p className="text-sm text-slate-aurelia">Most viewed properties with their enquiry counts</p>
        <div className="mt-6 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={s.topProperties} margin={{ left: -10, right: 8 }}>
              <CartesianGrid stroke="#0F2A4410" vertical={false} />
              <XAxis dataKey="title" tick={{ fontSize: 11, fill: '#6C7A89' }} tickLine={false} axisLine={false} tickFormatter={(t: string) => t.replace('Aurelia ', '').replace('The ', '')} />
              <YAxis yAxisId="v" tick={{ fontSize: 11, fill: '#6C7A89' }} tickLine={false} axisLine={false} />
              <YAxis yAxisId="e" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: '#6C7A89' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ borderRadius: 8 }} />
              <Bar yAxisId="v" dataKey="views" name="Views" fill={NAVY} radius={[4, 4, 0, 0]} barSize={22} />
              <Bar yAxisId="e" dataKey="enquiries" name="Enquiries" fill={GOLD} radius={[4, 4, 0, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card mt-6 p-6">
        <div className="flex items-center gap-2">
          <h2 className="text-2xl">Recent Operational Activity</h2>
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
        </div>
        <ul className="mt-4 divide-y divide-hair">
          {s.recentActivity.map((a) => (
            <li key={a.id} className="flex items-start gap-4 py-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-surface-low text-navy">
                <Icon name={a.kind === 'SITE VISIT' ? 'event' : a.kind === 'ENQUIRY' ? 'forum' : a.kind === 'RECRUITMENT' ? 'badge' : 'verified_user'} className="text-[20px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gold-deep">{a.kind}</p>
                <p className="text-sm font-medium text-navy">{a.title}</p>
                <p className="text-xs text-slate-aurelia">{a.detail}</p>
              </div>
              <time className="shrink-0 text-xs text-slate-aurelia" dateTime={a.at}>
                {new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </time>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
