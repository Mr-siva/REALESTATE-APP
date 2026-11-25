import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ENQUIRY_STAGE_LABEL } from '@aurelia/shared';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useShortlistToggle } from '../../lib/useShortlist';
import { PropertyCard } from '../../components/PropertyCard';
import { EmptyState, Icon, Spinner } from '../../components/ui';

const VISIT_BADGE: Record<string, string> = {
  PENDING: 'bg-gold/15 text-gold-deep',
  CONFIRMED: 'bg-emerald-100 text-emerald-800',
  COMPLETED: 'bg-navy/10 text-navy',
  CANCELLED: 'bg-red-100 text-red-700',
};

export default function Portal() {
  const { user } = useAuth();
  const shortlist = useQuery({ queryKey: ['shortlist'], queryFn: api.shortlist.list });
  const visits = useQuery({ queryKey: ['my-visits'], queryFn: api.visits.mine });
  const enquiries = useQuery({ queryKey: ['my-enquiries'], queryFn: api.enquiries.mine });
  const toggle = useShortlistToggle();

  return (
    <div className="container-page py-12">
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-navy p-8 text-white shadow-float">
        <div>
          <p className="label-caps text-gold">Client Portal</p>
          <h1 className="mt-2 text-3xl text-white md:text-4xl">Welcome, {user?.name}</h1>
          <p className="mt-2 text-sm text-white/70">
            {user?.phone ? `+91 ${user.phone}` : user?.email} {user?.city ? `· ${user.city}` : ''} · WhatsApp updates {user?.whatsappConsent ? 'on' : 'off'}
          </p>
        </div>
        {user?.tier && <span className="badge-gold border-gold bg-gold/20 text-gold-soft">{user.tier}</span>}
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {[
          ['favorite', 'Saved Properties', shortlist.data?.length ?? '—'],
          ['event', 'Site Visits', visits.data?.length ?? '—'],
          ['forum', 'Enquiries', enquiries.data?.length ?? '—'],
        ].map(([icon, k, v]) => (
          <div key={k as string} className="card flex items-center gap-4 p-5">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-gold/10 text-gold-deep">
              <Icon name={icon as string} />
            </span>
            <div>
              <p className="font-display text-3xl text-navy">{v}</p>
              <p className="text-xs text-slate-aurelia">{k}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="mt-12">
        <h2 className="text-2xl">Scheduled Site Visits</h2>
        {visits.isLoading ? (
          <Spinner />
        ) : !visits.data?.length ? (
          <EmptyState icon="event_busy" title="No visits scheduled">
            Open any property and choose “Schedule Private Site Visit”.
          </EmptyState>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {visits.data.map((v) => (
              <div key={v.id} className="card flex items-center justify-between gap-4 p-5">
                <div>
                  <p className="font-semibold text-navy">{v.property?.title}</p>
                  <p className="text-sm text-slate-aurelia">
                    {new Date(`${v.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {v.timeSlot}
                    {v.chauffeur && ' · Chauffeur'}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${VISIT_BADGE[v.status]}`}>{v.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl">Your Shortlist</h2>
        {shortlist.isLoading ? (
          <Spinner />
        ) : !shortlist.data?.length ? (
          <EmptyState icon="favorite" title="Nothing saved yet">
            Tap the heart on any property to save it here. <Link to="/properties" className="underline">Browse properties</Link>
          </EmptyState>
        ) : (
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shortlist.data.map((p) => (
              <PropertyCard key={p.id} property={p} onToggleShortlist={(x) => toggle.mutate(x)} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl">Your Enquiries</h2>
        {enquiries.isLoading ? (
          <Spinner />
        ) : !enquiries.data?.length ? (
          <EmptyState icon="forum" title="No enquiries yet" />
        ) : (
          <div className="card mt-4 divide-y divide-hair">
            {enquiries.data.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-semibold text-navy">{e.property?.title ?? 'General enquiry'}</p>
                  <p className="text-sm text-slate-aurelia">{e.message}</p>
                </div>
                <div className="text-right">
                  <span className="badge-gold">{ENQUIRY_STAGE_LABEL[e.stage]}</span>
                  <p className="mt-1 text-xs text-slate-aurelia">{new Date(e.createdAt).toLocaleDateString('en-IN')}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
