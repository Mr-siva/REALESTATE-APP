import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatPriceRange, formatSqftRange, PROPERTY_STATUS_LABEL, PROPERTY_TYPE_LABEL, type Property } from '@aurelia/shared';
import { api } from '../../lib/api';
import { useShortlistToggle } from '../../lib/useShortlist';
import { MapEmbed } from '../../components/MapEmbed';
import { Alert, EmptyState, errorMessage, Field, Icon, ReraTag, Spinner } from '../../components/ui';

const SLOTS = ['10:00', '11:30', '13:00', '15:00', '16:30'] as const;

function tomorrow(): string {
  const d = new Date(Date.now() + 86400_000);
  return d.toISOString().slice(0, 10);
}

function EnquiryForm({ property }: { property: Property }) {
  const [message, setMessage] = useState(`I would like more details about ${property.title}, including the price sheet and floor plans.`);
  const m = useMutation({ mutationFn: () => api.enquiries.create({ propertyId: property.id, message }) });
  if (m.isSuccess) return <Alert kind="success">Enquiry sent. Your advisor will contact you shortly — track it in your portal.</Alert>;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        m.mutate();
      }}
    >
      <Field label="Your message" htmlFor="enq-msg">
        <textarea id="enq-msg" className="input min-h-[100px]" value={message} onChange={(e) => setMessage(e.target.value)} required minLength={5} maxLength={2000} />
      </Field>
      {m.isError && <Alert>{errorMessage(m.error)}</Alert>}
      <button className="btn-outline w-full" disabled={m.isPending}>
        <Icon name="mail" className="text-[18px]" /> {m.isPending ? 'Sending…' : 'Send Enquiry'}
      </button>
    </form>
  );
}

