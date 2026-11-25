import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Icon, Logo } from './ui';

const WA = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '';

export const COMPANY = {
  phone: '+91 22 6900 4400',
  email: 'advisory@aureliadevelopers.in',
  address: 'Level 12, Aurelia House, G Block, Bandra Kurla Complex, Mumbai 400051',
  hours: 'Mon – Sat, 10:00 AM – 7:00 PM',
  lat: 19.0662,
  lng: 72.8673,
};

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/#about', label: 'About' },
  { to: '/properties', label: 'Properties' },
  { to: '/careers', label: 'Careers' },
  { to: '/#contact', label: 'Contact' },
];

function Header() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `text-sm transition ${isActive ? 'font-semibold text-navy' : 'text-slate-aurelia hover:text-navy'}`;
  return (
    <header className="sticky top-0 z-50 border-b border-hair bg-surface/85 backdrop-blur-xl">
      <div className="container-page flex h-20 items-center justify-between gap-6">
        <Link to="/" aria-label="Aurelia Developers home">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
          {NAV.map((n) =>
            n.to.includes('#') ? (
              <a key={n.to} href={n.to} className="text-sm text-slate-aurelia hover:text-navy">
                {n.label}
              </a>
            ) : (
              <NavLink key={n.to} to={n.to} end={n.end} className={linkCls}>
                {n.label}
              </NavLink>
            ),
          )}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              {user.role === 'ADMIN' && (
                <Link to="/admin" className="btn-ghost btn-sm">
                  <Icon name="admin_panel_settings" className="text-[18px]" /> Admin
                </Link>
              )}
              <Link to="/portal" className="btn-outline btn-sm">
                <Icon name="person" className="text-[18px]" /> {user.name.split(' ')[0]}
              </Link>
              <button
                className="btn-ghost btn-sm"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <Link to="/login" className="btn-gold btn-sm px-5">
              Login / Sign Up
            </Link>
          )}
        </div>
        <button className="btn-ghost btn-sm lg:hidden" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <Icon name={open ? 'close' : 'menu'} />
        </button>
      </div>
      {open && (
        <nav className="container-page flex flex-col gap-1 pb-4 lg:hidden" aria-label="Mobile">
          {NAV.map((n) => (
            <a key={n.to} href={n.to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-navy hover:bg-surface-low">
              {n.label}
            </a>
          ))}
          {user ? (
            <Link to="/portal" onClick={() => setOpen(false)} className="btn-outline mt-2">
              My Portal
            </Link>
          ) : (
            <Link to="/login" onClick={() => setOpen(false)} className="btn-gold mt-2">
              Login / Sign Up
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-hair bg-white">
      <div className="container-page grid gap-10 py-14 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-slate-aurelia">
            Architectural permanence, institutional trust, and understated luxury across Mumbai&apos;s most coveted addresses.
          </p>
          <p className="rera-tag mt-4">
            <Icon name="verified_user" className="text-[14px] text-emerald-aurelia" /> Every project is registered with MahaRERA ·
            maharera.maharashtra.gov.in
          </p>
        </div>
        <div>
          <p className="label-caps text-gold-deep">Quick Links</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-aurelia">
            <li><Link to="/properties" className="hover:text-navy">Properties</Link></li>
            <li><Link to="/careers" className="hover:text-navy">Careers</Link></li>
            <li><Link to="/privacy" className="hover:text-navy">Privacy Policy</Link></li>
            <li><Link to="/admin/login" className="hover:text-navy">Staff Login</Link></li>
          </ul>
        </div>
        <div>
          <p className="label-caps text-gold-deep">Head Office</p>
          <address className="mt-4 space-y-2 text-sm not-italic text-slate-aurelia">
            <p>{COMPANY.address}</p>
            <p>{COMPANY.phone}</p>
            <p>{COMPANY.email}</p>
          </address>
        </div>
      </div>
      <div className="border-t border-hair py-5 text-center text-xs text-slate-aurelia">
        © {new Date().getFullYear()} Aurelia Developers. All rights reserved. Sample content for demonstration.
      </div>
    </footer>
  );
}

export function WhatsAppFab() {
  const href = WA ? `https://wa.me/${WA}?text=${encodeURIComponent('Hello Aurelia Advisory, I would like to know more.')}` : '/#contact';
  return (
    <a
      href={href}
      target={WA ? '_blank' : undefined}
      rel="noreferrer"
      className="group fixed bottom-6 right-6 z-50 flex items-center gap-3"
      aria-label="Inquire with Advisory on WhatsApp"
    >
      <span className="hidden rounded-full border border-hair bg-surface px-4 py-2 text-sm font-medium text-navy shadow-float md:block">
        Inquire with Advisory
      </span>
      <span className="grid h-14 w-14 place-items-center rounded-full bg-whatsapp text-white shadow-wa transition group-hover:scale-105">
        <Icon name="chat" fill className="text-[26px]" />
      </span>
    </a>
  );
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <WhatsAppFab />
    </div>
  );
}
