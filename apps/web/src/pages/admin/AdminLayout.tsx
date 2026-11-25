import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { Icon, Logo } from '../../components/ui';

const NAV = [
  { section: 'Enterprise Core' },
  { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/admin/properties', label: 'Properties', icon: 'domain' },
  { to: '/admin/leads', label: 'Leads & Enquiries', icon: 'call' },
  { to: '/admin/users', label: 'Users & Patrons', icon: 'group' },
  { to: '/admin/careers', label: 'Careers', icon: 'work' },
  { section: 'Intelligence' },
  { to: '/admin/assistant', label: 'AI Assistant', icon: 'smart_toy', badge: 'Active' },
] as const;

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const sidebar = (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link to="/admin">
          <Logo dark />
        </Link>
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider">ADMIN</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Admin">
        {NAV.map((n, i) =>
          'section' in n ? (
            <p key={i} className="px-3 pb-2 pt-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40 first:pt-0">
              {n.section}
            </p>
          ) : (
            <NavLink
              key={n.to}
              to={n.to}
              end={'end' in n ? n.end : false}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${isActive ? 'bg-gold-soft font-semibold text-navy' : 'text-white/75 hover:bg-white/5 hover:text-white'}`
              }
            >
              <Icon name={n.icon} className="text-[20px]" />
              <span className="flex-1">{n.label}</span>
              {'badge' in n && <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300">{n.badge}</span>}
            </NavLink>
          ),
        )}
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-gold-soft text-sm font-bold text-navy">
          {user?.name
            .split(' ')
            .map((s) => s[0])
            .slice(0, 2)
            .join('')}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{user?.name}</p>
          <p className="truncate text-[11px] text-white/50">{user?.email}</p>
        </div>
        <button
          aria-label="Log out"
          className="text-white/60 hover:text-white"
          onClick={async () => {
            await logout();
            navigate('/admin/login');
          }}
        >
          <Icon name="logout" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b border-hair bg-surface/90 px-5 backdrop-blur md:px-8">
          <button className="btn-ghost btn-sm lg:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}>
            <Icon name="menu" />
          </button>
          <span className="flex items-center gap-2 text-xs text-slate-aurelia">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Live · Mumbai HQ ·{' '}
            {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}
          </span>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/" className="btn-ghost btn-sm" target="_blank">
              <Icon name="open_in_new" className="text-[18px]" /> View site
            </Link>
          </div>
        </header>
        <main className="px-5 py-8 md:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ eyebrow, title, children, actions }: { eyebrow: string; title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="label-caps text-gold-deep">{eyebrow}</p>
        <h1 className="mt-1 text-3xl md:text-4xl">{title}</h1>
        {children && <p className="mt-2 max-w-2xl text-sm text-slate-aurelia">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