function VisitForm({ property }: { property: Property }) {
  const qc = useQueryClient();
  const [date, setDate] = useState(tomorrow());
  const [timeSlot, setSlot] = useState<(typeof SLOTS)[number]>('11:30');
  const [chauffeur, setChauffeur] = useState(false);
  const [notes, setNotes] = useState('');
  const m = useMutation({
    mutationFn: () => api.visits.create({ propertyId: property.id, date, timeSlot, chauffeur, notes: notes || undefined }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-visits'] }),
  });
  if (m.isSuccess)
    return (
      <Alert kind="success">
        Private site visit requested for <b>{date}</b> at <b>{timeSlot}</b>. We&apos;ll confirm shortly. <Link to="/portal" className="underline">View in portal</Link>
      </Alert>
    );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        m.mutate();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" htmlFor="v-date">
          <input id="v-date" type="date" className="input" min={tomorrow()} value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Time" htmlFor="v-slot">
          <select id="v-slot" className="input" value={timeSlot} onChange={(e) => setSlot(e.target.value as (typeof SLOTS)[number])}>
            {SLOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="accent-navy" checked={chauffeur} onChange={(e) => setChauffeur(e.target.checked)} />
        Arrange a chauffeured pickup
      </label>
      <Field label="Notes (optional)" htmlFor="v-notes">
        <input id="v-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Pickup address, family members attending…" />
      </Field>
      {m.isError && <Alert>{errorMessage(m.error)}</Alert>}
      <button className="btn-gold w-full" disabled={m.isPending}>
        <Icon name="event" className="text-[18px]" /> {m.isPending ? 'Booking…' : 'Schedule Private Site Visit'}
      </button>
    </form>
  );
}

export default function PropertyDetail() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['property', id], queryFn: () => api.properties.get(id) });
  const toggle = useShortlistToggle();
  const [active, setActive] = useState(0);

  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data)
    return (
      <div className="container-page py-16">
        <EmptyState icon="domain_disabled" title="Property not available">
          {errorMessage(q.error)} · <Link to="/properties" className="underline">Back to all properties</Link>
        </EmptyState>
      </div>
    );
  const p = q.data;
  const img = p.images[active]?.url ?? p.coverImage;

  const specs = [
    ['bed', 'Configuration', p.bhk ? `${p.bhk} BHK` : PROPERTY_TYPE_LABEL[p.type]],
    ['square_foot', 'Carpet Area', formatSqftRange(p.sizeMinSqft, p.sizeMaxSqft)],
    ['bathtub', 'Bathrooms', p.bathrooms || '—'],
    ['stairs', 'Floor', p.floor || '—'],
    ['explore', 'Facing', p.facing || '—'],
    ['local_parking', 'Parking', p.parking ? `${p.parking} slots` : '—'],
  ] as const;

  return (
    <div className="container-page py-10">
      <nav className="text-sm text-slate-aurelia" aria-label="Breadcrumb">
        <Link to="/properties" className="hover:text-navy">
          Properties
        </Link>{' '}
        / <span className="text-navy">{p.title}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-surface-mid shadow-card">
            {img && <img src={img} alt={p.title} className="h-full w-full object-cover" />}
            <div className="absolute left-4 top-4 flex gap-2">
              <span className="badge-navy">{PROPERTY_TYPE_LABEL[p.type]}</span>
              <span className="badge-gold bg-white/90">{PROPERTY_STATUS_LABEL[p.status]}</span>
            </div>
          </div>
          {p.images.length > 1 && (
            <div className="mt-3 flex gap-3 overflow-x-auto">
              {p.images.map((im, i) => (
                <button key={im.id} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`} className={`h-20 w-28 shrink-0 overflow-hidden rounded-lg ring-2 ${i === active ? 'ring-gold' : 'ring-transparent'}`}>
                  <img src={im.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl md:text-5xl">{p.title}</h1>
              <p className="mt-2 flex items-center gap-1 text-slate-aurelia">
                <Icon name="location_on" className="text-[18px]" /> {p.address}
              </p>
            </div>
            <button className={p.shortlisted ? 'btn-primary' : 'btn-outline'} onClick={() => toggle.mutate(p)} aria-pressed={!!p.shortlisted}>
              <Icon name="favorite" fill={!!p.shortlisted} className="text-[18px]" /> {p.shortlisted ? 'Shortlisted' : 'Add to Shortlist'}
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <Icon name="verified_user" fill className="text-emerald-aurelia" />
            <div className="text-sm">
              <p className="font-semibold text-emerald-900">MahaRERA Registered · {p.reraNumber}</p>
              <p className="text-emerald-800/80">Verify at maharera.maharashtra.gov.in before booking.</p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3">
            {specs.map(([icon, k, v]) => (
              <div key={k} className="card p-4">
                <Icon name={icon} className="text-gold-deep" />
                <p className="mt-2 text-xs text-slate-aurelia">{k}</p>
                <p className="font-semibold text-navy">{v}</p>
              </div>
            ))}
          </div>

          <section className="mt-10">
            <h2 className="text-2xl">About this residence</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-soft">{p.description}</p>
          </section>

          {p.amenities.length > 0 && (
            <section className="mt-10">
              <h2 className="text-2xl">Curated Amenities</h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                {p.amenities.map((a) => (
                  <li key={a} className="flex items-center gap-2 text-sm text-navy">
                    <Icon name="check_circle" className="text-[18px] text-gold" /> {a}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-10">
            <h2 className="mb-4 text-2xl">Location</h2>
            <MapEmbed lat={p.latitude} lng={p.longitude} query={p.address} title={`Map of ${p.title}`} />
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
          <div className="card p-6">
            <p className="label-caps text-slate-aurelia">Price Range</p>
            <p className="mt-1 font-display text-3xl text-navy">{formatPriceRange(p.priceMinLakh, p.priceMaxLakh)}</p>
            <p className="mt-1 text-xs text-slate-aurelia">All-inclusive estimates · stamp duty &amp; registration extra</p>
            <ReraTag number={p.reraNumber} className="mt-4" />
          </div>
          <div className="card p-6">
            <h2 className="text-xl">Book a Private Site Visit</h2>
            <p className="mb-4 mt-1 text-sm text-slate-aurelia">Guided by a senior advisor, with optional chauffeur.</p>
            <VisitForm property={p} />
          </div>
          <div className="card p-6">
            <h2 className="text-xl">Send an Enquiry</h2>
            <p className="mb-4 mt-1 text-sm text-slate-aurelia">Price sheets, floor plans and payment plans.</p>
            <EnquiryForm property={p} />
          </div>
        </aside>
      </div>
    </div>
  );
}
